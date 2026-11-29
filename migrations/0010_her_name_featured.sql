-- Her name's Woman of the day: one woman from each day's hard round, picked by the nightly run a week ahead
-- (worker/her-name-featured.ts), with what her screen shows. A day without a row just has no Woman of the day.
CREATE TABLE her_name_featured (
  day          TEXT PRIMARY KEY,            -- '2026-11-30'
  woman_id     INTEGER NOT NULL,            -- her Wikidata number (7186 for Q7186), as in women.json
  category     TEXT NOT NULL,               -- the round she's from
  name         TEXT NOT NULL,
  description  TEXT,                        -- Wikipedia's one line: "Polish-French physicist and chemist (1867–1934)"
  summary      TEXT NOT NULL,               -- two sentences, written by Claude from Wikipedia's summary
  photo_url    TEXT,                        -- a Wikimedia Commons image, or NULL (then her initials)
  photo_credit TEXT,                        -- "Author, CC BY-SA 4.0"
  photo_page   TEXT,                        -- the photo's page on Commons, for the credit's link
  wiki_url     TEXT NOT NULL,
  created_at   INTEGER NOT NULL
) STRICT;
CREATE INDEX her_name_featured_by_woman ON her_name_featured(woman_id);
