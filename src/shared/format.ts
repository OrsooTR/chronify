// Human formatting shared by recap/cards (main) and UI (renderer).
import type { Seconds, Millis } from './types'

/** "9h 14m", "47m", "12s". Compact, no leading zero units. */
export function formatDuration(sec: Seconds): string {
  sec = Math.max(0, Math.round(sec))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`
  if (m > 0) return s > 0 && m < 5 ? `${m}m ${s}s` : `${m}m`
  return `${s}s`
}

/** "9:14" clock-style for big stat numbers. */
export function formatHoursMinutes(sec: Seconds): string {
  sec = Math.max(0, Math.round(sec))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  return `${h}:${String(m).padStart(2, '0')}`
}

export function formatHour(h: number): string {
  return `${String(h).padStart(2, '0')}:00`
}

export function formatClock(ts: Millis): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function formatTimeOfDay(minutesIntoDay: number): string {
  const h = Math.floor(minutesIntoDay / 60) % 24
  const m = Math.round(minutesIntoDay % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatDate(ts: Millis): string {
  return new Date(ts).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

export function formatDateShort(ts: Millis): string {
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** delta from TrendCompare → "+34%" / "-12%" / "—". */
export function formatTrend(delta: number | null): string {
  if (delta === null) return '—'
  const pct = Math.round(delta * 100)
  return `${pct >= 0 ? '+' : ''}${pct}%`
}

export function relativeTime(ts: Millis | null, now: Millis): string {
  if (ts == null) return 'mai'
  const diff = now - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'ora'
  if (min < 60) return `${min} min fa`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h fa`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d}g fa`
  return formatDate(ts)
}
