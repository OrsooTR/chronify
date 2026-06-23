-- PlayTrace schema. Epoch millis for timestamps, seconds for durations.
PRAGMA journal_mode = MEMORY;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS category (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  key           TEXT UNIQUE NOT NULL,
  label         TEXT NOT NULL,
  color         TEXT NOT NULL,
  is_productive INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS device (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  os         TEXT NOT NULL,
  hostname   TEXT NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS application (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  exe_name     TEXT NOT NULL,
  exe_path     TEXT,
  display_name TEXT NOT NULL,
  category_id  INTEGER REFERENCES category(id),
  is_game      INTEGER NOT NULL DEFAULT 0,
  icon         TEXT,
  first_seen   INTEGER NOT NULL,
  last_seen    INTEGER NOT NULL,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  deleted_at   INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_exe ON application(exe_name);

-- kind: 'fg'   = foreground/presence stream (one at a time → wall-clock "PC time")
--       'open' = per-app open-time stream (concurrent, one per open app)
CREATE TABLE IF NOT EXISTS session (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES application(id),
  device_id      INTEGER NOT NULL REFERENCES device(id),
  kind           TEXT NOT NULL DEFAULT 'fg',
  started_at     INTEGER NOT NULL,
  ended_at       INTEGER,
  duration_sec   INTEGER NOT NULL DEFAULT 0,
  active_sec     INTEGER NOT NULL DEFAULT 0,
  idle_sec       INTEGER NOT NULL DEFAULT 0,
  category_id    INTEGER REFERENCES category(id),
  title_sample   TEXT,
  switches       INTEGER NOT NULL DEFAULT 0,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL,
  deleted_at     INTEGER
);
CREATE INDEX IF NOT EXISTS idx_session_started ON session(kind, started_at);
CREATE INDEX IF NOT EXISTS idx_session_app_started ON session(kind, application_id, started_at);

CREATE TABLE IF NOT EXISTS activity_event (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id   INTEGER NOT NULL REFERENCES session(id),
  type         TEXT NOT NULL,
  window_title TEXT,
  ts           INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_session ON activity_event(session_id);

CREATE TABLE IF NOT EXISTS idle_period (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id   INTEGER NOT NULL REFERENCES session(id),
  started_at   INTEGER NOT NULL,
  ended_at     INTEGER,
  duration_sec INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tag (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT UNIQUE NOT NULL,
  color TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session_tag (
  session_id INTEGER NOT NULL REFERENCES session(id),
  tag_id     INTEGER NOT NULL REFERENCES tag(id),
  PRIMARY KEY (session_id, tag_id)
);

CREATE TABLE IF NOT EXISTS note (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES session(id),
  body       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS recap (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind         TEXT NOT NULL,
  period_start INTEGER NOT NULL,
  period_end   INTEGER NOT NULL,
  payload      TEXT NOT NULL,
  generated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recap_kind ON recap(kind, period_start);

CREATE TABLE IF NOT EXISTS export_job (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  format      TEXT NOT NULL,
  range_start INTEGER,
  range_end   INTEGER,
  status      TEXT NOT NULL,
  file_path   TEXT,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS setting (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
