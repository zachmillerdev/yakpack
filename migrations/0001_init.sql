-- First version of the site's database: people, sign-in sessions, finished games, Ballpark details and
-- Think Twice progress. Never edit a migration that has been applied; add a new numbered file instead.
-- Times are whole milliseconds since 1970. STRICT makes SQLite reject values of the wrong type.

-- ── Shared: people and sign-in ─────────────────────────────────────────

-- One row per person, signed in or not. A guest is a user with no login yet.
CREATE TABLE users (
  id            TEXT PRIMARY KEY,           -- random, e.g. "u_7f3k…"
  display_name  TEXT,                       -- last name they played under
  email         TEXT UNIQUE,                -- NULL until accounts exist
  merged_into   TEXT REFERENCES users(id),  -- set when a guest is merged into an account
  created_at    INTEGER NOT NULL,
  last_seen_at  INTEGER NOT NULL
) STRICT;

-- One row per browser. The cookie holds a secret token; only its SHA-256 hash is stored.
CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_by_user ON sessions(user_id);

-- ── Shared: games of any kind ──────────────────────────────────────────

-- One row per finished game.
CREATE TABLE games (
  id           TEXT PRIMARY KEY,            -- random; also the shareable results link
  game_type    TEXT NOT NULL,               -- 'ballpark', later others
  settings     TEXT NOT NULL DEFAULT '{}',  -- JSON, game-specific: {"rounds":10,"timer":30}
  started_at   INTEGER NOT NULL,
  finished_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX games_by_type_time ON games(game_type, finished_at);

-- Who played and how they finished.
CREATE TABLE game_players (
  game_id       TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  user_id       TEXT NOT NULL REFERENCES users(id),
  display_name  TEXT NOT NULL,              -- the name they used in this game
  score         INTEGER,                    -- NULL for games without points
  place         INTEGER,                    -- 1 = winner; ties share; NULL if not ranked
  PRIMARY KEY (game_id, user_id)
) STRICT;
CREATE INDEX game_players_by_user ON game_players(user_id, game_id);

-- ── Ballpark ───────────────────────────────────────────────────────────

-- The questions in a game, in order, as they were asked.
CREATE TABLE ballpark_questions (
  game_id      TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,            -- 0, 1, 2…
  question_id  TEXT NOT NULL,               -- "penny-doubling" or "invest:10000_7_40"
  prompt       TEXT NOT NULL,
  unit         TEXT NOT NULL,
  answer       REAL NOT NULL,
  PRIMARY KEY (game_id, position)
) STRICT;

-- Every guess.
CREATE TABLE ballpark_guesses (
  game_id   TEXT NOT NULL,
  position  INTEGER NOT NULL,
  user_id   TEXT NOT NULL,
  guess     REAL,                           -- NULL = didn't answer in time
  pick      TEXT,                           -- for list questions, e.g. "SWE"
  points    INTEGER NOT NULL,
  PRIMARY KEY (game_id, position, user_id),
  FOREIGN KEY (game_id, position) REFERENCES ballpark_questions(game_id, position) ON DELETE CASCADE,
  FOREIGN KEY (game_id, user_id) REFERENCES game_players(game_id, user_id) ON DELETE CASCADE
) STRICT;

-- ── Think Twice ────────────────────────────────────────────────────────

-- Puzzle progress, replacing the browser's localStorage.
CREATE TABLE think_twice_progress (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_id   TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('right', 'partly', 'missed', 'revealed')),
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, puzzle_id)
) STRICT;
