-- Slice's Daily pie goes from 10 categories to 5. Every pie already picked (played or not) keeps its first 5
-- categories, and everything worked out from the other 5 is redone: each finished play's scores and total, the
-- score counts behind percentiles and curves, and the saved games ("See answers", Recent games). Plays still in
-- progress are cut when their player next opens them (trimDaily in worker/slice-room.ts). Safe to run twice: on 5
-- categories it changes nothing.

-- Each day: its first 5 categories.
UPDATE daily
   SET item_ids = (SELECT json_group_array(value) FROM (SELECT value FROM json_each(daily.item_ids) WHERE key < 5 ORDER BY key))
 WHERE game = 'slice' AND json_array_length(item_ids) > 5;

-- Each finished play: its first 5 scores, and the total of just those.
UPDATE daily_plays
   SET total = (SELECT COALESCE(SUM(value), 0) FROM json_each(daily_plays.scores) WHERE key < 5),
       scores = (SELECT json_group_array(value) FROM (SELECT value FROM json_each(daily_plays.scores) WHERE key < 5 ORDER BY key))
 WHERE game = 'slice' AND scores IS NOT NULL AND json_array_length(scores) > 5;

-- The score counts, rebuilt from the finished plays: the totals (slot -1) and each category (slots 0–4).
DELETE FROM daily_counts WHERE game = 'slice';
INSERT INTO daily_counts (game, day, slot, score, n)
  SELECT 'slice', day, -1, total, COUNT(*) FROM daily_plays
   WHERE game = 'slice' AND finished_at IS NOT NULL AND total IS NOT NULL
   GROUP BY day, total;
INSERT INTO daily_counts (game, day, slot, score, n)
  SELECT 'slice', p.day, s.key, s.value, COUNT(*) FROM daily_plays p, json_each(p.scores) s
   WHERE p.game = 'slice' AND p.finished_at IS NOT NULL AND p.scores IS NOT NULL
   GROUP BY p.day, s.key, s.value;

-- The saved games: their first 5 categories, and the new total.
UPDATE games
   SET settings = json_set(
         settings,
         '$.rounds', 5,
         '$.categories', (SELECT json_group_array(json(value)) FROM (SELECT value FROM json_each(games.settings, '$.categories') WHERE key < 5 ORDER BY key))
       )
 WHERE game_type = 'slice' AND json_extract(settings, '$.mode') = 'daily' AND json_array_length(settings, '$.categories') > 5;

UPDATE game_players
   SET score = (SELECT p.total FROM daily_plays p WHERE p.game = 'slice' AND p.game_id = game_players.game_id)
 WHERE game_id IN (SELECT game_id FROM daily_plays WHERE game = 'slice' AND game_id IS NOT NULL);
