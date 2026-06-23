// sql.js (SQLite compiled to WASM) implementation of the Db interface.
// No native compilation required. Persistence is a debounced full-file dump
// of the in-memory DB — fine for a single-user local tracker (data is small).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import type { Db } from './Db'
import schemaSql from './schema.sql?raw'

const require = createRequire(import.meta.url)

function resolveWasm(): ArrayBuffer {
  const entry = require.resolve('sql.js') // .../sql.js/dist/sql-wasm.js
  const wasmPath = path.join(path.dirname(entry), 'sql-wasm.wasm')
  return new Uint8Array(fs.readFileSync(wasmPath)).buffer
}

class SqlJsDb implements Db {
  private dirty = false
  private saveTimer: NodeJS.Timeout | null = null
  private closed = false

  constructor(
    private readonly db: Database,
    private readonly filePath: string
  ) {}

  exec(sql: string): void {
    this.db.exec(sql)
    this.markDirty()
  }

  run(sql: string, params: unknown[] = []): void {
    this.db.run(sql, params as never)
    this.markDirty()
  }

  lastInsert(): number {
    const r = this.db.exec('SELECT last_insert_rowid() AS id')
    return Number(r[0]?.values?.[0]?.[0] ?? 0)
  }

  get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | undefined {
    const stmt = this.db.prepare(sql)
    try {
      stmt.bind(params as never)
      if (stmt.step()) return stmt.getAsObject() as T
      return undefined
    } finally {
      stmt.free()
    }
  }

  all<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
    const stmt = this.db.prepare(sql)
    const out: T[] = []
    try {
      stmt.bind(params as never)
      while (stmt.step()) out.push(stmt.getAsObject() as T)
      return out
    } finally {
      stmt.free()
    }
  }

  transaction<T>(fn: () => T): T {
    this.db.run('BEGIN')
    try {
      const r = fn()
      this.db.run('COMMIT')
      this.markDirty()
      return r
    } catch (e) {
      this.db.run('ROLLBACK')
      throw e
    }
  }

  private markDirty(): void {
    this.dirty = true
    if (this.saveTimer || this.closed) return
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      this.persist()
    }, 2000)
  }

  persist(): void {
    if (!this.dirty || this.closed) return
    const data = Buffer.from(this.db.export())
    const tmp = `${this.filePath}.tmp`
    fs.writeFileSync(tmp, data)
    fs.renameSync(tmp, this.filePath) // atomic swap
    this.dirty = false
  }

  close(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.persist()
    this.closed = true
    this.db.close()
  }
}

let SQL: SqlJsStatic | null = null

export async function createDb(filePath: string): Promise<Db> {
  if (!SQL) SQL = await initSqlJs({ wasmBinary: resolveWasm() })
  let database: Database
  if (fs.existsSync(filePath)) {
    database = new SQL.Database(new Uint8Array(fs.readFileSync(filePath)))
  } else {
    database = new SQL.Database()
  }
  database.run(schemaSql)
  migrate(database)
  const db = new SqlJsDb(database, filePath)
  db.persist()
  return db
}

/** Lightweight additive migrations for DBs created by older versions. */
function migrate(database: Database): void {
  const cols = database.exec(`PRAGMA table_info(session)`)[0]
  const names = new Set((cols?.values ?? []).map((r) => String(r[1])))
  if (!names.has('kind')) {
    database.run(`ALTER TABLE session ADD COLUMN kind TEXT NOT NULL DEFAULT 'fg'`)
  }
}
