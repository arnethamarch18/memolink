import requests
from bs4 import BeautifulSoup

def fetch_metadata(url):
    """Best-effort Open Graph metadata fetch. Saving still works if this fails."""
    try:
        response = requests.get(
            url, timeout=8, headers={"User-Agent": "Mozilla/5.0 LinkCollector/0.1"}
        )
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")
        def get_meta(*keys):
            for key in keys:
                tag = soup.find("meta", attrs={"property": key}) or soup.find("meta", attrs={"name": key})
                if tag and tag.get("content"):
                    return tag["content"].strip()
            return None
        title = get_meta("og:title", "twitter:title")
        if not title and soup.title:
            title = soup.title.get_text(" ", strip=True)
        image = get_meta("og:image", "twitter:image")
        return {"title": title, "image": image}
    except Exception:
        return {"title": None, "image": None}
