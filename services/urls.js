"use strict";
// Ported from the Python app's services/urls.py.
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i;

function normalize_url(url) {
  url = String(url || "").trim();
  if (!url) return "";
  if (!SCHEME_RE.test(url)) url = "https://" + url;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return "";
  }
  if (!["http:", "https:"].includes(parsed.protocol)) return "";
  if (!parsed.hostname || /\s/.test(parsed.hostname)) return "";
  return url;
}

function domain_of(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function extract_first_url(text) {
  text = String(text || "").trim();
  if (!text) return "";
  const matches = text.match(/https?:\/\/\S+/g);
  return matches ? matches[0].replace(/[)"',.;<>]+$/, "") : "";
}

module.exports = { normalize_url, domain_of, extract_first_url };
