// ---------------------------------------------------------------------------
// Dual-stream sessionizer. A 1s heartbeat reconciles a snapshot of ALL open
// app windows + the foreground pid into two kinds of persisted sessions:
//
//   kind 'fg'   — the foreground app only (one at a time). Wall-clock truth:
//                 powers "PC time" totals, timeline, heatmap. No double count.
//   kind 'open' — every OPEN app, concurrently. Each open app accrues active
//                 time while the user is non-idle, even if it's behind another
//                 window or on a second monitor. Powers per-app stats.
//
// Both streams: merge within mergeGap, split at local midnight, accrue idle
// when the system is idle, discard sub-minSession noise, and recover sessions
// left open by a crash. Dependencies (now/idle/settings) are injected.
// ---------------------------------------------------------------------------

import path from 'node:path'
import type { Store } from '../data'
import type { AppSettings, CurrentSession, ID } from '@shared/types'
import type { SessionKind } from '../data/repositories/SessionsRepo'
import { dayKey } from '@shared/time'
import { WindowsWatcher, type WindowsSnapshot } from './WindowsWatcher'

// Chronify's own process — never track ourselves.
const OWN_EXE = path.basename(process.execPath).toLowerCase()

interface LiveSession {
  sessionId: ID
  appId: ID
  appExe: string
  startedAt: number
  durMs: number
  activeMs: number
  idleMs: number
  switches: number
  title: string | null
  day: string
  categoryId: ID | null
  isIdle: boolean
  kind: SessionKind
}

interface OpenApp {
  exe: string
  name: string
  path: string | null
  title: string
  fg: boolean
}

export interface EngineDeps {
  now: () => number
  idleSeconds: () => number
  getSettings: () => AppSettings
  onUpdate?: () => void
}

export class TrackingEngine {
  private watcher: WindowsWatcher
  private timer: NodeJS.Timeout | null = null
  private lastTick: number
  private lastSnapshot: WindowsSnapshot | null = null
  private liveFg: LiveSession | null = null
  private liveOpen = new Map<string, LiveSession>()

  constructor(
    private store: Store,
    private deps: EngineDeps
  ) {
    this.watcher = new WindowsWatcher(1000)
    this.lastTick = deps.now()
  }

  start(): void {
    // Recover sessions left open by a crash/quit: close them at last-seen.
    for (const s of this.store.sessions.allOpen()) {
      this.store.sessions.patch(s.id, { ended_at: s.updated_at }, this.deps.now())
    }
    this.watcher.on('snapshot', (s) => {
      this.lastSnapshot = s
    })
    this.watcher.on('error', () => {
      /* watcher self-restarts */
    })
    this.watcher.start()
    this.lastTick = this.deps.now()
    this.timer = setInterval(() => this.tick(), 1000)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.watcher.stop()
    this.finalizeAll(this.deps.now())
    this.store.db.persist()
  }

  setEnabled(enabled: boolean): void {
    if (!enabled) this.finalizeAll(this.deps.now())
  }

  getCurrent(): CurrentSession | null {
    if (!this.liveFg) return null
    const app = this.store.apps.byId(this.liveFg.appId)
    if (!app) return null
    return {
      session_id: this.liveFg.sessionId,
      app: {
        id: app.id,
        display_name: app.display_name,
        exe_name: app.exe_name,
        is_game: app.is_game,
        category_id: app.category_id,
        icon: app.icon
      },
      started_at: this.liveFg.startedAt,
      active_sec: Math.round(this.liveFg.activeMs / 1000),
      idle_sec: Math.round(this.liveFg.idleMs / 1000),
      title: this.liveFg.title,
      is_idle: this.liveFg.isIdle
    }
  }

  /** Number of apps currently being tracked concurrently (for the UI badge). */
  openCount(): number {
    return this.liveOpen.size
  }

  // -- core heartbeat -------------------------------------------------------

  private tick(): void {
    const now = this.deps.now()
    const settings = this.deps.getSettings()
    const deltaMs = Math.min(Math.max(now - this.lastTick, 0), 5000)
    this.lastTick = now

    if (!settings.trackingEnabled) {
      this.finalizeAll(now)
      this.deps.onUpdate?.()
      return
    }

    const idle = this.deps.idleSeconds() >= settings.idleThresholdSec
    const snap = this.lastSnapshot

    if (!snap || snap.wins.length === 0) {
      this.finalizeAll(now)
      this.deps.onUpdate?.()
      return
    }

    // Collapse windows → one entry per app (exe), preferring the foreground title.
    const apps = new Map<string, OpenApp>()
    for (const w of snap.wins) {
      const key = w.exe.toLowerCase()
      if (key === OWN_EXE) continue // don't track Chronify itself
      const existing = apps.get(key)
      if (!existing || (w.fg && !existing.fg)) {
        apps.set(key, { exe: w.exe, name: w.name || w.exe, path: w.path, title: w.title, fg: w.fg })
      }
    }

    const today = dayKey(now)

    // --- foreground stream ---
    const fgEntry = [...apps.values()].find((a) => a.fg) ?? null
    if (fgEntry) {
      const app = this.store.apps.upsert(
        { exeName: fgEntry.exe, exePath: fgEntry.path, displayName: fgEntry.name },
        now
      )
      const switched = !this.liveFg || this.liveFg.appId !== app.id
      const dayRolled = this.liveFg && this.liveFg.day !== today
      if (switched || dayRolled) {
        if (this.liveFg) this.finalizeOne(this.liveFg, now)
        this.liveFg = this.openSession(app, 'fg', fgEntry.title, now, settings)
      }
      this.accrue(this.liveFg!, deltaMs, idle, fgEntry.title, now)
    } else if (this.liveFg) {
      this.finalizeOne(this.liveFg, now)
      this.liveFg = null
    }

    // --- open-apps stream (concurrent) ---
    const seen = new Set<string>()
    for (const a of apps.values()) {
      const key = a.exe.toLowerCase()
      seen.add(key)
      let live = this.liveOpen.get(key)
      const app = this.store.apps.upsert(
        { exeName: a.exe, exePath: a.path, displayName: a.name },
        now
      )
      if (!live || live.day !== today) {
        if (live) this.finalizeOne(live, now)
        live = this.openSession(app, 'open', a.title, now, settings)
        this.liveOpen.set(key, live)
      }
      this.accrue(live, deltaMs, idle, a.title, now)
    }
    // Apps that closed since last tick → finalize and drop.
    for (const [key, live] of [...this.liveOpen.entries()]) {
      if (!seen.has(key)) {
        this.finalizeOne(live, now)
        this.liveOpen.delete(key)
      }
    }

    this.deps.onUpdate?.()
  }

