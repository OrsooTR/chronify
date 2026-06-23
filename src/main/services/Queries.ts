// Read-model assembly: turns repositories + live engine state into the DTOs
// the renderer consumes. Keeps IPC handlers thin.
import type { Store } from '../data'
import type { TrackingEngine } from '../tracking/TrackingEngine'
import type {
  AppDetail,
  AppUsage,
  DashboardData,
  HeatmapDay,
  ID,
  SessionDetail,
  SessionLengthBucket,
  TimelineBlock,
  TrendCompare
} from '@shared/types'
import {
  weekRange,
  lastWeekRange,
  startOfDay,
  endOfDay,
  addDays
} from '@shared/time'

function trend(current: number, previous: number): TrendCompare {
  const delta = previous > 0 ? (current - previous) / previous : null
  return { current, previous, delta }
}

export class Queries {
  constructor(
    private store: Store,
    private engine: TrackingEngine,
    private now: () => number
  ) {}

  dashboard(): DashboardData {
    const now = this.now()
    const wk = weekRange(now)
    const today = { start: startOfDay(now), end: endOfDay(now) }
    return {
      totals: this.store.stats.totals(now),
      current: this.engine.getCurrent(),
      topAppsWeek: this.store.stats.appUsage(wk).slice(0, 6),
      recentApps: this.store.stats.recentApps(6),
      hourlyToday: this.store.stats.hourly(today.start, today.end)
    }
  }

  apps(sort: 'total' | 'recent' | 'sessions' = 'total'): AppUsage[] {
    const list = this.store.stats.appUsage()
    if (sort === 'recent') return list.sort((a, b) => (b.last_used ?? 0) - (a.last_used ?? 0))
    if (sort === 'sessions') return list.sort((a, b) => b.sessions - a.sessions)
    return list // already by total desc
  }

  appDetail(appId: ID): AppDetail {
    const now = this.now()
    const app = this.store.apps.byId(appId)
    if (!app) throw new Error(`App ${appId} not found`)
    const category =
      app.category_id != null
        ? this.store.catalog.categories().find((c) => c.id === app.category_id) ?? null
        : null
    const agg = this.store.stats.appAggregate(appId)

    const w = weekRange(now)
    const lw = lastWeekRange(now)
    const cur7 = this.store.stats.appActiveBetween(appId, w.start, w.end)
    const prev7 = this.store.stats.appActiveBetween(appId, lw.start, lw.end)

    const start30 = startOfDay(addDays(now, -29))
    const prevStart30 = startOfDay(addDays(now, -59))
    const cur30 = this.store.stats.appActiveBetween(appId, start30, now + 1)
    const prev30 = this.store.stats.appActiveBetween(appId, prevStart30, start30)

    return {
      app,
      category,
      total_sec: agg.total_sec,
      sessions: agg.sessions,
      avg_sec: agg.avg_sec,
      longest_sec: agg.longest_sec,
      active_days: this.store.stats.activeDaysForApp(appId),
      first_seen: app.first_seen,
      last_used: agg.last_used,
      hourly: this.store.stats.hourlyForApp(appId),
      daily: this.store.stats.dailyForApp(appId, now, 90),
      trend7: trend(cur7, prev7),
      trend30: trend(cur30, prev30)
    }
  }

  timeline(dayKeyStr: string): TimelineBlock[] {
    const [y, m, d] = dayKeyStr.split('-').map(Number)
    const start = new Date(y, m - 1, d, 0, 0, 0, 0).getTime()
    const end = start + 86_400_000
    return this.store.stats.timeline(start, end)
  }

  heatmap(days: number): HeatmapDay[] {
    return this.store.stats.heatmap(this.now(), days)
  }

  hourly(range: 'today' | 'week' | 'month' | 'all'): number[] {
    const now = this.now()
    if (range === 'today') return this.store.stats.hourly(startOfDay(now), endOfDay(now))
    if (range === 'week') {
      const w = weekRange(now)
      return this.store.stats.hourly(w.start, w.end)
    }
    if (range === 'month') {
      const start = startOfDay(addDays(now, -29))
      return this.store.stats.hourly(start, now + 1)
    }
    return this.store.stats.hourly(0, now + 1)
  }

  sessionLengths(): SessionLengthBucket[] {
    return this.store.stats.sessionLengths()
  }

  sessionDetail(sessionId: ID): SessionDetail {
    const session = this.store.sessions.byId(sessionId)
    if (!session) throw new Error(`Session ${sessionId} not found`)
    const app = this.store.apps.byId(session.application_id)
    if (!app) throw new Error(`App ${session.application_id} not found`)
    const category =
      session.category_id != null
        ? this.store.catalog.categories().find((c) => c.id === session.category_id) ?? null
        : null
    return {
      session,
      app: {
        id: app.id,
        display_name: app.display_name,
        exe_name: app.exe_name,
        is_game: app.is_game,
        category_id: app.category_id,
        icon: app.icon
      },
      category,
      notes: this.store.catalog.notesForSession(sessionId),
      tags: this.store.catalog.tagsForSession(sessionId)
    }
  }
}
