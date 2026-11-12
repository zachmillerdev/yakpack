-- Likes and dislikes on game categories (Slice for now). One vote per person per category, and it can't be
-- changed: the primary key stops a second vote, and the server ignores one (INSERT ... ON CONFLICT DO NOTHING).

CREATE TABLE category_votes (
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_type    TEXT NOT NULL,               -- 'slice'
  category_id  TEXT NOT NULL,               -- e.g. 'populous-countries'
  vote         INTEGER NOT NULL CHECK (vote IN (1, -1)),  -- 1 = like, -1 = dislike
  created_at   INTEGER NOT NULL,
  PRIMARY KEY (user_id, game_type, category_id)
) STRICT;
CREATE INDEX category_votes_by_category ON category_votes(game_type, category_id);
