// Smart, opt-in native notifications. Runs cheap checks on a 60s interval and
// fires each alert at most once per day (in-memory dedupe by day-scoped key).
import { Notification } from 'electron'
import type { Store } from '../data'
import type { AppSettings } from '@shared/types'
import { dayKey, todayRange } from '@shared/time'
import { formatDuration } from '@shared/format'
import { appIcon } from '../branding/icon'

export class NotificationService {
  private timer: NodeJS.Timeout | null = null
  private fired = new Set<string>()

  constructor(
    private store: Store,
    private now: () => number,
    private getSettings: () => AppSettings
  ) {}

  start(): void {
    this.timer = setInterval(() => this.check(), 60_000)
    setTimeout(() => this.check(), 8000)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  private notify(key: string, title: string, body: string): void {
    if (this.fired.has(key) || !Notification.isSupported()) return
    this.fired.add(key)
    const icon = appIcon()
    new Notification({ title, body, icon: icon.isEmpty() ? undefined : icon, silent: false }).show()
  }

  private check(): void {
    const s = this.getSettings()
    if (!s.notificationsEnabled || !s.trackingEnabled) return
    const now = this.now()
    const day = dayKey(now)
    const t = todayRange(now)
    const today = this.store.stats.sumActive(t.start, t.end, 'fg')

    // 1. Daily soft threshold
    if (s.dailyThresholdMin > 0 && today >= s.dailyThresholdMin * 60) {
      this.notify(
        `${day}:threshold`,
        '⏰ Soglia giornaliera superata',
        `Oggi hai usato il PC per ${formatDuration(today)} (soglia ${s.dailyThresholdMin} min).`
      )
    }

    // 2. Over weekly average (last 7 days, excluding today)
    const daily = this.store.stats.daily(now, 8, 'fg')
    const prev7 = daily.slice(0, 7)
    const avg = prev7.reduce((a, b) => a + b.total_sec, 0) / Math.max(1, prev7.length)
    if (avg > 600 && today > avg * 1.3) {
      this.notify(
        `${day}:overavg`,
        '📈 Sopra la media',
        `Oggi sei già ${Math.round((today / avg - 1) * 100)}% sopra la tua media giornaliera.`
      )
    }

    // 3. Long single open session (still running)
    const longOpen = this.store.db.get<{ name: string; active: number }>(
      `SELECT a.display_name AS name, s.active_sec AS active
       FROM session s JOIN application a ON a.id = s.application_id
       WHERE s.kind = 'open' AND s.ended_at IS NULL AND s.deleted_at IS NULL
       ORDER BY s.active_sec DESC LIMIT 1`
    )
    if (longOpen && longOpen.active >= 7200) {
      const bucket = Math.floor(longOpen.active / 3600)
      this.notify(
        `${day}:long:${longOpen.name}:${bucket}`,
        '🔥 Sessione lunga',
        `${bucket}h+ di fila su ${longOpen.name}. Magari una pausa?`
      )
    }

    // 4. Streak milestones
    const streakDaily = this.store.stats.daily(now, 60, 'fg')
    let streak = 0
    for (let i = streakDaily.length - 1; i >= 0; i--) {
      if (streakDaily[i].total_sec > 0) streak++
      else break
    }
    if ([3, 7, 14, 30, 50, 100].includes(streak)) {
      this.notify(
        `streak:${streak}`,
        '✨ Streak!',
        `${streak} giorni consecutivi di utilizzo tracciato.`
      )
    }
  }
}
