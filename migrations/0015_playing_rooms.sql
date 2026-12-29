-- One row for each room someone's in, not one per person: closing a second room in another tab took the first one's place
-- with it, and friends couldn't see where they still were (worker/friends.ts). The Worker works with either.
CREATE TABLE playing_rooms (
  user_id  TEXT NOT NULL,
  game     TEXT NOT NULL,
  code     TEXT NOT NULL,
  since    INTEGER NOT NULL,
  PRIMARY KEY (user_id, game, code)
) STRICT, WITHOUT ROWID;
INSERT INTO playing_rooms (user_id, game, code, since) SELECT user_id, game, code, since FROM playing;
DROP TABLE playing;
ALTER TABLE playing_rooms RENAME TO playing;
