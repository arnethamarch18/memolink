import os
import sqlite3
from pathlib import Path

# Root of app data storage.
# - Flet desktop/Android app: `FLET_APP_STORAGE_DATA` points to a writable,
#   app-scoped directory (persists on Android).
# - Plain scripts/tests: fall back to a directory beside the project files
#   (or $LINK_COLLECTOR_DB_DIR when set explicitly).
FLET_DATA_DIR = os.environ.get("FLET_APP_STORAGE_DATA")
FALLBACK_DIR = Path(__file__).resolve().parent
DB_DIR = Path(FLET_DATA_DIR) if FLET_DATA_DIR else Path(
    os.environ.get("LINK_COLLECTOR_DB_DIR", FALLBACK_DIR)
)

DB_PATH = DB_DIR / "links.db"


def connect():
    return sqlite3.connect(DB_PATH)


def init_db():
    with connect() as con:
        con.execute("""
            CREATE TABLE IF NOT EXISTS links (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                url TEXT NOT NULL UNIQUE,
                keywords TEXT NOT NULL,
                title TEXT,
                image_url TEXT,
                domain TEXT,
                saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)


def add_link(url, keywords, title=None, image_url=None, domain=None):
    with connect() as con:
        con.execute(
            "INSERT INTO links (url, keywords, title, image_url, domain) VALUES (?, ?, ?, ?, ?)",
            (url, keywords, title, image_url, domain)
        )


def list_links():
    with connect() as con:
        return con.execute(
            "SELECT id, url, keywords, title, image_url, domain, saved_at FROM links ORDER BY saved_at DESC"
        ).fetchall()


def search_links(keyword):
    with connect() as con:
        return con.execute("""
            SELECT id, url, keywords, title, image_url, domain, saved_at
            FROM links
            WHERE LOWER(keywords) LIKE LOWER(?)
            ORDER BY saved_at DESC
        """, (f"%{keyword}%",)).fetchall()


def find_by_url(url):
    with connect() as con:
        return con.execute("SELECT id FROM links WHERE url = ?", (url,)).fetchone()


def update_keywords(link_id, keywords):
    with connect() as con:
        con.execute("UPDATE links SET keywords = ? WHERE id = ?", (keywords, link_id))


def delete_link(link_id):
    with connect() as con:
        con.execute("DELETE FROM links WHERE id = ?", (link_id,))
