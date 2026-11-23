-- Ballpark's Daily lineup goes from 10 questions to 5, from 2026-11-24 on. Days before that keep their 10. The days
-- already picked from then on (a week ahead, not played yet) keep their first 5 questions. Safe to run twice.
UPDATE daily
   SET item_ids = (SELECT json_group_array(value) FROM (SELECT value FROM json_each(daily.item_ids) WHERE key < 5 ORDER BY key))
 WHERE game = 'ballpark' AND day >= '2026-11-24' AND json_array_length(item_ids) > 5;
