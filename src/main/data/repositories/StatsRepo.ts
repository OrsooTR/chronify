// Aggregate read-model queries.
//   kind 'fg'   → wall-clock "PC time": totals, timeline, heatmap, hourly.
//   kind 'open' → per-app concurrent open-time: app usage, app detail.
// Metric = active_sec (idle removed). Day/hour bucketing is done in JS so it
// respects LOCAL time; sessions are split at midnight so day attribution is exact.
import type { Db } from '../Db'
import type {
  AppRef,
  AppUsage,
  DayBucket,
  HeatmapDay,
  ID,
  SessionLengthBucket,
  Totals,
  TimelineBlock,
  Seconds
} from '@shared/types'
import type { SessionKind } from './SessionsRepo'
import { dayKey, hourOf, dayKeysBetween } from '@shared/time'
import {
  todayRange,
  yesterdayRange,
  weekRange,
  lastWeekRange,
  monthRange,
  lastMonthRange,
  yearRange,
  lastYearRange,
  startOfDay,
  addDays
} from '@shared/time'

interface UsageRow {
  id: ID
  display_name: string
  exe_name: string
  is_game: 0 | 1
  category_id: ID | null
  icon: string | null
  total: number
  sessions: number
  avg: number
  longest: number
  last_used: number
}

interface RawSession {
  id: ID
  application_id: ID
  started_at: number
  ended_at: number | null
  duration_sec: number
  active_sec: number
  idle_sec: number
  category_id: ID | null
  title_sample: string | null
}

export class StatsRepo {
  constructor(private db: Db) {}

  // -- PC presence (kind 'fg') ---------------------------------------------

  sumActive(start: number, end: number, kind: SessionKind = 'fg'): Seconds {
    const r = this.db.get<{ s: number }>(
      `SELECT COALESCE(SUM(active_sec),0) AS s FROM session
       WHERE kind = ? AND started_at >= ? AND started_at < ? AND deleted_at IS NULL`,
      [kind, start, end]
    )
    return r?.s ?? 0
  }

  allTimeActive(kind: SessionKind = 'fg'): Seconds {
    const r = this.db.get<{ s: number }>(
      `SELECT COALESCE(SUM(active_sec),0) AS s FROM session WHERE kind = ? AND deleted_at IS NULL`,
      [kind]
    )
    return r?.s ?? 0
  }

  totals(now: number): Totals {
    const t = todayRange(now)
    const y = yesterdayRange(now)
    const w = weekRange(now)
    const lw = lastWeekRange(now)
    const m = monthRange(now)
    const lm = lastMonthRange(now)
    const yr = yearRange(now)
    const ly = lastYearRange(now)
    return {
      today: this.sumActive(t.start, t.end),
      yesterday: this.sumActive(y.start, y.end),
      week: this.sumActive(w.start, w.end),
      lastWeek: this.sumActive(lw.start, lw.end),
      month: this.sumActive(m.start, m.end),
      lastMonth: this.sumActive(lm.start, lm.end),
      year: this.sumActive(yr.start, yr.end),
      lastYear: this.sumActive(ly.start, ly.end),
      allTime: this.allTimeActive()
    }
  }

  /** 24 hourly buckets (active seconds) over a range, presence stream. */
  hourly(start: number, end: number, kind: SessionKind = 'fg'): number[] {
    const buckets = new Array(24).fill(0)
    for (const s of this.rangeSessions(start, end, kind)) buckets[hourOf(s.started_at)] += s.active_sec
    return buckets
  }

  daily(now: number, days: number, kind: SessionKind = 'fg'): DayBucket[] {
    const start = startOfDay(addDays(now, -(days - 1)))
    const end = startOfDay(now) + 86_400_000
    const map = new Map<string, number>()
    for (const k of dayKeysBetween(start, end)) map.set(k, 0)
    for (const s of this.rangeSessions(start, end, kind)) {
      const k = dayKey(s.started_at)
      map.set(k, (map.get(k) ?? 0) + s.active_sec)
    }
    return [...map.entries()].map(([day, total_sec]) => ({ day, total_sec }))
  }

