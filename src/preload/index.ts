import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type PlayTraceApi } from '@shared/ipc-contract'

const api: PlayTraceApi = {
  getDashboard: () => ipcRenderer.invoke(IPC.dashboard),
  getApps: (sort) => ipcRenderer.invoke(IPC.apps, sort),
  getAppDetail: (appId) => ipcRenderer.invoke(IPC.appDetail, appId),
  updateApp: (appId, patch) => ipcRenderer.invoke(IPC.appUpdate, appId, patch),
  getTimeline: (dayKey) => ipcRenderer.invoke(IPC.timeline, dayKey),
  getHeatmap: (days) => ipcRenderer.invoke(IPC.heatmap, days),
  getHourly: (range) => ipcRenderer.invoke(IPC.hourly, range),
  getSessionLengths: () => ipcRenderer.invoke(IPC.sessionLengths),
  getRecap: (kind, periodStart) => ipcRenderer.invoke(IPC.recap, kind, periodStart),
  getRecapHistory: (kind) => ipcRenderer.invoke(IPC.recapHistory, kind),
  getInsights: () => ipcRenderer.invoke(IPC.insights),
  getCategories: () => ipcRenderer.invoke(IPC.categories),
  setSessionCategory: (sessionId, categoryId) =>
    ipcRenderer.invoke(IPC.setSessionCategory, sessionId, categoryId),
  getSessionDetail: (sessionId) => ipcRenderer.invoke(IPC.sessionDetail, sessionId),
  addNote: (sessionId, body) => ipcRenderer.invoke(IPC.addNote, sessionId, body),
  getTags: () => ipcRenderer.invoke(IPC.tags),
  createTag: (name, color) => ipcRenderer.invoke(IPC.createTag, name, color),
  attachTag: (sessionId, tagId) => ipcRenderer.invoke(IPC.attachTag, sessionId, tagId),
  detachTag: (sessionId, tagId) => ipcRenderer.invoke(IPC.detachTag, sessionId, tagId),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  setSettings: (patch) => ipcRenderer.invoke(IPC.setSettings, patch),
  exportData: (format, range) => ipcRenderer.invoke(IPC.exportData, format, range),
  setTracking: (enabled) => ipcRenderer.invoke(IPC.setTracking, enabled),
  onTick: (cb) => {
    const listener = (_e: unknown, data: Parameters<typeof cb>[0]): void => cb(data)
    ipcRenderer.on(IPC.tick, listener)
    return () => ipcRenderer.removeListener(IPC.tick, listener)
  }
}

contextBridge.exposeInMainWorld('playtrace', api)
