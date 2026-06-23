// ---------------------------------------------------------------------------
// The single typed contract between renderer and main. The preload exposes
// `window.playtrace` implementing `PlayTraceApi`; main registers handlers for
// the same channels. Changing a signature here flags both sides at compile.
// ---------------------------------------------------------------------------

import type {
  AppDetail,
  AppSettings,
  AppUsage,
  Category,
  DashboardData,
  ExportFormat,
  HeatmapDay,
  ID,
  Insight,
  MemoryCard,
  Recap,
  RecapKind,
  RecapPayload,
  SessionDetail,
  SessionLengthBucket,
  Tag,
  TimelineBlock
} from './types'

export const IPC = {
  dashboard: 'pt:dashboard',
  apps: 'pt:apps',
  appDetail: 'pt:appDetail',
  appUpdate: 'pt:appUpdate',
  timeline: 'pt:timeline',
  heatmap: 'pt:heatmap',
  hourly: 'pt:hourly',
  sessionLengths: 'pt:sessionLengths',
  recap: 'pt:recap',
  recapHistory: 'pt:recapHistory',
  insights: 'pt:insights',
  categories: 'pt:categories',
  setSessionCategory: 'pt:setSessionCategory',
  sessionDetail: 'pt:sessionDetail',
  addNote: 'pt:addNote',
  tags: 'pt:tags',
  createTag: 'pt:createTag',
  attachTag: 'pt:attachTag',
  detachTag: 'pt:detachTag',
  getSettings: 'pt:getSettings',
  setSettings: 'pt:setSettings',
  exportData: 'pt:exportData',
  setTracking: 'pt:setTracking',
  // push channel main → renderer
  tick: 'pt:tick'
} as const

export interface ExportResult {
  ok: boolean
  filePath?: string
  canceled?: boolean
  error?: string
}

export interface SeriesPoint {
  label: string
  value: number
}

export interface PlayTraceApi {
  getDashboard(): Promise<DashboardData>
  getApps(sort?: 'total' | 'recent' | 'sessions'): Promise<AppUsage[]>
  getAppDetail(appId: ID): Promise<AppDetail>
  updateApp(appId: ID, patch: { display_name?: string; category_id?: ID | null; is_game?: 0 | 1 }): Promise<void>
  getTimeline(dayKey: string): Promise<TimelineBlock[]>
  getHeatmap(days: number): Promise<HeatmapDay[]>
  getHourly(range: 'today' | 'week' | 'month' | 'all'): Promise<number[]>
  getSessionLengths(): Promise<SessionLengthBucket[]>
  getRecap(kind: RecapKind, periodStart?: number): Promise<RecapPayload>
  getRecapHistory(kind: RecapKind): Promise<Array<{ period_start: number; generated_at: number; payload: RecapPayload }>>
  getInsights(): Promise<Insight[]>
  getCategories(): Promise<Category[]>
  setSessionCategory(sessionId: ID, categoryId: ID | null): Promise<void>
  getSessionDetail(sessionId: ID): Promise<SessionDetail>
  addNote(sessionId: ID, body: string): Promise<void>
  getTags(): Promise<Tag[]>
  createTag(name: string, color: string): Promise<Tag>
  attachTag(sessionId: ID, tagId: ID): Promise<void>
  detachTag(sessionId: ID, tagId: ID): Promise<void>
  getSettings(): Promise<AppSettings>
  setSettings(patch: Partial<AppSettings>): Promise<AppSettings>
  exportData(format: ExportFormat, range?: { start: number; end: number }): Promise<ExportResult>
  setTracking(enabled: boolean): Promise<void>
  onTick(cb: (data: DashboardData) => void): () => void
}

// Re-export types the renderer commonly needs through one import site.
export type {
  AppDetail,
  AppSettings,
  AppUsage,
  Category,
  DashboardData,
  HeatmapDay,
  Insight,
  MemoryCard,
  Recap,
  RecapKind,
  RecapPayload,
  SessionDetail,
  SessionLengthBucket,
  Tag,
  TimelineBlock
}