  heatmap(now: number, days: number): HeatmapDay[] {
    const buckets = this.daily(now, days)
    const max = Math.max(1, ...buckets.map((b) => b.total_sec))
    const level = (sec: number): 0 | 1 | 2 | 3 | 4 => {
      if (sec === 0) return 0
      const r = sec / max
      if (r < 0.25) return 1
      if (r < 0.5) return 2
      if (r < 0.75) return 3
      return 4
    }
    return buckets.map((b) => ({ day: b.day, total_sec: b.total_sec, level: level(b.total_sec) }))
  }

  timeline(start: number, end: number): TimelineBlock[] {
    const rows = this.db.all<UsageRow & RawSession>(
      `SELECT s.id, s.application_id, s.started_at, s.ended_at, s.duration_sec, s.active_sec,
              s.idle_sec, s.category_id, s.title_sample,
              a.display_name, a.exe_name, a.is_game, a.icon
       FROM session s JOIN application a ON a.id = s.application_id
       WHERE s.kind = 'fg' AND s.started_at < ?
             AND COALESCE(s.ended_at, s.started_at + s.duration_sec*1000) > ?
             AND s.deleted_at IS NULL
       ORDER BY s.started_at ASC`,
      [end, start]
    )
    return rows.map((r) => ({
      session_id: r.id,
      app: {
        id: r.application_id,
        display_name: r.display_name,
        exe_name: r.exe_name,
        is_game: r.is_game,
        category_id: r.category_id,
        icon: r.icon
      },
      started_at: r.started_at,
      ended_at: r.ended_at ?? r.started_at + r.duration_sec * 1000,
      duration_sec: r.duration_sec,
      active_sec: r.active_sec,
      idle_sec: r.idle_sec,
      category_id: r.category_id,
      title: r.title_sample
    }))
  }

  rangeSessions(start: number, end: number, kind: SessionKind = 'fg'): RawSession[] {
    return this.db.all<RawSession>(
      `SELECT id, application_id, started_at, ended_at, duration_sec, active_sec, idle_sec,
              category_id, title_sample
       FROM session
       WHERE kind = ? AND started_at >= ? AND started_at < ? AND deleted_at IS NULL
       ORDER BY started_at ASC`,
      [kind, start, end]
    )
  }

