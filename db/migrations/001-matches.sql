CREATE TABLE matches (
  id TEXT PRIMARY KEY NOT NULL,
  received TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  game TEXT NOT NULL,
  rating TEXT CHECK (rating IN ('yes', 'mixed', 'no'))
);
