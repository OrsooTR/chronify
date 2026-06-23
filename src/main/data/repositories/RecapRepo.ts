// Persisted recaps: each (kind, period_start) is upserted so history survives
// restarts and can be browsed. Payload is the full RecapPayload JSON.
import type { Db } from '../Db'
import type { RecapKind, RecapPayload } from '@shared/types'

export interface SavedRecap {
  id: number
  kind: RecapKind
  period_start: number
  period_end: number
  generated_at: number
  payload: RecapPayload
}

export class RecapRepo {
  constructor(private db: Db) {}

  save(payload: RecapPayload, now: number): void {
    const existing = this.db.get<{ id: number }>(
      `SELECT id FROM recap WHERE kind = ? AND period_start = ?`,
      [payload.kind, payload.period_start]
    )
    const json = JSON.stringify(payload)
    if (existing) {
      this.db.run(`UPDATE recap SET payload = ?, generated_at = ?, period_end = ? WHERE id = ?`, [
        json,
        now,
        payload.period_end,
        existing.id
      ])
    } else {
      this.db.run(
        `INSERT INTO recap(kind, period_start, period_end, payload, generated_at) VALUES(?,?,?,?,?)`,
        [payload.kind, payload.period_start, payload.period_end, json, now]
      )
    }
  }

  list(kind: RecapKind, limit = 12): SavedRecap[] {
    const rows = this.db.all<{
      id: number
      kind: RecapKind
      period_start: number
      period_end: number
      generated_at: number
      payload: string
    }>(
      `SELECT * FROM recap WHERE kind = ? ORDER BY period_start DESC LIMIT ?`,
      [kind, limit]
    )
    return rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) as RecapPayload }))
  }
}
