# 03 — Data Pipeline, Tagging Model & Indexing Architecture (App X)

- **Owner:** Arnetha (Data Pipeline Engineer, QA Lead & Project Manager)
- **Target Go-Live:** Thursday, December 24, 2026
- **Core Objective:** Transform a raw shared link (`https://vt.tiktok.com/...`) into rich, accurate, bilingual searchable tags (`restaurant`, `seafood`, `kuningan`) and high-speed PostgreSQL indexes without training a custom ML model from scratch.

---

## 1. Data Ingestion, Scraping & 3-Layer Tagging Diagram Flow

The diagram below shows the exact data pipeline executed every time a link is saved.

```mermaid
flowchart LR
  RawURL(["Input: Raw Shared Link"])

  subgraph SCRAPE["Stage 1: Link Unfurling & Scraping"]
    Unfurl["Follow HTTP Redirects<br/>Resolve Canonical URL"]
    OEmbed["Fetch oEmbed / OpenGraph<br/>Title · Caption · Thumbnail"]
    HasCaption{"Sufficient Text?"}
    DeepScrape["Fallback Media Extractor<br/>yt-dlp Subtitles / Video Stream"]
  end

  subgraph TAGGING["Stage 2: Zero-Training Tagging Engine"]
    RuleParser["Layer 1: Deterministic Rules<br/>Regex #Hashtags · Stopwords"]
    GeminiCall["Layer 2: Gemini 2.5 Flash<br/>JSON Schema + Search Grounding"]
    EmbedCall["Layer 3: Embedding Model<br/>text-embedding-004 / BGE-M3"]
  end

  subgraph INDEX["Stage 3: PostgreSQL Hybrid Index"]
    WriteDB[("Save Tags, tsvector & Vector<br/>Status = READY")]
  end

  RawURL --> Unfurl
  Unfurl --> OEmbed
  OEmbed --> HasCaption
  HasCaption -->|"Yes (Rich Caption)"| RuleParser
  HasCaption -->|"No (Sparse / Video-Only)"| DeepScrape
  DeepScrape --> RuleParser
  RuleParser --> GeminiCall
  GeminiCall --> EmbedCall
  EmbedCall --> WriteDB

  style RawURL fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style SCRAPE fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style TAGGING fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style INDEX fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style RuleParser fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style GeminiCall fill:#f3e5f5,stroke:#6a1b9a,stroke-width:2px
  style EmbedCall fill:#f3e5f5,stroke:#6a1b9a,stroke-width:2px
  style DeepScrape fill:#ffe0b2,stroke:#e65100,stroke-width:2px
  style WriteDB fill:#e0f2f1,stroke:#00695c,stroke-width:2px
```

### Walkthrough of the Data Pipeline
1. **Stage 1 (Unfurling & Scraping):** Short links (`vt.tiktok.com`) are followed to their canonical URL. The worker first queries fast oEmbed/OpenGraph endpoints for title, caption, author, and thumbnail. If the caption is empty or useless (e.g., `"#fyp #viral"`), it branches to `DeepScrape` (`yt-dlp`) to grab video subtitles/audio.
2. **Stage 2 (3-Layer Tagging Engine):**
   - **Layer 1 (Deterministic Regex):** Pulls all `#hashtags` and strips Indonesian/English stopwords from the caption.
   - **Layer 2 (Gemini 2.5 Flash + Google Search Grounding):** Infers category, venue name, neighborhood (`Kuningan`), city (`Jakarta Selatan`), and bilingual synonym tags (`restaurant`, `restoran`, `seafood`, `kepiting`).
   - **Layer 3 (Vector Embedding):** Generates a semantic vector from the combined title, summary, location, and tags.
3. **Stage 3 (Hybrid Index):** Commits normalized tags, full-text `tsvector`, and vector embeddings to PostgreSQL.

---

## 2. Database Schema & Indexing Model (PostgreSQL)

```sql
-- Required PostgreSQL Extensions
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Main Links Table
CREATE TABLE links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    original_url TEXT NOT NULL,
    canonical_url TEXT,
    platform VARCHAR(30) NOT NULL DEFAULT 'web', -- 'tiktok', 'instagram', 'youtube', 'x', 'web'

    -- Scraped & Enriched Fields
    title TEXT,
    raw_caption TEXT,
    transcript TEXT,
    ai_summary TEXT,
    author_handle VARCHAR(255),
    thumbnail_storage_path TEXT,
    primary_category VARCHAR(50) DEFAULT 'other',

    -- Structured Location & Entity Metadata
    metadata JSONB DEFAULT '{}'::jsonb,
    -- Example: {"venue_name": "Layar Seafood", "neighborhood": "Kuningan", "city": "Jakarta Selatan"}

    user_note TEXT,
    processing_status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'processing', 'ready', 'failed'

    -- Search Indexing Columns
    search_vector tsvector,
    embedding vector(768),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Normalized Tags Table
CREATE TABLE tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE, -- lowercase: 'restaurant', 'seafood', 'kuningan'
    tag_type VARCHAR(30) DEFAULT 'keyword' -- 'category', 'cuisine', 'location', 'hashtag', 'keyword'
);

-- 3. Link-to-Tag Junction Table
CREATE TABLE link_tags (
    link_id UUID REFERENCES links(id) ON DELETE CASCADE,
    tag_id UUID REFERENCES tags(id) ON DELETE CASCADE,
    source VARCHAR(20) DEFAULT 'ai', -- 'regex', 'ai', 'user'
    confidence FLOAT DEFAULT 1.0,
    PRIMARY KEY (link_id, tag_id)
);

-- High-Speed Search Indexes
CREATE INDEX idx_links_search_vector ON links USING GIN (search_vector);
CREATE INDEX idx_links_title_trgm ON links USING GIN (title gin_trgm_ops);
CREATE INDEX idx_links_caption_trgm ON links USING GIN (raw_caption gin_trgm_ops);
CREATE INDEX idx_links_embedding ON links USING hnsw (embedding vector_cosine_ops);
CREATE INDEX idx_tags_name_trgm ON tags USING GIN (name gin_trgm_ops);
```

