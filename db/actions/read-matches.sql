-- @owner
SELECT id, received, rating,
       json_extract(game, '$.version') AS version,
       json_extract(game, '$.seed') AS seed,
       json_extract(game, '$.players') AS players,
       json_extract(game, '$.finish.round') AS rounds,
       json_array_length(game, '$.turns') AS turns,
       json_extract(game, '$.finish.winners') AS winners,
       json_extract(game, '$.finish.scores') AS scores,
       json_extract(game, '$.partial') AS partial
FROM matches ORDER BY rowid DESC LIMIT 100;
