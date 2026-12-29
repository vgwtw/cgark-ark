-- 登船隊伍（大螢幕會公開顯示）：只存暱稱、技能、結局標題，不存姓名、Email、學校、科系、Discord 帳號或 IP
CREATE TABLE IF NOT EXISTS entries (
  id    TEXT PRIMARY KEY,
  nick  TEXT NOT NULL,
  skill TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS entries_at ON entries (at);

-- 聯絡名單（個資）：玩家勾選同意後才會送來；consent 是當時畫面上的同意文字
CREATE TABLE IF NOT EXISTS contacts (
  id      TEXT PRIMARY KEY,
  name    TEXT NOT NULL,
  email   TEXT NOT NULL,
  school  TEXT NOT NULL DEFAULT '',
  dept    TEXT NOT NULL DEFAULT '',
  discord TEXT NOT NULL DEFAULT '',
  nick    TEXT NOT NULL DEFAULT '',
  skill   TEXT NOT NULL DEFAULT '',
  title   TEXT NOT NULL DEFAULT '',
  consent TEXT NOT NULL,
  at      INTEGER NOT NULL
);
