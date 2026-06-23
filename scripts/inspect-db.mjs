import initSqlJs from 'sql.js'
import fs from 'node:fs'
import path from 'node:path'

const dbPath = path.join(process.env.APPDATA, 'Chronify', 'chronify.db')
const SQL = await initSqlJs()
const db = new SQL.Database(new Uint8Array(fs.readFileSync(dbPath)))
const rows = (sql) => db.exec(sql)[0]?.values ?? []

console.log('apps:', rows('SELECT id, exe_name, is_game, (icon IS NOT NULL) AS has_icon FROM application'))
console.log('fg sessions:', rows("SELECT application_id, started_at, active_sec, idle_sec FROM session WHERE kind='fg'"))
console.log('open sessions:', rows("SELECT application_id, ended_at IS NULL AS live, active_sec FROM session WHERE kind='open'"))
console.log('fg total active:', rows("SELECT COALESCE(SUM(active_sec),0) FROM session WHERE kind='fg'"))
console.log('open total active:', rows("SELECT COALESCE(SUM(active_sec),0) FROM session WHERE kind='open'"))
db.close()
