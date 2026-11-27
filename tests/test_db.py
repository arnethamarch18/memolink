import os
import pytest

os.environ.setdefault("LINK_COLLECTOR_DB_DIR", os.environ.get("LINK_COLLECTOR_TEST_DB_DIR", ""))

# Import after env var so the module binds to the test directory when set via
# conftest fixture below.
import database.db as db
from services.urls import normalize_url, domain_of, extract_first_url


@pytest.fixture(autouse=True)
def temp_db(tmp_path, monkeypatch):
    """Point every test at a fresh DB file."""
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "links.db")
    db.init_db()
    yield


def test_add_and_list():
    db.add_link("https://example.com/a", "tutorial python", title="A", domain="example.com")
    rows = db.list_links()
    assert len(rows) == 1
    assert rows[0][1] == "https://example.com/a"
    assert rows[0][2] == "tutorial python"


def test_find_by_url():
    db.add_link("https://example.com/a", "kw")
    assert db.find_by_url("https://example.com/a") is not None
    assert db.find_by_url("https://example.com/b") is None


def test_duplicate_url_rejected_by_db():
    db.add_link("https://example.com/a", "kw")
    with pytest.raises(Exception):
        db.add_link("https://example.com/a", "other")


def test_search_partial_case_insensitive():
    db.add_link("https://example.com/kopi", "resep kopi susu")
    db.add_link("https://example.com/python", "tutorial python")
    rows = db.search_links("KOPI")
    assert len(rows) == 1
    assert "kopi" in rows[0][2]
    assert db.search_links("opi sus")  # partial match
    assert db.search_links("tidakada") == []


def test_update_and_delete():
    db.add_link("https://example.com/a", "lama")
    link_id = db.list_links()[0][0]
    db.update_keywords(link_id, "baru")
    assert db.list_links()[0][2] == "baru"
    db.delete_link(link_id)
    assert db.list_links() == []


def test_normalize_url():
    assert normalize_url("https://example.com/a") == "https://example.com/a"
    assert normalize_url("  https://example.com/a  ") == "https://example.com/a"
    assert normalize_url("example.com/a") == "https://example.com/a"
    assert normalize_url("ftp://example.com") == ""
    assert normalize_url("bukan url") == ""
    assert normalize_url("") == ""
    assert normalize_url(None) == ""


def test_domain_of():
    assert domain_of("https://www.example.com/a") == "example.com"
    assert domain_of("https://sub.example.com") == "sub.example.com"


def test_extract_first_url():
    assert extract_first_url("cek ini https://example.com/a mantap") == "https://example.com/a"
    assert extract_first_url("tanpa url") == ""
    assert extract_first_url("") == ""


def test_metadata_failure_still_saves(monkeypatch):
    from services.metadata import fetch_metadata
    monkeypatch.setattr("services.metadata.fetch_metadata", lambda url: {"title": None, "image": None})
    db.add_link("https://example.com/nometa", "kw")
    rows = db.list_links()
    assert rows[0][3] is None  # title None, link tetap tersimpan