  private accrue(
    live: LiveSession,
    deltaMs: number,
    idle: boolean,
    title: string,
    now: number
  ): void {
    live.durMs += deltaMs
    if (idle) {
      if (!live.isIdle) {
        this.store.sessions.addEvent(live.sessionId, 'idle_start', live.title, now)
        live.isIdle = true
      }
      live.idleMs += deltaMs
    } else {
      if (live.isIdle) {
        this.store.sessions.addEvent(live.sessionId, 'idle_end', live.title, now)
        live.isIdle = false
      }
      live.activeMs += deltaMs
    }
    const t = title || null
    if (t !== live.title) {
      live.switches += 1
      live.title = t
      if (live.kind === 'fg') this.store.sessions.addEvent(live.sessionId, 'title_change', t, now)
    }
    this.persistLive(live, now)
  }

  private openSession(
    app: { id: ID; exe_name: string; category_id: ID | null },
    kind: SessionKind,
    title: string,
    now: number,
    settings: AppSettings
  ): LiveSession {
    // Merge with this app's just-ended session of the same kind within mergeGap.
    const last = this.store.sessions.lastEndedForApp(app.id, kind)
    if (
      last &&
      last.ended_at &&
      now - last.ended_at <= settings.mergeGapSec * 1000 &&
      dayKey(last.started_at) === dayKey(now)
    ) {
      this.store.sessions.reopen(last.id, now)
      return {
        sessionId: last.id,
        appId: app.id,
        appExe: app.exe_name,
        startedAt: last.started_at,
        durMs: last.duration_sec * 1000,
        activeMs: last.active_sec * 1000,
        idleMs: last.idle_sec * 1000,
        switches: last.switches,
        title: title || last.title_sample,
        day: dayKey(last.started_at),
        categoryId: last.category_id ?? app.category_id,
        isIdle: false,
        kind
      }
    }
    const session = this.store.sessions.open({
      applicationId: app.id,
      deviceId: this.store.catalog.currentDeviceId(),
      categoryId: app.category_id,
      startedAt: now,
      title: title || null,
      kind
    })
    if (kind === 'fg') this.store.sessions.addEvent(session.id, 'focus', title || null, now)
    return {
      sessionId: session.id,
      appId: app.id,
      appExe: app.exe_name,
      startedAt: now,
      durMs: 0,
      activeMs: 0,
      idleMs: 0,
      switches: 0,
      title: title || null,
      day: dayKey(now),
      categoryId: app.category_id,
      isIdle: false,
      kind
    }
  }

  private persistLive(live: LiveSession, now: number): void {
    this.store.sessions.patch(
      live.sessionId,
      {
        duration_sec: Math.round(live.durMs / 1000),
        active_sec: Math.round(live.activeMs / 1000),
        idle_sec: Math.round(live.idleMs / 1000),
        switches: live.switches,
        title_sample: live.title
      },
      now
    )
  }

  private finalizeOne(live: LiveSession, now: number): void {
    const settings = this.deps.getSettings()
    // Discard brand-new noise sessions below the minimum (no real active time).
    if (
      Math.round(live.durMs / 1000) < settings.minSessionSec &&
      Math.round(live.activeMs / 1000) < settings.minSessionSec
    ) {
      this.store.sessions.hardDelete(live.sessionId)
      return
    }
    this.store.sessions.patch(
      live.sessionId,
      {
        ended_at: now,
        duration_sec: Math.round(live.durMs / 1000),
        active_sec: Math.round(live.activeMs / 1000),
        idle_sec: Math.round(live.idleMs / 1000),
        switches: live.switches,
        title_sample: live.title
      },
      now
    )
    if (live.kind === 'fg') this.store.sessions.addEvent(live.sessionId, 'blur', live.title, now)
  }

  private finalizeAll(now: number): void {
    if (this.liveFg) {
      this.finalizeOne(this.liveFg, now)
      this.liveFg = null
    }
    for (const live of this.liveOpen.values()) this.finalizeOne(live, now)
    this.liveOpen.clear()
  }
}
