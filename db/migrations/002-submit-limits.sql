-- The short-lived counter is separate from the game records.
CREATE TABLE submission_windows (
  visitor TEXT PRIMARY KEY NOT NULL,
  hour INTEGER NOT NULL,
  games INTEGER NOT NULL
);
