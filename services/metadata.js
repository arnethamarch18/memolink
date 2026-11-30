"use strict";
// Ported from the Python app's services/metadata.py (best-effort Open Graph).
const { normalize_url } = require("./urls");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";

function og_content(html, property) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]*content=["']([^"']+)["']`,
    "i"
  );
  const m = html.match(re);
  if (m) return m[1];
  // <meta content="..." property="...">
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${property}["']`,
    "i"
  );
  return re2.test(html) ? html.match(re2)[1] : null;
}

function resolve_image(base, image) {
  if (!image) return null;
  try {
    return new URL(image, base).href;
  } catch {
    return null;
  }
}

async function fetch_metadata(url, { timeout = 5000 } = {}) {
  url = normalize_url(url);
  if (!url) return {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      },
      signal: controller.signal,
    });
    if (!res.ok) return {};
    const type = res.headers.get("content-type") || "";
    if (!type.includes("text/html")) return {};
    const html = (await res.text()).slice(0, 400_000);
    return {
      title: og_content(html, "og:title"),
      image: resolve_image(url, og_content(html, "og:image")),
    };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { fetch_metadata };
