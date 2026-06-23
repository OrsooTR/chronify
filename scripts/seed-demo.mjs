// Seeds the Chronify DB with ~70 days of realistic demo data for screenshots.
// Tracking is paused so the demo data isn't altered while the app is open.
import initSqlJs from 'sql.js'
import fs from 'node:fs'
import path from 'node:path'

const dbPath = path.join(process.env.APPDATA, 'Chronify', 'chronify.db')
const SQL = await initSqlJs()
const db = fs.existsSync(dbPath)
  ? new SQL.Database(new Uint8Array(fs.readFileSync(dbPath)))
  : new SQL.Database()

// Schema must already exist (app created it). Clear dynamic data.
for (const t of ['activity_event', 'idle_period', 'session_tag', 'note', 'session', 'application', 'tag', 'recap']) {
  try { db.run(`DELETE FROM ${t}`) } catch {}
}

const catId = (key) => {
  const r = db.exec(`SELECT id FROM category WHERE key='${key}'`)
  return r[0]?.values?.[0]?.[0] ?? null
}

const APPS = [
  { name: 'Valorant', exe: 'valorant.exe', cat: 'gaming', game: 1, w: 3 },
  { name: 'League of Legends', exe: 'leagueoflegends.exe', cat: 'gaming', game: 1, w: 2.5 },
  { name: 'Steam', exe: 'steam.exe', cat: 'gaming', game: 1, w: 1.2 },
  { name: 'Visual Studio Code', exe: 'code.exe', cat: 'work', game: 0, w: 3 },
  { name: 'Discord', exe: 'discord.exe', cat: 'social', game: 0, w: 3.5 },
  { name: 'Brave', exe: 'brave.exe', cat: 'browsing', game: 0, w: 3 },
  { name: 'Spotify', exe: 'spotify.exe', cat: 'creative', game: 0, w: 1.5 },
  { name: 'Photoshop', exe: 'photoshop.exe', cat: 'creative', game: 0, w: 1 },
  { name: 'Notion', exe: 'notion.exe', cat: 'work', game: 0, w: 1.2 },
  { name: 'Chrome', exe: 'chrome.exe', cat: 'browsing', game: 0, w: 1.5 }
]

const now = Date.now()
const appIds = {}
for (const a of APPS) {
  db.run(
    `INSERT INTO application(exe_name,exe_path,display_name,category_id,is_game,first_seen,last_seen,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,?,?)`,
    [a.exe, null, a.name, catId(a.cat), a.game, now - 70 * 86400000, now, now, now]
  )
  appIds[a.exe] = db.exec('SELECT last_insert_rowid()')[0].values[0][0]
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const weighted = () => {
  const total = APPS.reduce((s, a) => s + a.w, 0)
  let r = Math.random() * total
  for (const a of APPS) {
    r -= a.w
    if (r <= 0) return a
  }
  return APPS[0]
}

let sid = 0
const insSession = (appId, kind, startedAt, durSec, activeSec, catKey) => {
  db.run(
    `INSERT INTO session(application_id,device_id,kind,started_at,ended_at,duration_sec,active_sec,idle_sec,category_id,title_sample,switches,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [appId, 1, kind, startedAt, startedAt + durSec * 1000, durSec, activeSec, durSec - activeSec,
     catId(catKey), null, Math.floor(Math.random() * 8), startedAt, startedAt + durSec * 1000]
  )
  sid++
}

for (let d = 70; d >= 0; d--) {
  const day = new Date(now - d * 86400000)
  day.setHours(0, 0, 0, 0)
  const dow = day.getDay()
  const weekend = dow === 0 || dow === 6
  if (Math.random() < (weekend ? 0.05 : 0.18)) continue // some idle days

  const base = (weekend ? 3.2 : 2.0) + Math.random() * (weekend ? 3.5 : 2.6)
  let dayActiveSec = Math.round(base * 3600)

  // Apps active today (2–4)
  const activeApps = []
  const n = 2 + Math.floor(Math.random() * 3)
  while (activeApps.length < n) {
    const a = weighted()
    if (!activeApps.includes(a)) activeApps.push(a)
  }

  // Foreground chunks across the evening, summing ~ dayActiveSec
  let t = day.getTime() + (weekend ? 11 : 17) * 3600000 + Math.floor(Math.random() * 3600000)
  let remaining = dayActiveSec
  const perAppOpen = {}
  while (remaining > 300) {
    const a = pick(activeApps)
    const chunk = Math.min(remaining, 600 + Math.floor(Math.random() * 4200))
    const active = Math.round(chunk * (0.8 + Math.random() * 0.2))
    insSession(appIds[a.exe], 'fg', t, chunk, active, a.cat)
    perAppOpen[a.exe] = (perAppOpen[a.exe] ?? 0) + active
    t += chunk * 1000 + Math.floor(Math.random() * 300000)
    remaining -= chunk
  }
  // One open session per active app (concurrent open-time ≈ its fg share, padded)
  const openStart = day.getTime() + (weekend ? 11 : 17) * 3600000
  for (const a of activeApps) {
    const openSec = Math.round((perAppOpen[a.exe] ?? dayActiveSec * 0.5) * (1 + Math.random() * 0.6))
    insSession(appIds[a.exe], 'open', openStart, openSec, openSec, a.cat)
  }
}

// Settings: pause tracking, dark theme, accent.
const setS = (k, v) =>
  db.run(`INSERT INTO setting(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, [k, JSON.stringify(v)])
setS('trackingEnabled', false)
setS('theme', 'dark')
setS('accent', '#8b7bff')

fs.writeFileSync(dbPath, Buffer.from(db.export()))
const total = db.exec("SELECT COUNT(*) FROM session")[0].values[0][0]
console.log(`Seeded ${total} sessions across ${APPS.length} apps → ${dbPath}`)
db.close()
