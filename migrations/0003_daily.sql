-- Daily modes: the same puzzle for everyone each day, one try each, with percentiles against everyone who played
-- it. Shared by every game with a daily; `game` says whose ('slice' for Slice's "Today's pie"). Days are dates in
-- US Central time, like '2026-11-15'. See worker/daily.ts.

-- Each game's puzzle for each day: which items (Slice categories, say) in which order. Picked ahead of time by the
-- nightly job and never changed.
CREATE TABLE daily (
  game        TEXT NOT NULL,               -- 'slice'
  day         TEXT NOT NULL,               -- '2026-11-15'
  number      INTEGER NOT NULL,            -- #1, #2, … for each game
  item_ids    TEXT NOT NULL,               -- JSON array of ids, in play order
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (game, day),
  UNIQUE (game, number)
) STRICT;

-- One row per person per game per day: added when they start, filled in when they finish.
CREATE TABLE daily_plays (
  game         TEXT NOT NULL,
  day          TEXT NOT NULL,
  user_id      TEXT NOT NULL REFERENCES users(id),
  started_at   INTEGER NOT NULL,
  on_time      INTEGER NOT NULL,            -- 1 if started on the day itself (counts for streaks), 0 if later
  finished_at  INTEGER,                     -- NULL while in progress
  total        INTEGER,                     -- the final score
  scores       TEXT,                        -- JSON array: the score for each item, in play order
  game_id      TEXT REFERENCES games(id),   -- the saved game (for Slice, the all-pies answers page)
  PRIMARY KEY (game, day, user_id),
  FOREIGN KEY (game, day) REFERENCES daily(game, day)
) STRICT;
CREATE INDEX daily_plays_by_user ON daily_plays(user_id, game, day);

-- How many finished players got each score, for percentiles and the curve without reading every play.
-- slot -1 is the total; slots 0, 1, 2… are the items in play order.
CREATE TABLE daily_counts (
  game   TEXT NOT NULL,
  day    TEXT NOT NULL,
  slot   INTEGER NOT NULL,
  score  INTEGER NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (game, day, slot, score)
) STRICT;
