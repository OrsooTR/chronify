import { ipcMain } from 'electron'
import type { Store } from '../data'
import type { TrackingEngine } from '../tracking/TrackingEngine'
import { Queries } from '../services/Queries'
import { Insights } from '../services/Insights'
import { Recap } from '../services/Recap'
import { Exporter } from '../services/Exporter'
import { IPC } from '@shared/ipc-contract'
import type { AppSettings, ExportFormat, ID, RecapKind } from '@shared/types'

export interface IpcContext {
  store: Store
  engine: TrackingEngine
  now: () => number
  onSettingsChanged: (s: AppSettings) => void
}

export function registerIpc(ctx: IpcContext): void {
  const { store, engine, now } = ctx
  const queries = new Queries(store, engine, now)
  const insights = new Insights(store, now)
  const recap = new Recap(store, now)
  const exporter = new Exporter(store)

  const h = <A extends unknown[], R>(channel: string, fn: (...args: A) => R | Promise<R>): void => {
    ipcMain.handle(channel, (_e, ...args) => fn(...(args as A)))
  }

  h(IPC.dashboard, () => queries.dashboard())
  h(IPC.apps, (sort?: 'total' | 'recent' | 'sessions') => queries.apps(sort))
  h(IPC.appDetail, (appId: ID) => queries.appDetail(appId))
  h(IPC.appUpdate, (appId: ID, patch: { display_name?: string; category_id?: ID | null; is_game?: 0 | 1 }) => {
    store.apps.update(appId, patch, now())
    store.db.persist()
  })
  h(IPC.timeline, (dayKey: string) => queries.timeline(dayKey))
  h(IPC.heatmap, (days: number) => queries.heatmap(days))
  h(IPC.hourly, (range: 'today' | 'week' | 'month' | 'all') => queries.hourly(range))
  h(IPC.sessionLengths, () => queries.sessionLengths())
  h(IPC.recap, (kind: RecapKind) => recap.buildAndSave(kind))
  h(IPC.recapHistory, (kind: RecapKind) =>
    store.recaps.list(kind).map((r) => ({
      period_start: r.period_start,
      generated_at: r.generated_at,
      payload: r.payload
    }))
  )
  h(IPC.insights, () => insights.generate())
  h(IPC.categories, () => store.catalog.categories())
  h(IPC.setSessionCategory, (sessionId: ID, categoryId: ID | null) => {
    store.sessions.setCategory(sessionId, categoryId, now())
    store.db.persist()
  })
  h(IPC.sessionDetail, (sessionId: ID) => queries.sessionDetail(sessionId))
  h(IPC.addNote, (sessionId: ID, body: string) => {
    store.catalog.addNote(sessionId, body, now())
    store.db.persist()
  })
  h(IPC.tags, () => store.catalog.tags())
  h(IPC.createTag, (name: string, color: string) => {
    const tag = store.catalog.createTag(name, color)
    store.db.persist()
    return tag
  })
  h(IPC.attachTag, (sessionId: ID, tagId: ID) => {
    store.catalog.attachTag(sessionId, tagId)
    store.db.persist()
  })
  h(IPC.detachTag, (sessionId: ID, tagId: ID) => {
    store.catalog.detachTag(sessionId, tagId)
    store.db.persist()
  })
  h(IPC.getSettings, () => store.catalog.getSettings())
  h(IPC.setSettings, (patch: Partial<AppSettings>) => {
    const merged = store.catalog.setSettings(patch)
    store.db.persist()
    ctx.onSettingsChanged(merged)
    return merged
  })
  h(IPC.exportData, (format: ExportFormat, range?: { start: number; end: number }) =>
    exporter.export(format, range)
  )
  h(IPC.setTracking, (enabled: boolean) => {
    const merged = store.catalog.setSettings({ trackingEnabled: enabled })
    engine.setEnabled(enabled)
    store.db.persist()
    ctx.onSettingsChanged(merged)
  })
}
