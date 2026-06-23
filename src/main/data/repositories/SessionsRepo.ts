import type { Db } from '../Db'
import type { ActivityEventType, ID, Session } from '@shared/types'

export type SessionKind = 'fg' | 'open'

export class SessionsRepo {
  constructor(private db: Db) {}

  open(args: {
    applicationId: ID
    deviceId: ID
    categoryId: ID | null
    startedAt: number
    title: string | null
    kind: SessionKind
  }): Session {
    const now = args.startedAt
    this.db.run(
      `INSERT INTO session
        (application_id, device_id, kind, started_at, ended_at, duration_sec, active_sec, idle_sec,
         category_id, title_sample, switches, created_at, updated_at)
       VALUES (?,?,?,?,NULL,0,0,0,?,?,0,?,?)`,
      [
        args.applicationId,
        args.deviceId,
        args.kind,
        args.startedAt,
        args.categoryId,
        args.title,
        now,
        now
      ]
    )
    return this.byId(this.db.lastInsert())!
  }

  byId(id: ID): Session | undefined {
    return this.db.get<Session>(`SELECT * FROM session WHERE id = ?`, [id])
  }

  /** Every un-ended session (any kind) — used to recover after a crash/quit. */
  allOpen(): Session[] {
    return this.db.all<Session>(
      `SELECT * FROM session WHERE ended_at IS NULL AND deleted_at IS NULL`
    )
  }

  /** Most recent ended session for an app+kind, for merge-gap decisions. */
  lastEndedForApp(applicationId: ID, kind: SessionKind): Session | undefined {
    return this.db.get<Session>(
      `SELECT * FROM session WHERE application_id = ? AND kind = ? AND ended_at IS NOT NULL
         AND deleted_at IS NULL
       ORDER BY ended_at DESC LIMIT 1`,
      [applicationId, kind]
    )
  }

  /** Re-open a just-closed session (merge consecutive sessions of same app). */
  reopen(id: ID, now: number): void {
    this.db.run(`UPDATE session SET ended_at = NULL, updated_at = ? WHERE id = ?`, [now, id])
  }

  patch(
    id: ID,
    fields: Partial<
      Pick<
        Session,
        | 'ended_at'
        | 'duration_sec'
        | 'active_sec'
        | 'idle_sec'
        | 'switches'
        | 'title_sample'
        | 'category_id'
      >
    >,
    now: number
  ): void {
    const sets: string[] = []
    const params: unknown[] = []
    for (const [k, v] of Object.entries(fields)) {
      sets.push(`${k} = ?`)
      params.push(v)
    }
    if (!sets.length) return
    sets.push('updated_at = ?')
    params.push(now, id)
    this.db.run(`UPDATE session SET ${sets.join(', ')} WHERE id = ?`, params)
  }

  /** Discard a session entirely (too short / noise). */
  hardDelete(id: ID): void {
    this.db.transaction(() => {
      this.db.run(`DELETE FROM activity_event WHERE session_id = ?`, [id])
      this.db.run(`DELETE FROM idle_period WHERE session_id = ?`, [id])
      this.db.run(`DELETE FROM session WHERE id = ?`, [id])
    })
  }

  setCategory(id: ID, categoryId: ID | null, now: number): void {
    this.db.run(`UPDATE session SET category_id = ?, updated_at = ? WHERE id = ?`, [
      categoryId,
      now,
      id
    ])
  }

  addEvent(sessionId: ID, type: ActivityEventType, title: string | null, ts: number): void {
    this.db.run(`INSERT INTO activity_event(session_id,type,window_title,ts) VALUES(?,?,?,?)`, [
      sessionId,
      type,
      title,
      ts
    ])
  }
}
