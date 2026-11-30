# Link Collector — review and migration notes

- Original schema and CRUD functions are preserved.
- No `links.db` file was present in the uploaded ZIP, so no records could be migrated.
- `main.py` uses a centered, maximum-600-pixel content column; desktop-only window sizing was removed.
- The original project uses older Flet APIs (`ft.app`, `page.go`, `page.open`). Pin a compatible Flet version and test before upgrading; this ZIP has not been run on Android.
- Android SQLite persistence is NOT yet production-ready: the default database path is beside `db.py`, which may be read-only in an APK. Before building, resolve a writable app-specific data directory for the exact Flet version and set `LINK_COLLECTOR_DB_PATH` to that location. Back up and copy existing `links.db` to the chosen directory before first launch.
- Do not overwrite your existing project until the build and database migration have been tested.
