PRAGMA foreign_keys = ON;
CREATE TABLE competition (
 id TEXT PRIMARY KEY, sort_order INTEGER NOT NULL UNIQUE, name TEXT NOT NULL,
 country TEXT NOT NULL, country_code TEXT NOT NULL, season TEXT NOT NULL,
 start TEXT NOT NULL, kickoff TEXT NOT NULL, end TEXT NOT NULL,
 interval_days INTEGER NOT NULL CHECK(interval_days>0), cycles INTEGER NOT NULL CHECK(cycles>0 AND cycles%2=0),
 break_after INTEGER NOT NULL DEFAULT 0, break_days INTEGER NOT NULL DEFAULT 0,
 source TEXT NOT NULL, source_label TEXT NOT NULL, CHECK(start<=kickoff AND kickoff<=end)
);
CREATE TABLE club (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, short TEXT NOT NULL, color TEXT NOT NULL,
 map_x REAL, map_y REAL, CHECK((map_x IS NULL)=(map_y IS NULL))
);
CREATE TABLE membership (
 competition_id TEXT NOT NULL REFERENCES competition(id), club_id TEXT NOT NULL REFERENCES club(id),
 sort_order INTEGER NOT NULL, PRIMARY KEY(competition_id,club_id), UNIQUE(competition_id,sort_order)
);
