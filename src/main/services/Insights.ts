// Insight engine: derives human, actionable observations from the raw data.
// Pure functions over StatsRepo output so they're easy to extend/test.
import type { Store } from '../data'
import type { Insight } from '@shared/types'
import { formatDuration, formatHour } from '@shared/format'

const DAY = 86_400_000

export class Insights {
  constructor(
    private store: Store,
    private now: () => number
  ) {}

  generate(): Insight[] {
    const now = this.now()
    const out: Insight[] = []
    const hourly = this.store.stats.hourly(0, now + 1)
    const totalAll = hourly.reduce((a, b) => a + b, 0)
    if (totalAll < 60) return out // not enough data yet

    // Peak hours
    const peakHour = hourly.indexOf(Math.max(...hourly))
    out.push({
      id: 'peak_hours',
      kind: 'peak_hours',
      severity: 'info',
      title: 'Orario di picco',
      body: `Usi il PC soprattutto intorno alle ${formatHour(peakHour)}.`,
      payload: { hour: peakHour }
    })

    // Night owl
    const night = hourly.slice(0, 6).reduce((a, b) => a + b, 0)
    if (night / totalAll > 0.2) {
      out.push({
        id: 'night_owl',
        kind: 'night_owl',
        severity: 'warning',
        title: 'Comportamento notturno',
        body: `Il ${Math.round((night / totalAll) * 100)}% del tuo utilizzo è tra mezzanotte e le 6.`
      })
    }

    // Weekly trend
    const week = this.store.stats.totals(now)
    if (week.lastWeek > 0) {
      const delta = (week.week - week.lastWeek) / week.lastWeek
      if (Math.abs(delta) >= 0.15) {
        out.push({
          id: 'weekly_trend',
          kind: delta > 0 ? 'trend_up' : 'trend_down',
          severity: delta > 0 ? 'warning' : 'positive',
          title: delta > 0 ? 'In aumento' : 'In calo',
          body: `Questa settimana ${delta > 0 ? '+' : ''}${Math.round(delta * 100)}% rispetto alla scorsa.`
        })
      }
    }

    // Long focus
    const longest = this.store.stats.appUsage().reduce((m, a) => Math.max(m, a.longest_sec), 0)
    if (longest >= 3600) {
      out.push({
        id: 'long_focus',
        kind: 'long_focus',
        severity: 'info',
        title: 'Sessione record',
        body: `La tua sessione più lunga è durata ${formatDuration(longest)}.`
      })
    }

    // Most frequent app (by sessions)
    const bySessions = [...this.store.stats.appUsage()].sort((a, b) => b.sessions - a.sessions)[0]
    if (bySessions && bySessions.sessions >= 5) {
      out.push({
        id: 'frequent_app',
        kind: 'frequent_app',
        severity: 'info',
        title: 'App più frequente',
        body: `Hai aperto ${bySessions.app.display_name} ${bySessions.sessions} volte.`,
        payload: { appId: bySessions.app.id }
      })
    }

    // Abandoned app: meaningful past use, untouched 30+ days
    const abandoned = this.store.stats
      .appUsage()
      .filter((a) => a.total_sec > 3600 && a.last_used && now - a.last_used > 30 * DAY)
      .sort((a, b) => b.total_sec - a.total_sec)[0]
    if (abandoned) {
      out.push({
        id: 'abandoned_app',
        kind: 'abandoned_app',
        severity: 'info',
        title: 'App abbandonata',
        body: `Non usi ${abandoned.app.display_name} da oltre 30 giorni (${formatDuration(abandoned.total_sec)} totali).`,
        payload: { appId: abandoned.app.id }
      })
    }

    // Streak: consecutive days up to today with usage
    const daily = this.store.stats.daily(now, 60)
    let streak = 0
    for (let i = daily.length - 1; i >= 0; i--) {
      if (daily[i].total_sec > 0) streak++
      else break
    }
    if (streak >= 3) {
      out.push({
        id: 'streak',
        kind: 'streak',
        severity: 'positive',
        title: 'Streak attiva',
        body: `${streak} giorni consecutivi di utilizzo.`,
        payload: { streak }
      })
    }

    // Daily over average
    const last7 = daily.slice(-7)
    const avg7 = last7.reduce((a, b) => a + b.total_sec, 0) / Math.max(1, last7.length)
    if (week.today > avg7 * 1.3 && avg7 > 0) {
      out.push({
        id: 'over_average',
        kind: 'over_average',
        severity: 'warning',
        title: 'Sopra la media',
        body: `Oggi hai già superato del ${Math.round((week.today / avg7 - 1) * 100)}% la tua media giornaliera.`
      })
    }

    return out
  }
}
