-- Offside starts again from a clean slate: it now counts the big five leagues from 2012–13, with players saved by their
-- Transfermarkt id, so its saved games and Dailies (by Wikipedia title) can't be shown any more. Deletes every Offside
-- game (with its players) and every Offside Daily (its days, plays and counts); the Daily numbering starts again at #1.
-- Safe to run twice.
DELETE FROM daily_counts WHERE game = 'offside';
DELETE FROM daily_plays WHERE game = 'offside';
DELETE FROM daily WHERE game = 'offside';
DELETE FROM game_players WHERE game_id IN (SELECT id FROM games WHERE game_type = 'offside');
DELETE FROM games WHERE game_type = 'offside';
