// ---------------------------------------------------------------------------
// Storage abstraction. Repositories depend ONLY on this interface, so the
// engine (sql.js/WASM today) can be swapped for native SQLite or a remote
// sync backend later without touching domain code.
// All queries use positional `?` params to stay unambiguous across engines.
// ---------------------------------------------------------------------------

export interface Db {
  exec(sql: string): void
  run(sql: string, params?: unknown[]): void
  /** rowid of the last INSERT on this connection. */
  lastInsert(): number
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): T | undefined
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[]
  /** Run fn inside a transaction; rolls back on throw. */
  transaction<T>(fn: () => T): T
  /** Persist current state to disk (debounced internally + forced on quit). */
  persist(): void
  close(): void
}
