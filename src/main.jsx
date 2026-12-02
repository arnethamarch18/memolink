import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  allLinks, addLinkUnique, updateLink, deleteLink, importLinks,
  takePendingShares, clearPendingShares, savePendingShare,
  allFolders, addFolder, renameFolder, deleteFolder, moveLinkToFolder,
} from "./store.js";
import "./style.css";
import { BRAND_CHIP } from "./brands.js";

const filters = ["All", "TikTok", "Shopee", "Instagram", "YouTube", "Website"];
const domainOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
const sourceOf = (url) => {
  const d = domainOf(url).toLowerCase();
  if (d.includes("tiktok")) return "TikTok";
  // shp.ee + subdomains = Shopee short links (id.shp.ee/...)
  if (d.includes("shopee") || d.endsWith("shp.ee")) return "Shopee";
  if (d.includes("instagram")) return "Instagram";
  if (d.includes("youtube") || d === "youtu.be") return "YouTube";
  return "Website";
};
const firstUrl = (value) => {
  const m = String(value || "").match(/https?:\/\/[^\s<>"']+/i);
  return m ? m[0].replace(/[),.;!?]+$/, "") : "";
};
const dateLabel = (v) => { try { return new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }); } catch { return ""; } };
const URL_RE = /^https?:\/\/\S+$/i;
const YT_RE = /(?:youtube\.com\/(?:watch\?.*?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i;
const ytId = (url) => { const m = String(url || "").match(YT_RE); return m ? m[1] : ""; };
const ytThumb = (url) => { const id = ytId(url); return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : ""; };
// Real thumbnail + title for YouTube links via the official oEmbed endpoint
// (sends CORS headers, no API key). Offline/private/deleted videos still get
// the deterministic ytimg URL; generic sites never expose og: tags cross-origin,
// so they fall back to favicon rendering in Thumb.
const fetchJson = async (url, ms = 6000) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try { const r = await fetch(url, { signal: ctrl.signal }); return r.ok ? await r.json() : null; }
  catch { return null; }
  finally { clearTimeout(timer); }
};
async function enrichYouTube(url) {
  const id = ytId(url);
  if (!id) return {};
  const j = await fetchJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}`);
  if (!j) return { image_url: ytThumb(url) };
  return { title: j.title || "", image_url: j.thumbnail_url || ytThumb(url) };
}
// Multi-provider oEmbed for non-YouTube links; providers lacking the host
// simply return null and the card falls back to favicon/glyph.
async function enrichGeneric(url) {
  const j = await fetchJson("https://noembed.com/embed?url=" + encodeURIComponent(url));
  if (!j || j.error) return {};
  return { title: j.title || "", image_url: j.thumbnail_url || "" };
}

// Card thumbnail: persisted og image > YouTube thumb > brand chip (inline SVG,
// colored square + white logo) > generic favicon for unknown websites.
function Thumb({ item }) {
  const source = sourceOf(item.url);
  const kind = source.toLowerCase();
  const domain = item.domain || domainOf(item.url);
  const real = item.image_url || (kind === "youtube" ? ytThumb(item.url) : "");
  const chipKey = kind === "website" ? "" : kind;
  const chip = BRAND_CHIP[chipKey] || null;
  const fallbacks = [
    real,
    chip ? "" : domain ? `https://www.google.com/s2/favicons?sz=128&domain=${encodeURIComponent(domain)}` : "",
  ].filter(Boolean);
  const [stage, setStage] = useState(0);
  useEffect(() => setStage(0), [real, domain]);
  const src = stage < fallbacks.length ? fallbacks[stage] : "";
  return <div className={`thumb ${kind}`}>
    <span className="src-badge">{source}</span>
    {src
      ? <img className={stage === 0 && real ? "thumb-img" : "thumb-fav"} src={src} loading="lazy" alt="" onError={() => setStage(stage + 1)} />
      : chip
        ? <span className="brand-chip" style={{ background: chip.color }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={chip.d} /></svg></span>
        : <b>↗</b>}
  </div>;
}

