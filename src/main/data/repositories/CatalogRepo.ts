// Categories, device identity, settings and notes — the "reference" data.
import os from 'node:os'
import type { Db } from '../Db'
import type { AppSettings, Category, CategoryKey, Note, Tag } from '@shared/types'

const DEFAULT_CATEGORIES: Array<Omit<Category, 'id'>> = [
  { key: 'gaming', label: 'Gaming', color: '#7c5cff', is_productive: 0 },
  { key: 'work', label: 'Lavoro', color: '#3b82f6', is_productive: 1 },
  { key: 'study', label: 'Studio', color: '#10b981', is_productive: 1 },
  { key: 'browsing', label: 'Browsing', color: '#f59e0b', is_productive: 0 },
  { key: 'social', label: 'Social', color: '#ec4899', is_productive: 0 },
  { key: 'creative', label: 'Creative', color: '#06b6d4', is_productive: 1 },
  { key: 'idle', label: 'Inattivo', color: '#64748b', is_productive: 0 },
  { key: 'other', label: 'Altro', color: '#94a3b8', is_productive: 0 }
]

export const DEFAULT_SETTINGS: AppSettings = {
  idleThresholdSec: 120,
  minSessionSec: 5,
  mergeGapSec: 30,
  theme: 'dark',
  accent: '#8b7bff',
  trackingEnabled: true,
  dailyThresholdMin: 0,
  notificationsEnabled: true,
  launchOnStartup: false,
  autoUpdate: true
}

export class CatalogRepo {
  constructor(private db: Db) {}

  bootstrap(now: number): void {
    this.db.transaction(() => {
      for (const c of DEFAULT_CATEGORIES) {
        this.db.run(
          `INSERT OR IGNORE INTO category(key,label,color,is_productive) VALUES(?,?,?,?)`,
          [c.key, c.label, c.color, c.is_productive]
        )
      }
      const dev = this.db.get(`SELECT id FROM device WHERE is_current = 1 AND deleted_at IS NULL`)
      if (!dev) {
        this.db.run(
          `INSERT INTO device(name,os,hostname,is_current,created_at,updated_at)
           VALUES(?,?,?,1,?,?)`,
          [os.hostname() || 'Questo PC', `${os.type()} ${os.release()}`, os.hostname() || 'local', now, now]
        )
      }
    })
  }

  currentDeviceId(): number {
    const r = this.db.get<{ id: number }>(
      `SELECT id FROM device WHERE is_current = 1 AND deleted_at IS NULL ORDER BY id LIMIT 1`
    )
    return r?.id ?? 1
  }

  categories(): Category[] {
    return this.db.all<Category>(`SELECT * FROM category ORDER BY id`)
  }

  categoryIdByKey(key: CategoryKey): number | null {
    const r = this.db.get<{ id: number }>(`SELECT id FROM category WHERE key = ?`, [key])
    return r?.id ?? null
  }

  // -- settings -------------------------------------------------------------

  getSettings(): AppSettings {
    const rows = this.db.all<{ key: string; value: string }>(`SELECT key, value FROM setting`)
    const merged: AppSettings = { ...DEFAULT_SETTINGS }
    for (const r of rows) {
      try {
        ;(merged as unknown as Record<string, unknown>)[r.key] = JSON.parse(r.value)
      } catch {
        /* ignore malformed */
      }
    }
    return merged
  }

  setSettings(patch: Partial<AppSettings>): AppSettings {
    this.db.transaction(() => {
      for (const [k, v] of Object.entries(patch)) {
        this.db.run(
          `INSERT INTO setting(key,value) VALUES(?,?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          [k, JSON.stringify(v)]
        )
      }
    })
    return this.getSettings()
  }

  // -- notes ----------------------------------------------------------------

  addNote(sessionId: number, body: string, now: number): void {
    this.db.run(`INSERT INTO note(session_id,body,created_at) VALUES(?,?,?)`, [sessionId, body, now])
  }

  notesForSession(sessionId: number): Note[] {
    return this.db.all<Note>(
      `SELECT * FROM note WHERE session_id = ? ORDER BY created_at DESC`,
      [sessionId]
    )
  }

  // -- tags -----------------------------------------------------------------

  tags(): Tag[] {
    return this.db.all<Tag>(`SELECT * FROM tag ORDER BY name`)
  }

  createTag(name: string, color: string): Tag {
    this.db.run(`INSERT OR IGNORE INTO tag(name,color) VALUES(?,?)`, [name, color])
    return this.db.get<Tag>(`SELECT * FROM tag WHERE name = ?`, [name])!
  }

  attachTag(sessionId: number, tagId: number): void {
    this.db.run(`INSERT OR IGNORE INTO session_tag(session_id,tag_id) VALUES(?,?)`, [
      sessionId,
      tagId
    ])
  }

  detachTag(sessionId: number, tagId: number): void {
    this.db.run(`DELETE FROM session_tag WHERE session_id = ? AND tag_id = ?`, [sessionId, tagId])
  }

  tagsForSession(sessionId: number): Tag[] {
    return this.db.all<Tag>(
      `SELECT t.* FROM tag t JOIN session_tag st ON st.tag_id = t.id
       WHERE st.session_id = ? ORDER BY t.name`,
      [sessionId]
    )
  }
}
