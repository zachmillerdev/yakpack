-- Games played alone in a room (Slice, Ballpark, Dibs or Offside, not a Daily) aren't kept any more: delete the ones
-- already saved, with their players, questions and guesses. Dailies are always played alone, and stay.
DELETE FROM ballpark_guesses WHERE game_id IN (
  SELECT g.id FROM games g
  WHERE g.game_type = 'ballpark'
    AND COALESCE(json_extract(g.settings, '$.mode'), '') <> 'daily'
    AND (SELECT COUNT(*) FROM game_players p WHERE p.game_id = g.id) < 2
);

DELETE FROM ballpark_questions WHERE game_id IN (
  SELECT g.id FROM games g
  WHERE g.game_type = 'ballpark'
    AND COALESCE(json_extract(g.settings, '$.mode'), '') <> 'daily'
    AND (SELECT COUNT(*) FROM game_players p WHERE p.game_id = g.id) < 2
);

DELETE FROM games WHERE id IN (
  SELECT g.id FROM games g
  WHERE g.game_type IN ('slice', 'ballpark', 'dibs', 'offside')
    AND COALESCE(json_extract(g.settings, '$.mode'), '') <> 'daily'
    AND (SELECT COUNT(*) FROM game_players p WHERE p.game_id = g.id) < 2
);

-- Their players (deleting a game deletes them too, but in case that's not switched on).
DELETE FROM game_players WHERE game_id NOT IN (SELECT id FROM games);
