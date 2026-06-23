// Data export to CSV / JSON via a native save dialog.
import fs from 'node:fs'
import { dialog, BrowserWindow } from 'electron'
import type { Store } from '../data'
import type { ExportFormat } from '@shared/types'
import type { ExportResult } from '@shared/ipc-contract'

interface ExportRow {
  session_id: number
  app: string
  exe: string
  category: string | null
  is_game: number
  started_at: string
  ended_at: string | null
  duration_sec: number
  active_sec: number
  idle_sec: number
  title: string | null
}

export class Exporter {
  constructor(private store: Store) {}

  private rows(range?: { start: number; end: number }): ExportRow[] {
    const where = range
      ? `WHERE s.started_at >= ? AND s.started_at < ? AND s.deleted_at IS NULL`
      : `WHERE s.deleted_at IS NULL`
    const params = range ? [range.start, range.end] : []
    const raw = this.store.db.all<{
      id: number
      display_name: string
      exe_name: string
      cat: string | null
      is_game: number
      started_at: number
      ended_at: number | null
      duration_sec: number
      active_sec: number
      idle_sec: number
      title_sample: string | null
    }>(
      `SELECT s.id, a.display_name, a.exe_name, c.label AS cat, a.is_game,
              s.started_at, s.ended_at, s.duration_sec, s.active_sec, s.idle_sec, s.title_sample
       FROM session s
       JOIN application a ON a.id = s.application_id
       LEFT JOIN category c ON c.id = s.category_id
       ${where}
       ORDER BY s.started_at ASC`,
      params
    )
    return raw.map((r) => ({
      session_id: r.id,
      app: r.display_name,
      exe: r.exe_name,
      category: r.cat,
      is_game: r.is_game,
      started_at: new Date(r.started_at).toISOString(),
      ended_at: r.ended_at ? new Date(r.ended_at).toISOString() : null,
      duration_sec: r.duration_sec,
      active_sec: r.active_sec,
      idle_sec: r.idle_sec,
      title: r.title_sample
    }))
  }

  private toCsv(rows: ExportRow[]): string {
    const headers = Object.keys(rows[0] ?? {
      session_id: 0,
      app: '',
      exe: '',
      category: '',
      is_game: 0,
      started_at: '',
      ended_at: '',
      duration_sec: 0,
      active_sec: 0,
      idle_sec: 0,
      title: ''
    })
    const escape = (v: unknown): string => {
      if (v == null) return ''
      const s = String(v)
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }
    const lines = [headers.join(',')]
    for (const r of rows)
      lines.push(headers.map((h) => escape((r as unknown as Record<string, unknown>)[h])).join(','))
    return lines.join('\n')
  }

  async export(
    format: ExportFormat,
    range?: { start: number; end: number }
  ): Promise<ExportResult> {
    try {
      const stamp = new Date().toISOString().slice(0, 10)
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      const { canceled, filePath } = await dialog.showSaveDialog(win!, {
        title: 'Esporta dati Chronify',
        defaultPath: `chronify-export-${stamp}.${format}`,
        filters: [
          format === 'csv'
            ? { name: 'CSV', extensions: ['csv'] }
            : { name: 'JSON', extensions: ['json'] }
        ]
      })
      if (canceled || !filePath) return { ok: false, canceled: true }

      const rows = this.rows(range)
      if (format === 'csv') {
        fs.writeFileSync(filePath, this.toCsv(rows), 'utf8')
      } else {
        const apps = this.store.db.all(`SELECT * FROM application WHERE deleted_at IS NULL`)
        const payload = { exported_at: new Date().toISOString(), applications: apps, sessions: rows }
        fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8')
      }

      this.store.db.run(
        `INSERT INTO export_job(format,range_start,range_end,status,file_path,created_at) VALUES(?,?,?,?,?,?)`,
        [format, range?.start ?? null, range?.end ?? null, 'done', filePath, Date.now()]
      )
      return { ok: true, filePath }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
  }
}
