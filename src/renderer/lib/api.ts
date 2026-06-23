// Thin accessor for the preload-exposed API. Centralizes the global so screens
// never touch `window` directly (easier to mock/refactor).
import type { PlayTraceApi } from '@shared/ipc-contract'

export const api: PlayTraceApi = window.playtrace