// Inline source icon (brand logo or generic globe) used on card headers.
function SourceIcon({ source }) {
  const kind = source.toLowerCase();
  const chip = BRAND_CHIP[kind] || null;
  if (chip) return <span className="src-ic brand-bg" style={{ background: chip.color }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={chip.d} /></svg></span>;
  return <span className="src-ic" style={{ background: "var(--md-on-surface-variant)" }}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm7.93 9h-3.02a15.3 15.3 0 0 0-1.2-5.3A8.02 8.02 0 0 1 19.93 11zM12 4.04c.83 1.2 1.7 3.2 1.9 6.96h-3.8c.2-3.76 1.07-5.76 1.9-6.96zM4.07 13h3.02c.13 1.95.53 3.77 1.2 5.3A8.02 8.02 0 0 1 4.07 13zm3.02-2H4.07a8.02 8.02 0 0 1 4.22-5.3 15.3 15.3 0 0 0-1.2 5.3zM12 19.96c-.83-1.2-1.7-3.2-1.9-6.96h3.8c-.2 3.76-1.07 5.76-1.9 6.96zm3.71-1.66c.67-1.53 1.07-3.35 1.2-5.3h3.02a8.02 8.02 0 0 1-4.22 5.3z"/></svg></span>;
}

// Draft delivered via the URL (template-mode E2E / Android Chrome payload
// fallback); always treated as unconfirmed draft text, never auto-saved.
function prefillUrl() {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(location.search);
  return params.get("prefill") || "";
}

const ONBOARDING = [
  { art: "🗂️", title: "Your internet, all in one place.", body: "Keep your favorite links organized in one place." },
  { art: "🔎", title: "Save it. Tag it. Find it.", body: "Save, organize, and find links effortlessly." },
  { art: "🧷", title: "Never lose a link again.", body: "All your saved links, always within reach." },
];
const ONBOARD_KEY = "lc-onboarded";
const SORTS = ["latest", "oldest", "title", "keyword"];
const SORT_LABEL = { latest: "Latest Date Added", oldest: "Oldest Date Added", title: "Title", keyword: "Keyword" };

function App() {
  const [links, setLinks] = useState([]);
  const [folders, setFolders] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [sheet, setSheet] = useState(false);        // add/edit link form
  const [folderSheet, setFolderSheet] = useState(false); // create/rename folder form
  const [folderDraft, setFolderDraft] = useState(null);  // {id?, name}
  // Where the folder sheet was opened from: "link-form" (return there after save/close),
  // "fab"/"strip"/other (default home behavior).
  const [folderReturnTo, setFolderReturnTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [url, setUrl] = useState("");
  const [keywords, setKeywords] = useState("");
  const [title, setTitle] = useState("");
  const [folderChoice, setFolderChoice] = useState(null); // link form folder id
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [view, setView] = useState(() => localStorage.getItem("lc-view") || "grid");
  const [sort, setSort] = useState(() => localStorage.getItem("lc-sort") || "latest");
  const [openMenu, setOpenMenu] = useState(null); // single open menu id: "view"|"sort"|card id|folder id
  const [openSection, setOpenSection] = useState(() => localStorage.getItem("lc-section") || "all");
  const [fabOpen, setFabOpen] = useState(false);
  const [onboard, setOnboard] = useState(() => !localStorage.getItem(ONBOARD_KEY));
  const [onboardPage, setOnboardPage] = useState(0);
  const [toast, setToast] = useState("");
  const [installPrompt, setInstallPrompt] = useState(null);
  const [pendingShare, setPendingShare] = useState("");
  const [formKey, setFormKey] = useState(0);
  const consumedRef = useRef(0);
  const toolRef = useRef(null); // toolbar element: click-outside boundary for menus
  // Shared window object for the E2E harness; initialized once, updated
  // idempotently each render so async writes (saveCount) survive re-renders.
  if (!window.__LC_TEST__) window.__LC_TEST__ = { drafts: [], shareQueue: 0, sheetOpen: false, sheetMode: "", saveCount: 0, linksCount: 0, toast: "", formUrl: "" };
  const setTest = (patch) => Object.assign(window.__LC_TEST__, patch);
  setTest({ sheetOpen: sheet || folderSheet, sheetMode: editing ? "edit" : folderSheet ? "folder" : sheet ? "add" : "", formUrl: url, linksCount: links.length, toast });

  const refresh = useCallback(async () => {
    setLinks(await allLinks());
    setFolders(await allFolders());
  }, []);

  const consumeShare = useCallback(async () => {
    if (consumedRef.current > 1) return;
    consumedRef.current += 1;
    try {
      const drafts = await takePendingShares();
      setTest({ shareQueue: drafts.length });
      if (!drafts.length) return;
      const first = firstUrl(drafts[0].payload) || drafts[0].payload.trim();
      // Re-queue entries we are not presenting yet so a share arriving while
      // the form is already open is never silently dropped.
      const rest = drafts.slice(1);
      if (rest.length) await savePendingShare(rest);
      else await clearPendingShares();
      setTest({ drafts: [drafts[0]], shareQueue: rest.length });
      setPendingShare(drafts[0].payload);
      setUrl(first || "");
      setKeywords("");
      setFolderChoice(null);
      setFormKey((k) => k + 1);
      setSheet(true);
      history.replaceState({}, "", "/");
    } catch (err) {
      console.warn("Share draft unavailable:", err);
      setToast("Draft share gagal dibuka. Coba share ulang.");
    }
  }, []);

  // Prefill draft via URL (template-mode E2E stand-in for POST /share):
  // opens the form as an unconfirmed draft, never auto-saves.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const pre = params.get("prefill");
    if (!pre) return;
    const first = firstUrl(pre) || pre.trim();
    setPendingShare(pre);
    setUrl(first);
    setSheet(true);
    history.replaceState({}, "", "/");
  }, []);

  useEffect(() => {
    refresh();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("Service worker registration failed", err));
    const handler = (e) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);
    navigator.serviceWorker?.addEventListener("message", (event) => {
      if (event.data?.type === "LC_SHARE_QUEUED") consumeShare();
    });
    if (new URLSearchParams(location.search).has("shared")) consumeShare();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-check for drafts on focus/visibility (app re-opened from background):
  // drains the queue regardless of the ?shared query, because a PWA opened
  // from its icon after a share still owes the user their draft.
  function onVisible() {
    if (document.visibilityState === "visible" && location.search.includes("shared")) consumeShare();
  }
  // Expose current drafts to the template-driven E2E harness (share scenario).
  useEffect(() => {
    let cancelled = false;
    takePendingShares().then((d) => { if (!cancelled) setTest({ shareQueue: d.length }); });
    return () => { cancelled = true; };
  }, [pendingShare, toast]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => { localStorage.setItem("lc-view", view); localStorage.setItem("lc-sort", sort); localStorage.setItem("lc-section", openSection); }, [view, sort, openSection]);

  // Close any open menu on outside click (single-open-menu rule).
  useEffect(() => {
    if (!openMenu) return;
    const close = (e) => { if (!e.target.closest(".menu") && !e.target.closest("[data-menu-btn]")) setOpenMenu(null); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [openMenu]);

  // Backfill thumbnails/titles for links saved before preview existed.
  // Only YouTube (deterministic) and noembed-supported hosts; failed hosts are
  // skipped for the session so we never re-fetch known-bad sources on reload.
  useEffect(() => {
    if (!links.length) return;
    let cancelled = false;
    (async () => {
      const skip = JSON.parse(sessionStorage.getItem("lc-meta-skip") || "[]");
      let changed = false;
      for (const item of links) {
        if (item.image_url) continue;
        const host = domainOf(item.url).toLowerCase();
        if (skip.some((s) => host.endsWith(s))) continue;
        let extra = ytId(item.url) ? await enrichYouTube(item.url) : await enrichGeneric(item.url);
        if (cancelled) return;
        if (!extra.image_url && !extra.title) {
          if (!skip.includes(host)) { skip.push(host); sessionStorage.setItem("lc-meta-skip", JSON.stringify(skip)); }
          continue;
        }
        const patch = { title: item.title || extra.title || "", image_url: extra.image_url || "" };
        if (patch.image_url || (patch.title && !item.title)) { await updateLink({ ...item, ...patch }); changed = true; }
        else if (!skip.includes(host)) { skip.push(host); sessionStorage.setItem("lc-meta-skip", JSON.stringify(skip)); }
      }
      if (changed && !cancelled) await refresh();
    })();
    return () => { cancelled = true; };
  }, [links.length]);

  // ---------- derived data ----------
  const folderName = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const shown = useMemo(() => {
    const arr = links.filter((x) => {
      const hay = `${x.url} ${x.title || ""} ${x.keywords || ""} ${x.domain || ""}`.toLowerCase();
      return hay.includes(query.toLowerCase()) && (filter === "All" || sourceOf(x.url) === filter);
    });
    const t = (s) => String(s || "").toLowerCase();
    const sorters = {
      latest: (a, b) => new Date(b.saved_at) - new Date(a.saved_at),
      oldest: (a, b) => new Date(a.saved_at) - new Date(b.saved_at),
      title: (a, b) => t(a.title || a.keywords || a.url).localeCompare(t(b.title || b.keywords || b.url)) || (new Date(b.saved_at) - new Date(a.saved_at)),
      keyword: (a, b) => t(a.keywords).localeCompare(t(b.keywords)) || (new Date(b.saved_at) - new Date(a.saved_at)),
    };
    return [...arr].sort(sorters[sort] || sorters.latest);
  }, [links, query, filter, sort]);

  // Counts + section splits. Folder section lists only links in folders; All
  // lists every link (untagged or not) so old links never disappear.
  const folderLinks = useMemo(() => shown.filter((x) => x.folder_id != null), [shown]);
  const untaggedLinks = useMemo(() => shown.filter((x) => x.folder_id == null), [shown]);
  // Preview limits from 03-home-layout-behavior: grid 2 / list 4 in Latest;
  // All expands to everything, previews 4 (grid) / 8 (list).
  const isList = view === "list";
  const latestLimit = isList ? 4 : 2;
  const allLimit = isList ? 8 : 4;
  const collapsed = openSection !== "latest" && openSection !== "all";
  const folderOf = (item) => (item.folder_id != null ? folderName.get(item.folder_id) || "" : "");
  const folderItems = (fid) => shown.filter((x) => x.folder_id === fid);

  const toggleSection = (name) => setOpenSection((cur) => (cur === name ? "" : name));

  function openAdd() {
    setEditing(null); setUrl(""); setKeywords(""); setTitle(""); setFolderChoice(null); setPendingShare(""); setSheet(true);
  }
  function openEdit(item) {
    setEditing(item); setUrl(item.url); setKeywords(item.keywords || ""); setTitle(item.title || ""); setFolderChoice(item.folder_id ?? null); setPendingShare(""); setSheet(true);
  }
  function closeSheet() {
    setSheet(false);
    setPendingShare("");
    setTest({ drafts: [], sheetOpen: false });
    if (consumedRef.current > 1) consumedRef.current = 1;
  }
  async function save(e) {
    e.preventDefault();
    const clean = url.trim();
    if (!URL_RE.test(clean)) { setToast("Masukkan URL yang valid (http/https)."); return; }
    let extra = {};
    if (!editing) extra = ytId(clean) ? await enrichYouTube(clean) : await enrichGeneric(clean);
    const item = { url: clean, keywords: keywords.trim(), title: title.trim() || extra.title || "", image_url: editing?.image_url || extra.image_url || "", domain: domainOf(clean), saved_at: editing?.saved_at || new Date().toISOString() };
    if (folderChoice != null) item.folder_id = folderChoice;
    if (editing) await updateLink({ ...editing, ...item });
    else {
      const result = await addLinkUnique(item);
      if (!result.ok) { setToast("Link sudah ada di koleksi."); return; }
      setTest({ saveCount: window.__LC_TEST__.saveCount + 1 });
    }
    closeSheet();
    await refresh();
    setToast(editing ? "Link diperbarui" : "Link tersimpan");
    // Another queued share draft (share made while a draft was already
    // open) should present right after saving the previous one.
    const remaining = await takePendingShares();
    if (remaining.length) {
      consumedRef.current = 1;
      consumeShare();
    }
  }
  async function remove(item) {
    if (!confirm("Hapus link ini dari koleksi?")) return;
    await deleteLink(item.id); await refresh(); setToast("Link dihapus");
  }
  async function moveLink(item, folderId) {
    await moveLinkToFolder(item, folderId);
    await refresh();
    setToast(folderId == null ? "Link diambil dari folder" : `Dipindah ke "${folderName.get(folderId) || ""}"`);
  }
  async function submitFolder(e) {
    e.preventDefault();
    const name = String(folderDraft?.name || "");
    try {
      if (folderDraft?.id != null) {
        const res = await renameFolder(folderDraft.id, name);
        if (!res.ok) { setToast("Nama folder sudah dipakai."); return; }
        setToast("Folder diperbarui");
      } else {
        const res = await addFolder(name);
        if (!res.ok) { setToast("Nama folder sudah dipakai."); return; }
        setFolderChoice(res.id);
        setToast("Folder dibuat");
      }
      setFolderSheet(false);
      setFolderDraft(null);
      // Created from the Add/Edit Link form → resume that flow with the new
      // folder preselected (the link fields above are untouched state).
      if (folderReturnTo === "link-form") { setFolderReturnTo(null); setSheet(true); }
      await refresh();
    } catch (err) { setToast(err.message); }
  }
  async function removeFolder(folder) {
    const count = folderItems(folder.id).length;
    if (!confirm(`Hapus folder "${folder.name}"? ${count ? `${count} link di dalamnya tetap tersimpan tanpa folder.` : ""}`)) return;
    await deleteFolder(folder.id);
    if (openSection === "folder") setOpenSection("");
    await refresh();
    setToast("Folder dihapus");
  }
  async function exportData() {
    const data = await allLinks();
    const fds = await allFolders();
    const nameOf = new Map(fds.map((f) => [f.id, f.name]));
    const rows = data.map(({ folder_id, ...rest }) => ({ ...rest, ...(folder_id != null && nameOf.has(folder_id) ? { folder: nameOf.get(folder_id) } : {}) }));
    const blob = new Blob([JSON.stringify({ app: "Link Collector", version: 2, exported_at: new Date().toISOString(), folders: fds.map(({ id, name }) => ({ name })), links: rows }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "link-collector-backup.json"; a.click(); URL.revokeObjectURL(a.href);
    setToast("Backup diunduh");
  }
  async function importData(e) {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const rows = Array.isArray(data) ? data : data.links;
      const report = await importLinks(rows, Array.isArray(data) ? [] : data.folders);
      await refresh();
      setToast(`Import ${report.imported} baru, ${report.duplicates} duplikat dilewati, ${report.skipped} data tidak valid`);
    } catch (err) { setToast("Gagal impor: " + err.message); }
    e.target.value = "";
  }
  function finishOnboard(openAddForm) {
    localStorage.setItem(ONBOARD_KEY, "1");
    setOnboard(false);
    if (openAddForm) openAdd();
  }
  function pickFab(kind) {
    setFabOpen(false);
    if (kind === "folder") { setFolderDraft(null); setFolderSheet(true); }
    else openAdd();
  }

  // ---------- card ----------
  const cardMenu = (item) => (
    <div className="card-menu menu" onClick={(e) => e.stopPropagation()}>
      <button onClick={() => { setOpenMenu(null); openEdit(item); }}>Edit</button>
      <button onClick={() => { setOpenMenu(null); setFolderChoice(item.folder_id ?? null); setFolderMenuOpen(false); setEditing(item); setUrl(item.url); setKeywords(item.keywords || ""); setTitle(item.title || ""); setFormKey((k) => k + 1); setSheet(true); }}>Pindah folder</button>
      <button className="danger" onClick={() => { setOpenMenu(null); remove(item); }}>Hapus</button>
    </div>
  );
  // Folder picker shown inside the edit form as a simple select.
  const folderSelect = (value, onChange, includeNone = true) => (
    <label className="field"><span>Folder</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : e.target.value === "__new" ? "__new" : Number(e.target.value))}>
        {includeNone && <option value="">None</option>}
        {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        <option value="__new">Add New…</option>
      </select>
    </label>
  );
  const handleFolderSelect = (val) => {
    if (val === "__new") {
      // Pause the link form while the user creates a folder; restore it right after.
      setFolderChoice(null);
      setFolderDraft(null);
      setFolderReturnTo("link-form");
      setSheet(false);
      setFolderSheet(true);
      return;
    }
    setFolderChoice(val);
  };

  const GridCard = ({ item }) => (
    <article className="link-card">
      <div className="card-top">
        <span className="src-chip"><SourceIcon source={sourceOf(item.url)} />{sourceOf(item.url)}</span>
        <span className="card-date">{dateLabel(item.saved_at)}</span>
        <button className="card-kebab" data-menu-btn aria-label="Menu" aria-expanded={openMenu === item.id} onClick={() => setOpenMenu(openMenu === item.id ? null : item.id)}>⋮</button>
      </div>
      <Thumb item={item} />
      <div className="card-body">
        <h3 className="card-title">{item.title || item.keywords || item.domain || item.url}</h3>
        {item.keywords && <div className="card-kw">{item.keywords.split(",").map((k) => k.trim()).filter(Boolean).join(" · ")}</div>}
        {folderOf(item) && <span className="card-folder-chip"><b>📁</b><span>{folderOf(item)}</span></span>}
      </div>
      {openMenu === item.id && cardMenu(item)}
    </article>
  );

  const ListCard = ({ item }) => (
    <article className="link-card list-row">
      <Thumb item={item} />
      <div className="card-body">
        <div className="card-top">
          <div className="card-meta">
            <span className="src-chip"><SourceIcon source={sourceOf(item.url)} />{sourceOf(item.url)} · <span className="card-date">{dateLabel(item.saved_at)}</span></span>
            <h3 className="card-title">{item.title || item.keywords || item.domain || item.url}</h3>
            {item.keywords && <div className="card-kw">{item.keywords.split(",").map((k) => k.trim()).filter(Boolean).join(" · ")}</div>}
          </div>
          <button className="card-kebab" data-menu-btn aria-label="Menu" aria-expanded={openMenu === item.id} onClick={() => setOpenMenu(openMenu === item.id ? null : item.id)}>⋮</button>
        </div>
      </div>
      {openMenu === item.id && cardMenu(item)}
    </article>
  );

  const Cards = ({ items }) => isList
    ? <div className="grid-list">{items.map((item) => <ListCard key={item.id} item={item} />)}</div>
    : <div className="grid">{items.map((item) => <GridCard key={item.id} item={item} />)}</div>;

  const sectionHead = (name, label, count, extra = null) => (
    <div className="section-heading">
      <button className="section-title-wrap" onClick={() => toggleSection(name)} aria-expanded={openSection === name}>
        <h2>{label}</h2><span className="section-count">({count})</span>
        <span className={`chevron ${openSection === name ? "open" : ""}`}>⌄</span>
      </button>
      {extra}
    </div>
  );

  const folderStrip = (
    <div className="folder-strip">
      {folders.map((f) => (
        <div key={f.id} className={`folder-card ${openSection === `folder:${f.id}` ? "selected" : ""}`} onClick={() => toggleSection(`folder:${f.id}`)}>
          <span className="folder-ic">📁</span>
          <span className="folder-name">{f.name}</span>
          <span className="folder-count">{folderItems(f.id).length} Link</span>
          <button className="folder-menu-btn" data-menu-btn aria-label={`Menu ${f.name}`} onClick={(e) => { e.stopPropagation(); setOpenMenu(openMenu === `f${f.id}` ? null : `f${f.id}`); }}>⋮</button>
          {openMenu === `f${f.id}` && (
            <div className="card-menu menu" style={{ top: "100%", right: 0 }} onClick={(e) => e.stopPropagation()}>
              <button onClick={() => { setOpenMenu(null); setFolderDraft(f); setFolderSheet(true); }}>Rename</button>
              <button className="danger" onClick={() => { setOpenMenu(null); removeFolder(f); }}>Hapus folder</button>
            </div>
          )}
        </div>
      ))}
      <button className="folder-card" onClick={() => { setFolderDraft(null); setFolderSheet(true); }}>
        <span className="folder-ic">＋</span><span className="folder-name" style={{ color: "var(--md-primary)" }}>Add New</span>
      </button>
    </div>
  );

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark">M</div><div><div className="brand-name">Memolink</div><div className="brand-sub">Your internet, all in one place</div></div></div>
      <div className="header-actions">
        {installPrompt && <button className="icon-btn" title="Install app" onClick={async()=>{installPrompt.prompt();setInstallPrompt(null);}}>↓</button>}
        <button className="icon-btn" title="Export backup" onClick={exportData}>↥</button>
        <label className="icon-btn file-btn" title="Import backup">↧<input type="file" accept="application/json,.json" onChange={importData}/></label>
      </div>
    </header>

    <div className="toolbar menu-anchor" ref={toolRef}>
      <label className="search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Type what you have on mind" aria-label="Search" /></label>
      <div className="menu-anchor">
        <button className="tool-btn" data-menu-btn title="Sort" aria-expanded={openMenu === "sort"} onClick={() => setOpenMenu(openMenu === "sort" ? null : "sort")}>⇅</button>
        {openMenu === "sort" && <div className="menu" style={{ right: 0, top: "54px" }}>
          {SORTS.map((s) => <button key={s} className="menu-item" onClick={() => { setSort(s); setOpenMenu(null); }}><span className="check">{sort === s ? "✓" : ""}</span>{SORT_LABEL[s]}</button>)}
        </div>}
      </div>
      <div className="menu-anchor">
        <button className="tool-btn" data-menu-btn title="View" aria-expanded={openMenu === "view"} onClick={() => setOpenMenu(openMenu === "view" ? null : "view")}>{isList ? "☰" : "▦"}</button>
        {openMenu === "view" && <div className="menu" style={{ right: 0, top: "54px" }}>
          <button className="menu-item" onClick={() => { setView("grid"); setOpenMenu(null); }}><span className="check">{view === "grid" ? "✓" : ""}</span>Grid</button>
          <button className="menu-item" onClick={() => { setView("list"); setOpenMenu(null); }}><span className="check">{view === "list" ? "✓" : ""}</span>List</button>
        </div>}
      </div>
    </div>

    <nav className="filters" aria-label="Filter platform">{filters.map(f=><button key={f} className={filter===f?"chip active":"chip"} onClick={()=>setFilter(filter===f&&f!=="All"?"All":f)}>{filter===f&&f!=="All"&&<span className="chip-check">✓</span>}{f}</button>)}</nav>

    {/* Folder section */}
    {sectionHead("folder", "Folder", folders.length)}
    {(openSection === "folder" || openSection.startsWith("folder:")) && folderStrip}

    {/* Latest section */}
    {sectionHead("latest", "Latest", shown.length)}
    {openSection === "latest" && (shown.length
      ? <Cards items={shown.slice(0, latestLimit)} />
      : <div className="empty"><div className="empty-icon">↗</div><h3>Koleksimu masih kosong</h3><p>Mulai simpan link favorit dari mana saja.</p></div>)}

    {/* All section */}
    {sectionHead("all", "All", shown.length)}
    {openSection === "all" && (shown.length
      ? <Cards items={shown} />
      : <div className="empty"><div className="empty-icon">↗</div><h3>{links.length ? "Link tidak ditemukan" : "Koleksimu masih kosong"}</h3><p>{links.length ? "Coba kata kunci atau filter lain." : "Mulai simpan link favorit dari mana saja."}</p></div>)}

    {/* Per-folder expanded list */}
    {openSection.startsWith("folder:") && (() => {
      const fid = Number(openSection.split(":")[1]);
      const items = folderItems(fid);
      return <Cards items={items} />;
    })()}

    {fabOpen && <div className="fab-choices">
      <button className="fab-choice" onClick={() => pickFab("folder")}><span className="folder-ic">📁</span>Folder</button>
      <button className="fab-choice" onClick={() => pickFab("link")}><span className="folder-ic">🔗</span>Link</button>
    </div>}
    <button className="fab" onClick={()=>setFabOpen(v=>!v)} aria-label="Tambah" aria-expanded={fabOpen}>＋</button>

    <footer><span>Memolink</span><span>Data tersimpan di perangkat ini</span></footer>

    {(sheet || folderSheet) && <div className="backdrop" onMouseDown={e=>{if(e.target===e.currentTarget){if(folderSheet){setFolderSheet(false);setFolderDraft(null);if(folderReturnTo==="link-form"){setFolderReturnTo(null);setSheet(true);}}else closeSheet();}}}>
      {folderSheet && <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="folder-title">
        <div className="sheet-handle"></div>
        <div className="sheet-head"><div><p className="eyebrow">{folderDraft?.id != null ? "RENAME FOLDER" : "ADD FOLDER"}</p><h2 id="folder-title">New Folder</h2></div><button className="close" onClick={() => { setFolderSheet(false); setFolderDraft(null); if (folderReturnTo === "link-form") { setFolderReturnTo(null); setSheet(true); } }}>×</button></div>
        <p className="sheet-copy">Create folders to group and organize your saved links.</p>
        <form onSubmit={submitFolder}>
          <label className="field"><span>Folder Name</span>
            <input autoFocus required placeholder="Folder name" value={folderDraft?.name || ""} onChange={(e) => setFolderDraft({ ...(folderDraft || {}), name: e.target.value })} />
          </label>
          <button className="save-btn" type="submit" disabled={!String(folderDraft?.name || "").trim()}><span>✓</span>Simpan</button>
        </form>
      </section>}
      {sheet && <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div className="sheet-handle"></div>
        <div className="sheet-head"><div><p className="eyebrow">{editing?"UPDATE YOUR COLLECTION":"SAVE SOMETHING GOOD"}</p><h2 id="sheet-title">{editing?"Edit Link":"Save your link!"}</h2></div><button className="close" onClick={closeSheet}>×</button></div>
        <p className="sheet-copy">Add a creative or random keyword that helps you remember this link.</p>
        {pendingShare && <p className="share-note">Link diterima dari menu Share. Periksa URL, tambahkan keyword, lalu tekan Simpan.</p>}
        <form key={formKey} onSubmit={save}>
          <label className="field"><span>Link URL</span><input autoFocus type="url" required placeholder="https://..." value={url} onChange={e=>setUrl(e.target.value)}/></label>
          <label className="field"><span>Keyword</span><input placeholder="Design stitch memolink" value={keywords} onChange={e=>setKeywords(e.target.value)}/></label>
          {folderSelect(folderChoice, handleFolderSelect)}
          <button className="save-btn" type="submit"><span>✓</span>Simpan</button>
        </form>
      </section>}
    </div>}

    {onboard && <div className="onboard-backdrop" role="dialog" aria-modal="true" aria-label="Onboarding">
      <div className="onboard-carousel">
        <div className="onboard-cards" style={{ transform: `translateX(-${onboardPage * 100}%)` }}>
          {ONBOARDING.map((o, i) => (
            <div className="onboard-card" key={i}>
              <div className="onboard-art">{o.art}</div>
              <h3>{o.title}</h3>
              <p>{o.body}</p>
              <button className="onboard-add" onClick={() => finishOnboard(true)}>+ ADD LINK</button>
            </div>
          ))}
        </div>
        <div className="onboard-dots">
          {ONBOARDING.map((_, i) => <button key={i} className={`onboard-dot ${onboardPage === i ? "active" : ""}`} aria-label={`Halaman ${i + 1}`} onClick={() => setOnboardPage(i)} />)}
        </div>
        <button className="onboard-skip" onClick={() => finishOnboard(false)}>Skip</button>
      </div>
    </div>}

    {toast && <div className="toast">{toast}</div>}
  </main>;
}

createRoot(document.getElementById("root")).render(<App/>);
