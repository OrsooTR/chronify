import { create } from 'zustand'
import type { AppSettings, Category } from '@shared/types'
import { api } from '../lib/api'

export type Route =
  | { name: 'dashboard' }
  | { name: 'timeline' }
  | { name: 'apps' }
  | { name: 'app'; appId: number }
  | { name: 'heatmap' }
  | { name: 'recap' }
  | { name: 'settings' }
  | { name: 'export' }

interface StoreState {
  route: Route
  settings: AppSettings | null
  categories: Category[]
  ready: boolean
  navigate: (route: Route) => void
  init: () => Promise<void>
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  applyTheme: (theme: AppSettings['theme']) => void
  applyAccent: (hex: string) => void
}

/** Mix a hex color with transparency for the soft accent variable. */
function softAccent(hex: string): string {
  return `${hex}24`
}

export const useStore = create<StoreState>((set, get) => ({
  route: { name: 'dashboard' },
  settings: null,
  categories: [],
  ready: false,

  navigate: (route) => set({ route }),

  init: async () => {
    const [settings, categories] = await Promise.all([api.getSettings(), api.getCategories()])
    get().applyTheme(settings.theme)
    get().applyAccent(settings.accent)
    // Optional deep-link to a screen via URL hash (used for screenshots/demos).
    const hash = window.location.hash.replace('#', '')
    const known = ['dashboard', 'timeline', 'apps', 'heatmap', 'recap', 'export', 'settings']
    const initial = known.includes(hash) ? ({ name: hash } as Route) : get().route
    set({ settings, categories, ready: true, route: initial })
  },

  updateSettings: async (patch) => {
    const settings = await api.setSettings(patch)
    if (patch.theme) get().applyTheme(settings.theme)
    if (patch.accent) get().applyAccent(settings.accent)
    set({ settings })
  },

  applyTheme: (theme) => {
    const root = document.documentElement
    const dark =
      theme === 'dark' ||
      (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    root.classList.toggle('dark', dark)
  },

  applyAccent: (hex) => {
    const root = document.documentElement
    root.style.setProperty('--pt-accent', hex)
    root.style.setProperty('--pt-accent-soft', softAccent(hex))
  }
}))
