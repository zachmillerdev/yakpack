-- Made-up players' scores for each day's dailies (worker/bots.ts), so nobody's first with nobody to compare with. The same
-- shape as daily_counts, in a table of their own: emptying it takes them all out.
CREATE TABLE daily_bot_counts (
  game   TEXT NOT NULL,
  day    TEXT NOT NULL,
  slot   INTEGER NOT NULL,
  score  INTEGER NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (game, day, slot, score)
) STRICT;