### Weighted `tsvector` Trigger (Auto-Indexing Caption + Tags + Location)
Whenever a link or its tags are saved, PostgreSQL computes a weighted `search_vector`:
- **Weight A (Highest Priority):** `user_note`, `title`, and all linked `tags.name` (`restaurant`, `seafood`, `kuningan`).
- **Weight B (High Priority):** `metadata->>'venue_name'`, `metadata->>'neighborhood'`, `metadata->>'city'`, `ai_summary`.
- **Weight C (Standard Priority):** `raw_caption`, `transcript`, `author_handle`.

---

## 3. AI Prompt & Structured JSON Schema (`Gemini 2.5 Flash`)

### System Prompt
```text
You are an expert bilingual (Indonesian & English) content indexer for a personal link collector app.
Given a social media link's raw caption, hashtags, author, and optional media/transcript:
1. Clean the title so it clearly names the subject or place.
2. Identify the primary category from: ["food_and_places", "travel", "shopping", "tech", "inspiration", "other"].
3. If a restaurant, cafe, shop, or landmark is mentioned, use Google Search grounding to identify its actual cuisine/type, neighborhood (e.g., Kuningan, Senopati), and city (e.g., Jakarta Selatan).
4. Generate 8 to 15 normalized lowercase search tags including BOTH English and Indonesian keywords and synonyms (e.g., if it is a seafood spot in Kuningan, include: "restaurant", "restoran", "tempat makan", "seafood", "ikan", "kepiting", "kuningan", "jakarta selatan", "jaksel").
```

### Expected Structured Output JSON
```json
{
  "clean_title": "Layar Seafood Pesanggrahan / Kuningan",
  "primary_category": "food_and_places",
  "ai_summary": "Review of Layar Seafood restaurant serving grilled fish, crab, and prawns in Kuningan, South Jakarta.",
  "location": {
    "venue_name": "Layar Seafood",
    "neighborhood": "Kuningan",
    "district": "Setiabudi",
    "city": "Jakarta Selatan"
  },
  "tags": [
    "restaurant",
    "restoran",
    "tempat makan",
    "seafood",
    "kepiting",
    "ikan bakar",
    "udang",
    "kuningan",
    "setiabudi",
    "jakarta selatan",
    "jaksel",
    "kuliner jakarta"
  ],
  "confidence": 0.96
}
```

---

## 4. Hybrid Search Retrieval SQL Logic

When the user searches `restaurant seafood kuningan`, the backend executes a hybrid ranking query combining:
1. **Exact & Partial Tag Match Score:** Counts how many query tokens (`restaurant`, `seafood`, `kuningan`) match the link's tags.
2. **Full-Text Caption & Title Score (`ts_rank_cd`):** Matches tokens across Weight A (Title/Tags), Weight B (Location/Summary), and Weight C (Raw Caption).
3. **Fuzzy Trigram Similarity (`word_similarity`):** Catches typos like `kunigan` or `seafod`.
4. **Semantic Vector Similarity (`1 - (embedding <=> query_embedding)`):** Matches conceptual queries.

---

## 5. QA Evaluation & Golden Dataset Plan (Owned by Arnetha)

Instead of training a model, Arnetha validates pipeline quality using a **50-Link Golden Benchmark**:

| Test Case Category | Sample Input Link | Target Search Queries | Pass Criteria |
| :--- | :--- | :--- | :--- |
| **1. Rich Caption Food Link** | TikTok seafood review with full caption & `#kuningan` | `restaurant seafood kuningan` | Target link ranks **#1** in < 100ms. |
| **2. Venue-Only Caption** | TikTok mentioning *"Makan di Layar Setiabudi"* (no word "seafood" or "kuningan") | `seafood kuningan` | Gemini Search Grounding infers `seafood` + `kuningan`; ranks **Top 3**. |
| **3. Bilingual Query Match** | Indonesian TikTok caption *"Kuliner ikan bakar enak"* | `grilled fish restaurant` | Bilingual synonym tags match English search query. |
| **4. Typo Resilience** | Any saved Kuningan restaurant link | `restoran seafod kunigan` | `pg_trgm` fuzzy matching still returns the link in **Top 3**. |
| **5. Broken / Private Link** | Deleted or private TikTok URL | N/A | Pipeline marks `status = failed` gracefully without crashing worker. |
