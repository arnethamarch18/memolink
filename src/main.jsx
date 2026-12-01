import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  allLinks, addLinkUnique, updateLink, deleteLink, importLinks,
  takePendingShares, clearPendingShares, savePendingShare,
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
// Draft delivered via the URL (template-mode E2E / Android Chrome payload
// fallback); always treated as unconfirmed draft text, never auto-saved.
function prefillUrl() {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(location.search);
  return params.get("prefill") || "";
}

function App() {
  const [links, setLinks] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [sheet, setSheet] = useState(false);
  const [editing, setEditing] = useState(null);
  const [url, setUrl] = useState("");
  const [keywords, setKeywords] = useState("");
  const [title, setTitle] = useState("");
  const [toast, setToast] = useState("");
  const [installPrompt, setInstallPrompt] = useState(null);
  const [pendingShare, setPendingShare] = useState("");
  const [formKey, setFormKey] = useState(0);
  const consumedRef = useRef(0);
  // Shared window object for the E2E harness; initialized once, updated
  // idempotently each render so async writes (saveCount) survive re-renders.
  if (!window.__LC_TEST__) window.__LC_TEST__ = { drafts: [], shareQueue: 0, sheetOpen: false, sheetMode: "", saveCount: 0, linksCount: 0, toast: "", formUrl: "" };
  const setTest = (patch) => Object.assign(window.__LC_TEST__, patch);
  setTest({ sheetOpen: sheet, sheetMode: editing ? "edit" : sheet ? "add" : "", formUrl: url, linksCount: links.length, toast });

  const refresh = useCallback(async () => setLinks(await allLinks()), []);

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

  const shown = useMemo(() => links.filter((x) => {
    const hay = `${x.url} ${x.title || ""} ${x.keywords || ""} ${x.domain || ""}`.toLowerCase();
    return hay.includes(query.toLowerCase()) && (filter === "All" || sourceOf(x.url) === filter);
  }), [links, query, filter]);

  function openAdd() {
    setEditing(null); setUrl(""); setKeywords(""); setTitle(""); setPendingShare(""); setSheet(true);
  }
  function openEdit(item) {
    setEditing(item); setUrl(item.url); setKeywords(item.keywords || ""); setTitle(item.title || ""); setPendingShare(""); setSheet(true);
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
  async function exportData() {
    const data = await allLinks();
    const blob = new Blob([JSON.stringify({ app: "Link Collector", version: 1, exported_at: new Date().toISOString(), links: data }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "link-collector-backup.json"; a.click(); URL.revokeObjectURL(a.href);
    setToast("Backup diunduh");
  }
  async function importData(e) {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const rows = Array.isArray(data) ? data : data.links;
      const report = await importLinks(rows);
      await refresh();
      setToast(`Import ${report.imported} baru, ${report.duplicates} duplikat dilewati, ${report.skipped} data tidak valid`);
    } catch (err) { setToast("Gagal impor: " + err.message); }
    e.target.value = "";
  }

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark">L</div><div><div className="brand-name">Link Collector</div><div className="brand-sub">Save it. Tag it. Find it.</div></div></div>
      <div className="header-actions">
        {installPrompt && <button className="icon-btn" title="Install app" onClick={async()=>{installPrompt.prompt();setInstallPrompt(null);}}>↓</button>}
        <button className="icon-btn" title="Export backup" onClick={exportData}>↥</button>
        <label className="icon-btn file-btn" title="Import backup">↧<input type="file" accept="application/json,.json" onChange={importData}/></label>
      </div>
    </header>
    <section className="intro">
      <div><p className="eyebrow">YOUR PERSONAL LINK LIBRARY</p><h1>Semua link penting,<br/><span>nggak hilang lagi.</span></h1><p className="intro-copy">Simpan sekarang, temukan kapan saja.</p></div>
      <div className="hero-art" aria-hidden="true"><div className="orb"></div><div className="paper"><i></i><i></i><i></i><b>↗</b></div><div className="spark">✦</div></div>
    </section>
    <div className="toolbar">
      <label className="search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari link atau keyword..." /></label>
      <button className="primary add-desktop" onClick={openAdd}>＋ Tambah Link</button>
    </div>
    <nav className="filters" aria-label="Filter platform">{filters.map(f=><button key={f} className={filter===f?"chip active":"chip"} onClick={()=>setFilter(f)}>{f}</button>)}</nav>
    <div className="section-heading"><div><h2>Koleksi kamu</h2><p>{shown.length} link tersimpan</p></div></div>
    {shown.length ? <div className="grid">{shown.map(item=><article className="link-card" key={item.id}>
      <Thumb item={item}/>
      <div className="card-body"><div className="card-domain">{item.domain || domainOf(item.url)}</div><h3>{item.title || item.keywords || item.domain || item.url}</h3>
        {item.keywords && <div className="tags">{item.keywords.split(",").map((k,i)=><span key={i}>#{k.trim()}</span>)}</div>}
        <div className="card-foot"><span>{dateLabel(item.saved_at)}</span><div className="card-actions"><button onClick={()=>openEdit(item)} aria-label="Edit">✎</button><button onClick={()=>remove(item)} aria-label="Hapus">×</button><a href={item.url} target="_blank" rel="noreferrer" aria-label="Buka link">↗</a></div></div>
      </div>
    </article>)}</div> : <div className="empty"><div className="empty-icon">↗</div><h3>{links.length ? "Link tidak ditemukan" : "Koleksimu masih kosong"}</h3><p>{links.length ? "Coba kata kunci atau filter lain." : "Mulai simpan link favorit dari mana saja."}</p><button className="primary" onClick={openAdd}>＋ Tambah Link</button></div>}
    <button className="fab" onClick={openAdd} aria-label="Tambah link">＋</button>
    <footer><span>Link Collector</span><span>Data tersimpan di perangkat ini</span></footer>
    {sheet && <div className="backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeSheet();}}><section className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div className="sheet-handle"></div><div className="sheet-head"><div><p className="eyebrow">{editing?"UPDATE YOUR COLLECTION":"SAVE SOMETHING GOOD"}</p><h2 id="sheet-title">{editing?"Edit Link":"Tambah Link"}</h2></div><button className="close" onClick={closeSheet}>×</button></div>
      {pendingShare && <p className="share-note">Link diterima dari menu Share. Periksa URL, tambahkan keyword, lalu tekan Simpan.</p>}
      <form key={formKey} onSubmit={save}>
        <label className="field"><span>Link URL</span><input autoFocus type="url" required placeholder="https://..." value={url} onChange={e=>setUrl(e.target.value)}/></label>
        <label className="field"><span>Judul (opsional)</span><input placeholder="Judul link" value={title} onChange={e=>setTitle(e.target.value)}/></label>
        <label className="field"><span>Keyword</span><input placeholder="contoh: resep, inspirasi, outfit" value={keywords} onChange={e=>setKeywords(e.target.value)}/><small>Pisahkan beberapa keyword dengan koma.</small></label>
        <button className="primary save-btn" type="submit">Simpan Link</button>
      </form>
    </section></div>}
    {toast && <div className="toast">{toast}</div>}
  </main>;
}

createRoot(document.getElementById("root")).render(<App/>);
