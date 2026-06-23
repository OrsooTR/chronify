// Recap builder — daily / weekly / monthly / yearly. Produces the payload that
// powers the recap screens AND the shareable "memory cards".
import type { Store } from '../data'
import type { AppRef, MemoryCard, RecapKind, RecapPayload } from '@shared/types'
import { formatDuration, formatHour, formatTimeOfDay } from '@shared/format'
import { dayKey, hourOf } from '@shared/time'
import {
  todayRange,
  yesterdayRange,
  weekRange,
  lastWeekRange,
  monthRange,
  lastMonthRange,
  yearRange,
  lastYearRange
} from '@shared/time'
import { Insights } from './Insights'

interface PeriodRanges {
  cur: { start: number; end: number }
  prev: { start: number; end: number }
}

export class Recap {
  constructor(
    private store: Store,
    private now: () => number
  ) {}

  private ranges(kind: RecapKind, now: number): PeriodRanges {
    switch (kind) {
      case 'daily':
        return { cur: todayRange(now), prev: yesterdayRange(now) }
      case 'weekly':
        return { cur: weekRange(now), prev: lastWeekRange(now) }
      case 'monthly':
        return { cur: monthRange(now), prev: lastMonthRange(now) }
      case 'yearly':
        return { cur: yearRange(now), prev: lastYearRange(now) }
    }
  }

  /** Build the recap for the current period and persist it (upsert). */
  buildAndSave(kind: RecapKind): RecapPayload {
    const payload = this.build(kind)
    this.store.recaps.save(payload, this.now())
    return payload
  }

  /** Generate + persist all kinds — called on a schedule from main. */
  refreshAll(): void {
    for (const k of ['daily', 'weekly', 'monthly', 'yearly'] as RecapKind[]) this.buildAndSave(k)
    this.store.db.persist()
  }

  build(kind: RecapKind): RecapPayload {
    const now = this.now()
    const { cur, prev } = this.ranges(kind, now)
    const stats = this.store.stats

    const total = stats.sumActive(cur.start, cur.end, 'fg')
    const prevTotal = stats.sumActive(prev.start, prev.end, 'fg')
    const fgSessions = stats.rangeSessions(cur.start, cur.end, 'fg')
    const openSessions = stats.rangeSessions(cur.start, cur.end, 'open')
    const topApps = stats.appUsage(cur).slice(0, 5)

    // Longest session (per-app open-time)
    let longest: RecapPayload['longestSession'] = null
    let longestRow = openSessions[0]
    for (const s of openSessions) if (s.active_sec > (longestRow?.active_sec ?? -1)) longestRow = s
    if (longestRow && longestRow.active_sec > 0) {
      const app = this.store.apps.byId(longestRow.application_id)
      if (app) {
        longest = {
          app: this.toRef(app),
          duration_sec: longestRow.active_sec,
          started_at: longestRow.started_at
        }
      }
    }

    // Busiest day + dominant hour + avg start hour (presence stream)
    const byDay = new Map<string, number>()
    const byHour = new Array(24).fill(0)
    let startHourSum = 0
    for (const s of fgSessions) {
      byDay.set(dayKey(s.started_at), (byDay.get(dayKey(s.started_at)) ?? 0) + s.active_sec)
      byHour[hourOf(s.started_at)] += s.active_sec
      startHourSum += hourOf(s.started_at) * 60 + new Date(s.started_at).getMinutes()
    }
    let busiestDay: RecapPayload['busiestDay'] = null
    for (const [day, sec] of byDay) {
      if (!busiestDay || sec > busiestDay.total_sec) busiestDay = { day, total_sec: sec }
    }
    const dominantHour = byHour.some((v) => v > 0) ? byHour.indexOf(Math.max(...byHour)) : null
    const avgStartHour = fgSessions.length ? startHourSum / fgSessions.length / 60 : null

    const payload: RecapPayload = {
      kind,
      period_start: cur.start,
      period_end: cur.end,
      total_sec: total,
      prev_total_sec: prevTotal,
      session_count: openSessions.length,
      active_days: byDay.size,
      topApps,
      longestSession: longest,
      busiestDay,
      dominantHour,
      avgStartHour,
      cards: [],
      insights: new Insights(this.store, () => now).generate().slice(0, 4)
    }
    payload.cards = this.cards(payload)
    return payload
  }

  private toRef(app: {
    id: number
    display_name: string
    exe_name: string
    is_game: 0 | 1
    category_id: number | null
    icon: string | null
  }): AppRef {
    return {
      id: app.id,
      display_name: app.display_name,
      exe_name: app.exe_name,
      is_game: app.is_game,
      category_id: app.category_id,
      icon: app.icon
    }
  }

  private cards(p: RecapPayload): MemoryCard[] {
    const cards: MemoryCard[] = []
    const period =
      p.kind === 'daily'
        ? 'oggi'
        : p.kind === 'weekly'
          ? 'questa settimana'
          : p.kind === 'monthly'
            ? 'questo mese'
            : "quest'anno"

    cards.push({
      id: 'total',
      emoji: '⏱️',
      headline: `${formatDuration(p.total_sec)} al PC`,
      sub: `Il tuo tempo ${period} su ${p.topApps.length} app`,
      accent: '#7c5cff'
    })

    if (p.topApps[0]) {
      cards.push({
        id: 'top_app',
        emoji: p.topApps[0].app.is_game ? '🎮' : '⭐',
        headline: p.topApps[0].app.display_name,
        sub: `La tua app #1 — ${formatDuration(p.topApps[0].total_sec)}`,
        accent: '#3b82f6'
      })
    }

    if (p.avgStartHour != null) {
      cards.push({
        id: 'avg_hour',
        emoji: '🌙',
        headline: `${formatTimeOfDay(p.avgStartHour * 60)}`,
        sub: 'Il tuo orario medio di utilizzo',
        accent: '#06b6d4'
      })
    }

    if (p.longestSession) {
      cards.push({
        id: 'longest',
        emoji: '🔥',
        headline: formatDuration(p.longestSession.duration_sec),
        sub: `Sessione più lunga — ${p.longestSession.app.display_name}`,
        accent: '#f59e0b'
      })
    }

    if (p.dominantHour != null) {
      cards.push({
        id: 'peak',
        emoji: '📈',
        headline: formatHour(p.dominantHour),
        sub: 'La tua fascia oraria dominante',
        accent: '#ec4899'
      })
    }

    if (p.session_count > 0) {
      cards.push({
        id: 'sessions',
        emoji: '🧩',
        headline: `${p.session_count} sessioni`,
        sub: `Su ${p.active_days} giorni attivi`,
        accent: '#10b981'
      })
    }

    return cards
  }
}
