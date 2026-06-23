import type { Db } from '../Db'
import type { Application, ID } from '@shared/types'
import { classifyApp } from '../../tracking/classify'

export interface AppIdentity {
  exeName: string
  exePath: string | null
  displayName: string
}

export class ApplicationsRepo {
  constructor(private db: Db) {}

  /** Find-or-create the application row for an observed process. */
  upsert(identity: AppIdentity, now: number): Application {
    const existing = this.db.get<Application>(
      `SELECT * FROM application WHERE exe_name = ? AND deleted_at IS NULL`,
      [identity.exeName]
    )
    if (existing) {
      this.db.run(`UPDATE application SET last_seen = ?, updated_at = ? WHERE id = ?`, [
        now,
        now,
        existing.id
      ])
      return { ...existing, last_seen: now }
    }
    const guess = classifyApp(identity.exeName, identity.displayName)
    const cat = this.db.get<{ id: number }>(`SELECT id FROM category WHERE key = ?`, [
      guess.categoryKey
    ])
    this.db.run(
      `INSERT INTO application
        (exe_name, exe_path, display_name, category_id, is_game, first_seen, last_seen, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        identity.exeName,
        identity.exePath,
        identity.displayName,
        cat?.id ?? null,
        guess.isGame ? 1 : 0,
        now,
        now,
        now,
        now
      ]
    )
    const id = this.db.lastInsert()
    return this.byId(id)!
  }

  byId(id: ID): Application | undefined {
    return this.db.get<Application>(`SELECT * FROM application WHERE id = ?`, [id])
  }

  /** Apps still missing an extracted icon (have a resolvable exe path). */
  needingIcon(limit = 8): Application[] {
    return this.db.all<Application>(
      `SELECT * FROM application
       WHERE icon IS NULL AND exe_path IS NOT NULL AND deleted_at IS NULL
       ORDER BY last_seen DESC LIMIT ?`,
      [limit]
    )
  }

  setIcon(id: ID, dataUrl: string, now: number): void {
    this.db.run(`UPDATE application SET icon = ?, updated_at = ? WHERE id = ?`, [dataUrl, now, id])
  }

  update(
    id: ID,
    patch: { display_name?: string; category_id?: ID | null; is_game?: 0 | 1 },
    now: number
  ): void {
    const sets: string[] = []
    const params: unknown[] = []
    if (patch.display_name !== undefined) {
      sets.push('display_name = ?')
      params.push(patch.display_name)
    }
    if (patch.category_id !== undefined) {
      sets.push('category_id = ?')
      params.push(patch.category_id)
    }
    if (patch.is_game !== undefined) {
      sets.push('is_game = ?')
      params.push(patch.is_game)
    }
    if (!sets.length) return
    sets.push('updated_at = ?')
    params.push(now, id)
    this.db.run(`UPDATE application SET ${sets.join(', ')} WHERE id = ?`, params)
  }
}
