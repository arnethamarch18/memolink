"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  const qInput = $("q");
  const collection = $("collection");
  const empty = $("empty");
  const addSection = $("add");
  const status = $("status");
  const btnGrid = $("btn-grid");
  const btnList = $("btn-list");
  const snackbar = $("snackbar");
  const dlg = $("edit-dialog");
  const editInput = $("edit-input");

  let mode = localStorage.getItem("mode") || "grid";
  let editId = null;
  let debounce = null;

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function setMode(next) {
    mode = next;
    localStorage.setItem("mode", mode);
    btnGrid.classList.toggle("active", mode === "grid");
    btnList.classList.toggle("active", mode === "list");
  }

  function showSnack(msg) {
    snackbar.textContent = msg;
    snackbar.classList.add("show");
    clearTimeout(showSnack.t);
    showSnack.t = setTimeout(() => snackbar.classList.remove("show"), 2600);
  }

  function setStatus(msg, kind) {
    status.textContent = msg || "";
    status.className = kind || "";
  }

  function cardHTML(item, inList) {
    const domain = esc(item.domain || "");
    const label = esc(item.keywords || item.title || domain || "Saved link");
    const thumb = item.image_url
      ? `<img class="thumb-img" src="${esc(item.image_url)}" alt="" loading="lazy" onerror="this.remove()">`
      : `<div class="fallback">
           <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4a5 5 0 0 0 0-10z"/></svg>
           <span>${domain || "Saved link"}</span>
         </div>`;
    return `
      <article class="card" data-id="${item.id}">
        <div class="thumb">${thumb}</div>
        <b>${label}</b>
        <span class="domain">${domain || esc(item.url)}</span>
        <div class="foot">
          <a class="link-btn" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>
            Open
          </a>
          <div class="menu">
            <button class="menu-btn" aria-label="Menu" aria-haspopup="menu">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>
            </button>
          </div>
        </div>
      </article>`;
  }

  function render(list) {
    if (!list.length) {
      collection.innerHTML = "";
      collection.className = "";
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");
    collection.className = mode === "grid" ? "grid" : "list";
    collection.innerHTML = list.map((i) => cardHTML(i, mode === "list")).join("");
  }

  async function refresh() {
    const q = qInput.value.trim();
    try {
      const res = await fetch("/api/links" + (q ? `?q=${encodeURIComponent(q)}` : ""));
      const data = await res.json();
      render(data.links || []);
    } catch {
      showSnack("Gagal memuat koleksi.");
    }
  }

  async function save(payload) {
    const res = await fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Gagal menyimpan.");
    return data;
  }

  function openAdd() {
    addSection.classList.remove("hidden");
    $("url").value = "";
    $("keywords").value = "";
    setStatus("");
    $("url").focus();
  }

  function closeAdd() {
    addSection.classList.add("hidden");
  }

  // Events
  $("btn-add").addEventListener("click", openAdd);
  $("btn-back").addEventListener("click", closeAdd);

  btnGrid.addEventListener("click", () => { setMode("grid"); refresh(); });
  btnList.addEventListener("click", () => { setMode("list"); refresh(); });

  qInput.addEventListener("input", () => {
    clearTimeout(debounce);
    debounce = setTimeout(refresh, 220);
  });

  $("btn-paste").addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      const url = (text.match(/https?:\/\/\S+/) || [text.trim()])[0];
      if (url) $("url").value = url.replace(/[)"',.;<>]+$/, "");
      else showSnack("Clipboard kosong.");
    } catch {
      showSnack("Clipboard tidak dapat diakses.");
    }
  });

  $("add-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = { url: $("url").value, keywords: $("keywords").value };
    const btn = $("btn-save");
    btn.disabled = true;
    setStatus("Menyimpan...", "");
    try {
      await save(payload);
      $("url").value = "";
      $("keywords").value = "";
      setStatus("Link berhasil disimpan.", "ok");
      showSnack("Link berhasil disimpan.");
      closeAdd();
      qInput.value = "";
      await refresh();
    } catch (err) {
      setStatus(err.message, "err");
    } finally {
      btn.disabled = false;
    }
  });

  // Card menu (event delegation)
  collection.addEventListener("click", async (e) => {
    const menuBtn = e.target.closest(".menu-btn");
    if (menuBtn) {
      document.querySelectorAll(".menu-pop").forEach((p) => p.remove());
      const card = menuBtn.closest(".card");
      const id = card.dataset.id;
      const pop = document.createElement("div");
      pop.className = "menu-pop";
      pop.innerHTML = `
        <button data-act="edit">Edit keyword</button>
        <button data-act="delete">Hapus</button>`;
      menuBtn.closest(".menu").appendChild(pop);
      pop.querySelector('[data-act="edit"]').addEventListener("click", () => {
        pop.remove();
        editId = id;
        editInput.value = card.querySelector("b").textContent;
        dlg.showModal();
      });
      pop.querySelector('[data-act="delete"]').addEventListener("click", async () => {
        pop.remove();
        const res = await fetch(`/api/links/${id}`, { method: "DELETE" });
        if (res.ok) { showSnack("Link dihapus."); refresh(); }
        else showSnack("Gagal menghapus.");
      });
      return;
    }
    // click outside closes any open menu
    if (!e.target.closest(".menu-pop")) {
      document.querySelectorAll(".menu-pop").forEach((p) => p.remove());
    }
  });

  $("btn-cancel").addEventListener("click", () => dlg.close());
  $("btn-ok").addEventListener("click", async () => {
    const keywords = editInput.value.trim();
    if (!keywords) { showSnack("Keyword wajib diisi."); return; }
    const res = await fetch(`/api/links/${editId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keywords }),
    });
    if (res.ok) { dlg.close(); showSnack("Keyword berhasil diperbarui."); refresh(); }
    else showSnack("Gagal memperbarui keyword.");
  });

  // Web Share target. Two paths:
  //  - launchQueue (Chromium, POST form-encoding not required) — shared text
  //    arrives as launch params on the first PWA load.
  //  - /share POST redirect (universal fallback) — shared text arrives in the
  //    URL fragment after the 303 redirect.
  async function ingestShared(raw) {
    const url = (String(raw).match(/https?:\/\/\S+/) || [])[0];
    if (!url) return;
    try {
      await save({ clipboard: url.replace(/[)"',.;<>]+$/, "") });
      showSnack("Link berhasil disimpan.");
      qInput.value = "";
      refresh();
    } catch (err) {
      showSnack(err.message);
    }
  }

  if ("launchQueue" in window) {
    window.launchQueue.setConsumer(async (params) => {
      const text = (params.files && params.files[0])
        ? await params.files[0].text()
        : (params.text || "");
      if (text) ingestShared(text);
    });
  }

  if (new URLSearchParams(location.search).get("shared") === "1" && location.hash.length > 2) {
    const raw = decodeURIComponent(location.hash.slice(2));
    history.replaceState(null, "", location.pathname);
    ingestShared(raw);
  }

  // Show the share button only when the Web Share API exists (phones).
  if (navigator.share) $("btn-share").hidden = false;
  $("btn-share").addEventListener("click", () => {
    navigator.share({ title: document.title, text: "Bagikan link ke Link Collector", url: location.origin })
      .catch(() => {});
  });

  setMode(mode);
  refresh();

  // PWA bits (manifest + service worker) only make sense over HTTPS — that's
  // when install/share-target work. The server 404s them on plain HTTP; wire
  // the manifest in here so the markup stays transport-agnostic.
  if (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname)) {
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = "/manifest.json";
    document.head.appendChild(link);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }
})();
