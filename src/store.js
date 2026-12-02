const DB_NAME = "link-collector-local";
// v2 adds the `folders` object store and an optional `folder_id` field on link
// records. v1 databases upgrade in place; existing links/folders data is
// untouched and old records without `folder_id` stay valid (untagged links).
const DB_VERSION = 2;
const STORE = "links";
const META = "meta";
const FOLDERS = "folders";
const SHARE_KEY = "pendingShare";

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const s = db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
        s.createIndex("url", "url", { unique: false });
        s.createIndex("saved_at", "saved_at", { unique: false });
      }
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
      if (!db.objectStoreNames.contains(FOLDERS)) {
        const f = db.createObjectStore(FOLDERS, { keyPath: "id", autoIncrement: true });
        f.createIndex("name", "name", { unique: false });
        f.createIndex("created_at", "created_at", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function request(storeName, mode, action) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let req;
    try { req = action(store); } catch (e) { reject(e); return; }
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }).finally(() => db.close());
}

const byNewest = (a, b) => new Date(b.saved_at) - new Date(a.saved_at);
export const allLinks = async () => (await request(STORE, "readonly", (s) => s.getAll())).sort(byNewest);
export const addLink = (item) => request(STORE, "readwrite", (s) => s.add(item));
export const updateLink = (item) => request(STORE, "readwrite", (s) => s.put(item));
export const deleteLink = (id) => request(STORE, "readwrite", (s) => s.delete(id));

/** Adds a link unless its URL already exists; returns {ok, reason}. */
export async function addLinkUnique(item) {
  const dup = await request(STORE, "readonly", (s) => s.index("url").getKey(item.url));
  if (dup !== undefined) return { ok: false, reason: "duplicate" };
  await addLink(item);
  return { ok: true };
}

// --- Folders (Memolink) -----------------------------------------------------
// A link belongs to at most one folder via `folder_id` (null/absent = none).
// Folder records: {id, name, created_at}. Old links without the field are
// valid untagged links, so nothing is migrated or rewritten on upgrade.

export const allFolders = async () =>
  (await request(FOLDERS, "readonly", (s) => s.getAll())).sort((a, b) => a.id - b.id);

export const addFolder = async (name) => {
  const clean = String(name || "").trim();
  if (!clean) throw new Error("Nama folder kosong");
  const existing = await request(FOLDERS, "readonly", (s) => s.index("name").getKey(clean));
  if (existing !== undefined) return { ok: false, reason: "duplicate" };
  const id = await request(FOLDERS, "readwrite", (s) => s.add({ name: clean, created_at: new Date().toISOString() }));
  return { ok: true, id };
};

export const renameFolder = async (id, name) => {
  const clean = String(name || "").trim();
  if (!clean) throw new Error("Nama folder kosong");
  const dupe = await request(FOLDERS, "readonly", (s) => s.index("name").getKey(clean));
  if (dupe !== undefined && dupe !== id) return { ok: false, reason: "duplicate" };
  await request(FOLDERS, "readwrite", (s) => s.put({ id, name: clean }));
  return { ok: true };
};

export const deleteFolder = async (id) => {
  const links = await allLinks();
  await request(STORE, "readwrite", (s) => {
    for (const l of links) if (l.folder_id === id) { const next = { ...l }; delete next.folder_id; s.put(next); }
  });
  await request(FOLDERS, "readwrite", (s) => s.delete(id));
};

export const moveLinkToFolder = async (link, folderId) => {
  const next = { ...link };
  if (folderId == null) delete next.folder_id;
  else next.folder_id = folderId;
  await updateLink(next);
};

/**
 * Drains the share draft queue written by the service worker and returns
 * pending entries in arrival order (oldest first). Legacy single-string
 * drafts from v1 are wrapped so old pending data is never dropped.
 */
export async function takePendingShares() {
  const raw = await request(META, "readonly", (s) => s.get(SHARE_KEY));
  if (raw == null) return [];
  const entries = Array.isArray(raw) ? raw : [{ payload: String(raw), at: Date.now() }];
  return entries
    .filter((e) => e && typeof e.payload === "string" && e.payload.trim())
    .sort((a, b) => (a.at || 0) - (b.at || 0));
}

export const clearPendingShares = () => request(META, "readwrite", (s) => s.delete(SHARE_KEY));
export const savePendingShare = (value) => request(META, "readwrite", (s) => s.put(value, SHARE_KEY));

const isValidLink = (row) =>
  row && typeof row.url === "string" && /^https?:\/\/\S+$/i.test(row.url.trim());

/**
 * Imports rows, skipping malformed and duplicate URLs (case-insensitive on
 * hostname + exact URL string, same rule as manual add). Returns a report:
 * {imported, skipped, duplicates, total}. Accepts v1 backups (links only) and
 * v2 backups ({folders, links}); folder references are re-pointed at the
 * imported folder names so a backup restores its folders too.
 */
export async function importLinks(rows, folders) {
  if (!Array.isArray(rows)) throw new Error("Format JSON tidak dikenali");
  const existing = await allLinks();
  const known = new Set(existing.map((x) => x.url));
  // Map folder names -> ids, importing any folder referenced by the backup
  // that does not exist locally yet (name-cased, duplicates reused).
  const existingFolders = await allFolders();
  const folderIds = new Map(existingFolders.map((f) => [f.name, f.id]));
  const resolveFolder = async (name) => {
    if (typeof name !== "string" || !name.trim()) return null;
    const key = name.trim();
    if (folderIds.has(key)) return folderIds.get(key);
    const res = await addFolder(key);
    const id = res.ok ? res.id : (await allFolders()).find((f) => f.name === key)?.id;
    if (id != null) folderIds.set(key, id);
    return id ?? null;
  };
  if (Array.isArray(folders)) {
    for (const f of folders) {
      if (f && typeof f.name === "string") await resolveFolder(f.name);
    }
  }
  let imported = 0, skipped = 0, duplicates = 0;
  for (const row of rows) {
    if (!isValidLink(row)) { skipped += 1; continue; }
    const url = row.url.trim();
    if (known.has(url)) { duplicates += 1; continue; }
    const folderId = await resolveFolder(typeof row.folder === "string" ? row.folder : row.folder_name);
    await addLink({
      url,
      keywords: typeof row.keywords === "string" ? row.keywords : "",
      title: typeof row.title === "string" ? row.title : "",
      image_url: typeof row.image_url === "string" ? row.image_url : "",
      domain: typeof row.domain === "string" && row.domain ? row.domain : domainOf(url),
      saved_at: typeof row.saved_at === "string" && !Number.isNaN(Date.parse(row.saved_at)) ? row.saved_at : new Date().toISOString(),
      ...(folderId != null ? { folder_id: folderId } : {}),
    });
    known.add(url);
    imported += 1;
  }
  return { imported, skipped, duplicates, total: rows.length };
}

function domainOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}
