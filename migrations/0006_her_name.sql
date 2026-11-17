-- Her name's "Name them all" mode: every woman each player has named, once each. Women are their Wikidata numbers
-- (36153 for Q36153), as in src/games/her-name/data/women.json. No row id: the key is the row.
CREATE TABLE her_name_named (
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  woman_id  INTEGER NOT NULL,
  named_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, woman_id)
) STRICT, WITHOUT ROWID;
