-- Think Twice: how many answers Claude has graded each day, for the whole site, to cap what a day can cost
-- (worker/grade.ts).
CREATE TABLE grade_counts (
  day  TEXT PRIMARY KEY,   -- '2026-12-26', Chicago time
  n    INTEGER NOT NULL
) STRICT;
