// ---------------------------------------------------------------------------
// Time helpers. All boundaries are computed in LOCAL time (the user lives in
// local time) but stored/compared as epoch millis. A "day key" is the local
// YYYY-MM-DD string — the canonical bucket for daily aggregation.
// ---------------------------------------------------------------------------

import type { Millis } from './types'

export interface Range {
  start: Millis
  end: Millis
}

export function dayKey(ts: Millis): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function startOfDay(ts: Millis): Millis {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function endOfDay(ts: Millis): Millis {
  return startOfDay(ts) + 86_400_000
}

export function addDays(ts: Millis, n: number): Millis {
  const d = new Date(ts)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

/** Monday as first day of week (ISO). */
export function startOfWeek(ts: Millis): Millis {
  const d = new Date(startOfDay(ts))
  const dow = (d.getDay() + 6) % 7 // 0 = Monday
  d.setDate(d.getDate() - dow)
  return d.getTime()
}

export function startOfMonth(ts: Millis): Millis {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  d.setDate(1)
  return d.getTime()
}

export function startOfYear(ts: Millis): Millis {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  d.setMonth(0, 1)
  return d.getTime()
}

export function todayRange(now: Millis): Range {
  const start = startOfDay(now)
  return { start, end: start + 86_400_000 }
}

export function yesterdayRange(now: Millis): Range {
  const end = startOfDay(now)
  return { start: addDays(end, -1), end }
}

export function weekRange(now: Millis): Range {
  const start = startOfWeek(now)
  return { start, end: addDays(start, 7) }
}

export function lastWeekRange(now: Millis): Range {
  const start = addDays(startOfWeek(now), -7)
  return { start, end: addDays(start, 7) }
}

export function monthRange(now: Millis): Range {
  const start = startOfMonth(now)
  const d = new Date(start)
  d.setMonth(d.getMonth() + 1)
  return { start, end: d.getTime() }
}

export function lastMonthRange(now: Millis): Range {
  const cur = startOfMonth(now)
  const prev = new Date(cur)
  prev.setMonth(prev.getMonth() - 1)
  return { start: prev.getTime(), end: cur }
}

export function yearRange(now: Millis): Range {
  const start = startOfYear(now)
  const d = new Date(start)
  d.setFullYear(d.getFullYear() + 1)
  return { start, end: d.getTime() }
}

export function lastYearRange(now: Millis): Range {
  const cur = startOfYear(now)
  const prev = new Date(cur)
  prev.setFullYear(prev.getFullYear() - 1)
  return { start: prev.getTime(), end: cur }
}

/** Inclusive list of day keys between two timestamps. */
export function dayKeysBetween(start: Millis, end: Millis): string[] {
  const keys: string[] = []
  let cur = startOfDay(start)
  const last = startOfDay(end - 1)
  while (cur <= last) {
    keys.push(dayKey(cur))
    cur = addDays(cur, 1)
  }
  return keys
}

export function hourOf(ts: Millis): number {
  return new Date(ts).getHours()
}
