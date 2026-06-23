// ---------------------------------------------------------------------------
// PlayTrace — shared domain types (used by both main and renderer).
// Every persisted entity carries id / created_at / updated_at, and a
// deleted_at for soft delete where it makes sense.
// Timestamps are epoch milliseconds (UTC). Durations are seconds.
// ---------------------------------------------------------------------------

export type ID = number
export type Millis = number
export type Seconds = number

export interface BaseEntity {
  id: ID
  created_at: Millis
  updated_at: Millis
  deleted_at: Millis | null
}

export type CategoryKey =
  | 'gaming'
  | 'work'
  | 'study'
  | 'browsing'
  | 'social'
  | 'creative'
  | 'idle'
  | 'other'

export interface Category {
  id: ID
  key: CategoryKey
  label: string
  color: string
  is_productive: 0 | 1
}

export interface Device extends BaseEntity {
  name: string
  os: string
  hostname: string
  is_current: 0 | 1
}

export interface Application extends BaseEntity {
  /** Normalized key, e.g. "discord.exe". */
  exe_name: string
  exe_path: string | null
  /** Best human label we have, editable by the user. */
  display_name: string
  category_id: ID | null
  is_game: 0 | 1
  icon: string | null
  first_seen: Millis
  last_seen: Millis
}

export interface Session extends BaseEntity {
  application_id: ID
  device_id: ID
  started_at: Millis
  ended_at: Millis | null
  /** Total wall-clock span of the session. */
  duration_sec: Seconds
  /** Time the user was actually active (duration - idle). */
  active_sec: Seconds
  idle_sec: Seconds
  category_id: ID | null
  /** A representative window title for the session. */
  title_sample: string | null
  /** Number of window/title switches observed. */
  switches: number
}

export type ActivityEventType =
  | 'focus'
  | 'blur'
  | 'title_change'
  | 'idle_start'
  | 'idle_end'

export interface ActivityEvent {
  id: ID
  session_id: ID
  type: ActivityEventType
  window_title: string | null
  ts: Millis
}

export interface IdlePeriod {
  id: ID
  session_id: ID
  started_at: Millis
  ended_at: Millis | null
  duration_sec: Seconds
}

export interface Tag {
  id: ID
  name: string
  color: string
}

export interface Note {
  id: ID
  session_id: ID
  body: string
  created_at: Millis
}

export type RecapKind = 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface Recap {
  id: ID
  kind: RecapKind
  period_start: Millis
  period_end: Millis
  payload: RecapPayload
  generated_at: Millis
}

export type InsightKind =
  | 'peak_hours'
  | 'frequent_app'
  | 'anomaly'
  | 'abandoned_app'
  | 'trend_up'
  | 'trend_down'
  | 'weekly_pattern'
  | 'night_owl'
  | 'long_focus'
  | 'streak'
  | 'over_average'
  | 'over_threshold'

export interface Insight {
  id: string
  kind: InsightKind
  severity: 'info' | 'positive' | 'warning'
  title: string
  body: string
  payload?: Record<string, unknown>
}

export type ExportFormat = 'csv' | 'json'

// ---------------------------------------------------------------------------
// Read models / view DTOs returned to the renderer (not raw rows).
// ---------------------------------------------------------------------------

export interface AppRef {
  id: ID
  display_name: string
  exe_name: string
  is_game: 0 | 1
  category_id: ID | null
  icon: string | null
}

export interface Totals {
  today: Seconds
  yesterday: Seconds
  week: Seconds
  lastWeek: Seconds
  month: Seconds
  lastMonth: Seconds
  year: Seconds
  lastYear: Seconds
  allTime: Seconds
}

export interface AppUsage {
  app: AppRef
  total_sec: Seconds
  sessions: number
  avg_sec: Seconds
  longest_sec: Seconds
  last_used: Millis | null
}

export interface CurrentSession {
  session_id: ID
  app: AppRef
  started_at: Millis
  active_sec: Seconds
  idle_sec: Seconds
  title: string | null
  is_idle: boolean
}

export interface DashboardData {
  totals: Totals
  current: CurrentSession | null
  topAppsWeek: AppUsage[]
  recentApps: AppUsage[]
  hourlyToday: number[] // 24 buckets, seconds
}

export interface AppDetail {
  app: Application
  category: Category | null
  total_sec: Seconds
  sessions: number
  avg_sec: Seconds
  longest_sec: Seconds
  active_days: number
  first_seen: Millis
  last_used: Millis | null
  hourly: number[] // 24 buckets, seconds
  daily: DayBucket[] // last 90 days
  trend7: TrendCompare
  trend30: TrendCompare
}

export interface TrendCompare {
  current: Seconds
  previous: Seconds
  /** -1..+inf, fraction change. null when previous is 0. */
  delta: number | null
}

export interface DayBucket {
  /** Local day key YYYY-MM-DD. */
  day: string
  total_sec: Seconds
}

export interface TimelineBlock {
  session_id: ID
  app: AppRef
  started_at: Millis
  ended_at: Millis
  duration_sec: Seconds
  active_sec: Seconds
  idle_sec: Seconds
  category_id: ID | null
  title: string | null
}

export interface HeatmapDay {
  day: string // YYYY-MM-DD
  total_sec: Seconds
  level: 0 | 1 | 2 | 3 | 4
}

export interface SessionLengthBucket {
  label: string
  count: number
}

export interface RecapPayload {
  kind: RecapKind
  period_start: Millis
  period_end: Millis
  total_sec: Seconds
  prev_total_sec: Seconds
  session_count: number
  active_days: number
  topApps: AppUsage[]
  longestSession: { app: AppRef; duration_sec: Seconds; started_at: Millis } | null
  busiestDay: { day: string; total_sec: Seconds } | null
  dominantHour: number | null
  avgStartHour: number | null
  cards: MemoryCard[]
  insights: Insight[]
}

export interface MemoryCard {
  id: string
  emoji: string
  headline: string
  sub?: string
  accent?: string
}

export interface SessionDetail {
  session: Session
  app: AppRef
  category: Category | null
  notes: Note[]
  tags: Tag[]
}

export interface AppSettings {
  idleThresholdSec: number
  /** Sessions shorter than this (sec) are discarded as noise. */
  minSessionSec: number
  /** Gap (sec) within which two sessions of the same app are merged. */
  mergeGapSec: number
  theme: 'dark' | 'light' | 'system'
  /** Accent color (hex) — UI personalization. */
  accent: string
  trackingEnabled: boolean
  /** Daily usage soft threshold (minutes) for alerts; 0 = off. */
  dailyThresholdMin: number
  /** Master switch for smart native notifications. */
  notificationsEnabled: boolean
  launchOnStartup: boolean
  /** Check for app updates automatically on launch. */
  autoUpdate: boolean
}
