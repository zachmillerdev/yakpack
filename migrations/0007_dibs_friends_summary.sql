-- Dibs games with friends keep only what the stats need: the mode, size and time here, and the players' scores and
-- places in game_players. Their words, grid and colours were only for an "All words" page, which is now in the room.
UPDATE games
SET settings = json_object(
  'mode', 'friends',
  'size', json_extract(settings, '$.size'),
  'seconds', json_extract(settings, '$.seconds')
)
WHERE game_type = 'dibs' AND json_extract(settings, '$.mode') = 'friends';