  countSessions(start: number, end: number, kind: SessionKind = 'open'): number {
    const r = this.db.get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM session
       WHERE kind = ? AND started_at >= ? AND started_at < ? AND deleted_at IS NULL`,
      [kind, start, end]
    )
    return r?.c ?? 0
  }

  // -- per-app (kind 'open') -----------------------------------------------

  private toUsage(rows: UsageRow[]): AppUsage[] {
    return rows.map((r) => ({
      app: this.appRef(r),
      total_sec: r.total ?? 0,
      sessions: r.sessions ?? 0,
      avg_sec: Math.round(r.avg ?? 0),
      longest_sec: r.longest ?? 0,
      last_used: r.last_used ?? null
    }))
  }

  private appRef(r: UsageRow): AppRef {
    return {
      id: r.id,
      display_name: r.display_name,
      exe_name: r.exe_name,
      is_game: r.is_game,
      category_id: r.category_id,
      icon: r.icon
    }
  }

  appUsage(range?: { start: number; end: number }): AppUsage[] {
    const where = range
      ? `WHERE s.kind = 'open' AND s.started_at >= ? AND s.started_at < ? AND s.deleted_at IS NULL`
      : `WHERE s.kind = 'open' AND s.deleted_at IS NULL`
    const params = range ? [range.start, range.end] : []
    const rows = this.db.all<UsageRow>(
      `SELECT a.id, a.display_name, a.exe_name, a.is_game, a.category_id, a.icon,
              COALESCE(SUM(s.active_sec),0) AS total,
              COUNT(*) AS sessions,
              AVG(s.active_sec) AS avg,
              MAX(s.active_sec) AS longest,
              MAX(s.started_at) AS last_used
       FROM session s JOIN application a ON a.id = s.application_id
       ${where}
       GROUP BY a.id
       ORDER BY total DESC`,
      params
    )
    return this.toUsage(rows)
  }

  recentApps(limit = 6): AppUsage[] {
    const all = this.appUsage()
    return [...all].sort((a, b) => (b.last_used ?? 0) - (a.last_used ?? 0)).slice(0, limit)
  }

  sessionLengths(): SessionLengthBucket[] {
    const defs: Array<{ label: string; min: number; max: number }> = [
      { label: '< 5m', min: 0, max: 300 },
      { label: '5–15m', min: 300, max: 900 },
      { label: '15–30m', min: 900, max: 1800 },
      { label: '30–60m', min: 1800, max: 3600 },
      { label: '1–2h', min: 3600, max: 7200 },
      { label: '2–4h', min: 7200, max: 14400 },
      { label: '4h+', min: 14400, max: Infinity }
    ]
    const rows = this.db.all<{ active_sec: number }>(
      `SELECT active_sec FROM session WHERE kind = 'open' AND deleted_at IS NULL`
    )
    return defs.map((d) => ({
      label: d.label,
      count: rows.filter((r) => r.active_sec >= d.min && r.active_sec < d.max).length
    }))
  }

  activeDaysForApp(appId: ID): number {
    const rows = this.db.all<{ started_at: number }>(
      `SELECT started_at FROM session WHERE kind = 'open' AND application_id = ? AND deleted_at IS NULL`,
      [appId]
    )
    return new Set(rows.map((r) => dayKey(r.started_at))).size
  }

  hourlyForApp(appId: ID): number[] {
    const rows = this.db.all<{ started_at: number; active_sec: number }>(
      `SELECT started_at, active_sec FROM session
       WHERE kind = 'open' AND application_id = ? AND deleted_at IS NULL`,
      [appId]
    )
    const buckets = new Array(24).fill(0)
    for (const r of rows) buckets[hourOf(r.started_at)] += r.active_sec
    return buckets
  }

  dailyForApp(appId: ID, now: number, days: number): DayBucket[] {
    const start = startOfDay(addDays(now, -(days - 1)))
    const end = startOfDay(now) + 86_400_000
    const map = new Map<string, number>()
    for (const k of dayKeysBetween(start, end)) map.set(k, 0)
    const rows = this.db.all<{ started_at: number; active_sec: number }>(
      `SELECT started_at, active_sec FROM session
       WHERE kind = 'open' AND application_id = ? AND started_at >= ? AND started_at < ? AND deleted_at IS NULL`,
      [appId, start, end]
    )
    for (const r of rows) {
      const k = dayKey(r.started_at)
      if (map.has(k)) map.set(k, (map.get(k) ?? 0) + r.active_sec)
    }
    return [...map.entries()].map(([day, total_sec]) => ({ day, total_sec }))
  }

  appAggregate(appId: ID): {
    total_sec: number
    sessions: number
    avg_sec: number
    longest_sec: number
    last_used: number | null
  } {
    const r = this.db.get<{
      total: number
      sessions: number
      avg: number
      longest: number
      last_used: number | null
    }>(
      `SELECT COALESCE(SUM(active_sec),0) AS total, COUNT(*) AS sessions,
              AVG(active_sec) AS avg, MAX(active_sec) AS longest, MAX(started_at) AS last_used
       FROM session WHERE kind = 'open' AND application_id = ? AND deleted_at IS NULL`,
      [appId]
    )
    return {
      total_sec: r?.total ?? 0,
      sessions: r?.sessions ?? 0,
      avg_sec: Math.round(r?.avg ?? 0),
      longest_sec: r?.longest ?? 0,
      last_used: r?.last_used ?? null
    }
  }

  appActiveBetween(appId: ID, start: number, end: number): Seconds {
    const r = this.db.get<{ s: number }>(
      `SELECT COALESCE(SUM(active_sec),0) AS s FROM session
       WHERE kind = 'open' AND application_id = ? AND started_at >= ? AND started_at < ? AND deleted_at IS NULL`,
      [appId, start, end]
    )
    return r?.s ?? 0
  }
}
