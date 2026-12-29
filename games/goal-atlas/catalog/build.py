#!/usr/bin/env python3
"""Build a static, deterministic football catalogue from SQLite.

SQLite is an offline source catalogue, not a browser database. Career saves
remain in localStorage. No network or third-party packages are needed.
"""
import argparse
import json
import pathlib
import sqlite3
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent
HEADER = '// Generated from catalog/schema.sql and catalog/seed.sql. Do not edit by hand.\n(function(root,factory){const value=factory();if(typeof module==="object"&&module.exports)module.exports=value;else root.FootballCatalog=value;})(globalThis,function(){return '
SUFFIX = ';\n});\n'

def build_db(path):
    if path.exists():
        path.unlink()
    with sqlite3.connect(path) as con:
        con.execute("PRAGMA page_size=4096")
        con.execute("PRAGMA foreign_keys=ON")
        con.executescript((ROOT / "schema.sql").read_text(encoding="utf-8"))
        con.executescript((ROOT / "seed.sql").read_text(encoding="utf-8"))
        con.execute("PRAGMA user_version=1")
        con.execute("VACUUM")

def normalize(v):
    return int(v) if isinstance(v, float) and v.is_integer() else v

def read_catalog(path):
    with sqlite3.connect(f"file:{path}?mode=ro", uri=True) as con:
        con.row_factory = sqlite3.Row
        if con.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise ValueError("SQLite integrity check failed")
        if con.execute("PRAGMA foreign_key_check").fetchall():
            raise ValueError("SQLite foreign key check failed")
        competitions = []
        for c in con.execute("""
            SELECT id,name,country,country_code AS countryCode,season,start,kickoff,end,
                   interval_days AS interval,cycles,break_after AS breakAfter,
                   break_days AS breakDays,source,source_label AS sourceLabel
              FROM competition ORDER BY sort_order
        """):
            item = dict(c)
            item["clubs"] = [
                {k: normalize(v) for k, v in dict(row).items()}
                for row in con.execute("""
                    SELECT club.id,name,city,short,color,map_x AS mapX,map_y AS mapY
                      FROM membership JOIN club ON club.id=membership.club_id
                     WHERE competition_id=? ORDER BY membership.sort_order
                """, (c["id"],))
            ]
            if len(item["clubs"]) < 2:
                raise ValueError("Competition needs at least two clubs")
            competitions.append(item)
        return {"version": 1, "competitions": competitions}

def exports(data):
    payload = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    return payload, HEADER + payload.rstrip("\n") + SUFFIX

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Verify committed database and exports without rewriting them")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        db = pathlib.Path(tmp) / "football.sqlite"
        build_db(db)
        data = read_catalog(db)
        json_text, js_text = exports(data)
        if args.check:
            assert read_catalog(ROOT / "football.sqlite") == data, "Committed SQLite data differs from seed"
            assert (ROOT / "football.json").read_text(encoding="utf-8") == json_text, "JSON differs from SQLite"
            assert (ROOT / "football-catalog.js").read_text(encoding="utf-8") == js_text, "JavaScript differs from SQLite"
        else:
            (ROOT / "football.sqlite").write_bytes(db.read_bytes())
            (ROOT / "football.json").write_text(json_text, encoding="utf-8")
            (ROOT / "football-catalog.js").write_text(js_text, encoding="utf-8")
        print(f"SQLite catalogue: {len(data['competitions'])} competitions, {sum(len(c['clubs']) for c in data['competitions'])} clubs")

if __name__ == "__main__":
    main()
