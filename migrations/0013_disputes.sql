-- Guesses players say should have counted (worker/disputes.ts). One row per person per guess, so a guess's rows are how
-- many people said so. Kept 90 days.
CREATE TABLE disputes (
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_type    TEXT NOT NULL,               -- 'slice', 'betcha', 'wildcard' or 'her-name'
  category_id  TEXT NOT NULL,               -- '' when the game doesn't know the name at all, whatever the category
  guess        TEXT NOT NULL,               -- as compared: 'burj khalifa'
  created_at   INTEGER NOT NULL,
  PRIMARY KEY (game_type, category_id, guess, user_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX disputes_by_user ON disputes(user_id, created_at);
CREATE INDEX disputes_by_age ON disputes(created_at);
