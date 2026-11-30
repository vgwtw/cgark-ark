-- 只存暱稱、技能、結局標題，不存姓名、Email 或 IP
CREATE TABLE IF NOT EXISTS entries (
  id    TEXT PRIMARY KEY,
  nick  TEXT NOT NULL,
  skill TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS entries_at ON entries (at);
