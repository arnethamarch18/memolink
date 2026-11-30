"use strict";
require("dotenv").config();
const express = require("express");
const path = require("path");
const db = require("./database/db");
const { normalize_url, domain_of, extract_first_url } = require("./services/urls");
const { fetch_metadata } = require("./services/metadata");

const app = express();
const PORT = Number(process.env.PORT || 3000);

db.init_db();

app.disable("x-powered-by");
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: "10kb" }));
// PWA manifest + service worker only make sense over HTTPS (install prompts,
// share target). On plain HTTP (LAN), 404 them so the browser doesn't show a
// broken "install app" banner.
const proto = process.env.TRUST_PROXY === "1"
  ? (req) => (req.headers["x-forwarded-proto"] || "").split(",")[0].trim()
  : null;
app.use((req, res, next) => {
  const local = ["127.0.0.1", "::1", "localhost"].includes(req.hostname);
  const isHttps = local || (proto ? proto(req) === "https" : false);
  if (!isHttps && (req.path === "/manifest.json" || req.path === "/sw.js")) {
    return res.status(404).end();
  }
  next();
});
app.use(express.static(path.join(__dirname, "public")));
app.use("/card.png", express.static(path.join(__dirname, "public", "card.png")));

// JSON API (used by the web UI)
app.get("/api/links", (req, res) => {
  const q = String(req.query.q || "").trim();
  res.json({ links: q ? db.search_links(q) : db.list_links() });
});

app.get("/api/links/:id", (req, res) => {
  const link = db.get_link(Number(req.params.id));
  if (!link) return res.status(404).json({ error: "not found" });
  res.json(link);
});

app.post("/api/links", async (req, res) => {
  const body = req.body || {};
  const clipboard = String(body.clipboard || "").trim();

  // Paste flow: the client sends raw clipboard text; the first URL is saved.
  const raw = clipboard ? extract_first_url(clipboard) : String(body.url || "").trim();
  const url = normalize_url(raw);
  const keywords = clipboard ? "shared" : String(body.keywords || "").trim();

  if (clipboard) {
    if (!url) return res.status(400).json({ error: "Tidak ada URL valid di teks yang dibagikan." });
  } else if (!url) {
    return res.status(400).json({ error: "Masukkan URL valid yang diawali http:// atau https://" });
  } else if (!keywords) {
    return res.status(400).json({ error: "Keyword wajib diisi minimal satu." });
  }

  if (db.find_by_url(url)) {
    return res.status(409).json({ error: "Link ini sudah pernah disimpan." });
  }

  const meta = await fetch_metadata(url);
  const info = db.add_link(url, keywords, meta.title, meta.image, domain_of(url));
  res.status(201).json({ id: info.lastInsertRowid, url, keywords });
});

// Web Share Target: Android share sheet POSTs shared text here.
// The browser redirects to "/" with ?shared=1 and the client reads the
// queued payload via sessionStorage; see app.js.
app.post("/share", (req, res) => {
  const shared = String(req.body.url || req.body.text || req.body.title || "");
  res.redirect(303, `/?shared=1#/${encodeURIComponent(shared)}`);
});

app.patch("/api/links/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!db.get_link(id)) return res.status(404).json({ error: "not found" });
  const keywords = String((req.body || {}).keywords || "").trim();
  if (!keywords) return res.status(400).json({ error: "Keyword wajib diisi." });
  db.update_keywords(id, keywords);
  res.json({ ok: true });
});

app.delete("/api/links/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!db.get_link(id)) return res.status(404).json({ error: "not found" });
  db.delete_link(id);
  res.json({ ok: true });
});

// Fallback for anything not caught above.
app.use((req, res) => {
  if (req.path.startsWith("/api/")) return res.status(404).json({ error: "not found" });
  res.status(404).sendFile(path.join(__dirname, "public", "404.html"));
});

app.listen(PORT, () => {
  console.log(`Link Collector running at http://localhost:${PORT}`);
});
