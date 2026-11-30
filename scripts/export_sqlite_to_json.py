"""Export the legacy Link Collector SQLite database to a JSON file for PWA import.
Usage: python scripts/export_sqlite_to_json.py path/to/links.db [output.json]
This script only reads the database; it never modifies or deletes it.
"""
import json, sqlite3, sys
from pathlib import Path
db_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("database/links.db")
out_path = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("link-collector-migration.json")
if not db_path.exists():
    raise SystemExit(f"Database tidak ditemukan: {db_path}")
con = sqlite3.connect(f"file:{db_path.resolve()}?mode=ro", uri=True)
con.row_factory = sqlite3.Row
try:
    rows = [dict(r) for r in con.execute(
        "SELECT id, url, keywords, title, image_url, domain, saved_at FROM links ORDER BY id"
    )]
finally:
    con.close()
out_path.write_text(json.dumps({"app":"Link Collector","version":1,"links":rows}, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Berhasil ekspor {len(rows)} link ke {out_path}")
