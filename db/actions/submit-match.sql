-- @require typeof($game) = 'text' AND length($game) BETWEEN 100 AND 524288 AND json_valid($game) : Expected a match log.
-- @require json_extract($game, '$.format') = 1 AND length(json_extract($game, '$.id')) = 36 AND json_type($game, '$.id') = 'text' : Expected a match ID.
-- @require json_extract($game, '$.players') BETWEEN 2 AND 10 AND json_extract($game, '$.finish.round') BETWEEN 1 AND 50 AND json_array_length($game, '$.finish.scores') = json_extract($game, '$.players') : Expected final scores.
-- @require json_array_length($game, '$.turns') BETWEEN 1 AND 500 AND json_array_length($game, '$.finish.winners') BETWEEN 1 AND 10 : Expected turns and winners.
-- @require $rating IS NULL OR $rating IN ('yes', 'mixed', 'no') : Invalid rating.
-- @require EXISTS (SELECT 1 FROM matches WHERE id = json_extract($game, '$.id')) OR NOT EXISTS (SELECT 1 FROM submission_windows WHERE visitor = $_visitor AND hour = unixepoch()/3600 AND games >= 60) : Too many finished games this hour. Try again later.
DELETE FROM submission_windows WHERE hour < unixepoch()/3600;
INSERT INTO submission_windows (visitor, hour, games)
SELECT $_visitor, unixepoch()/3600, 1
WHERE NOT EXISTS (SELECT 1 FROM matches WHERE id = json_extract($game, '$.id'))
ON CONFLICT(visitor) DO UPDATE SET games = games + 1;

-- A retry can fill an unanswered vote, never replace a game or an earlier vote.
INSERT INTO matches (id, game, rating)
VALUES (json_extract($game, '$.id'), $game, $rating)
ON CONFLICT(id) DO UPDATE SET rating = COALESCE(matches.rating, excluded.rating)
WHERE matches.game = excluded.game;
SELECT 1 AS ok;
