-- Friends (worker/friends.ts). One row for any two people, from whoever sent the request.
CREATE TABLE friendships (
  -- Random: what a browser calls it by, so it never sees anyone's user id.
  id          TEXT PRIMARY KEY,
  from_user   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- declined: the sender isn't told, and can't ask again. withdrawn: declined, then cancelled by the sender.
  status      TEXT NOT NULL CHECK (status IN ('sent', 'friends', 'declined', 'withdrawn')),
  created_at  INTEGER NOT NULL,
  CHECK (from_user <> to_user)
) STRICT;
CREATE UNIQUE INDEX friendships_pair ON friendships (min(from_user, to_user), max(from_user, to_user));
CREATE INDEX friendships_from ON friendships (from_user);
CREATE INDEX friendships_to ON friendships (to_user);

-- The room each player's in right now, kept by the rooms themselves (worker/room-server.ts). Only a pointer: the room
-- is asked before anyone's told about it. No foreign key, so nothing waits on a room to be deleted.
CREATE TABLE playing (
  user_id  TEXT PRIMARY KEY,
  game     TEXT NOT NULL,
  code     TEXT NOT NULL,
  since    INTEGER NOT NULL
) STRICT, WITHOUT ROWID;

-- 1: friends can't see when they're playing.
ALTER TABLE users ADD COLUMN hide_playing INTEGER NOT NULL DEFAULT 0;
