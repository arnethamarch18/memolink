"use strict";
// SQLite storage for Link Collector. Schema mirrors the original Python app
// (links table, saved_at default) so existing data can be copied in later.
const { DatabaseSync } = require("node:sqlite");
const path = require("path");

// Override with LINK_COLLECTOR_DB_DIR before requiring this module.
const DB_DIR = process.env.LINK_COLLECTOR_DB_DIR || path.join(__dirname, "..", "data");
const DB_PATH = path.join(DB_DIR, "links.db");

let con;

function connect() {
  if (!con) {
    require("node:fs").mkdirSync(DB_DIR, { recursive: true });
    con = new DatabaseSync(DB_PATH);
  }
  return con;
}

function init_db() {
  connect().exec(`
    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL UNIQUE,
      keywords TEXT NOT NULL,
      title TEXT,
      image_url TEXT,
      domain TEXT,
      saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

function add_link(url, keywords, title = null, image_url = null, domain = null) {
  return connect()
    .prepare(
      "INSERT INTO links (url, keywords, title, image_url, domain) VALUES (?, ?, ?, ?, ?)"
    )
    .run(url, keywords, title, image_url, domain);
}

function list_links() {
  return connect()
    .prepare(
      "SELECT id, url, keywords, title, image_url, domain, saved_at FROM links ORDER BY saved_at DESC"
    )
    .all();
}

function search_links(keyword) {
  return connect()
    .prepare(
      `SELECT id, url, keywords, title, image_url, domain, saved_at FROM links
       WHERE keywords LIKE ? COLLATE NOCASE OR url LIKE ? COLLATE NOCASE
       ORDER BY saved_at DESC`
    )
    .all(`%${keyword}%`, `%${keyword}%`);
}

function find_by_url(url) {
  return connect()
    .prepare("SELECT id FROM links WHERE url = ?")
    .get(url);
}

function get_link(id) {
  return connect()
    .prepare("SELECT id, url, keywords, title, image_url, domain, saved_at FROM links WHERE id = ?")
    .get(id);
}

function update_keywords(id, keywords) {
  connect()
    .prepare("UPDATE links SET keywords = ? WHERE id = ?")
    .run(keywords, id);
}

function delete_link(id) {
  connect()
    .prepare("DELETE FROM links WHERE id = ?")
    .run(id);
}

module.exports = {
  DB_PATH,
  init_db,
  add_link,
  list_links,
  search_links,
  find_by_url,
  get_link,
  update_keywords,
  delete_link,
};
