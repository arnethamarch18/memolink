# 05 — End-to-End Design & System Workflow Diagrams (App X)

- **Owners:** Dian (Product/UX), Reza (Engineering), Arnetha (Data Pipeline & QA)
- **Target Go-Live:** Thursday, December 24, 2026
- **Purpose:** Complete visual blueprint connecting User Experience, Backend Ingestion, AI Tagging/Indexing, and Hybrid Search Recall.

---

## 1. Master End-to-End System Overview Diagram

This diagram shows the complete lifecycle of a link from the moment you share it on TikTok to the moment you search `restaurant seafood kuningan` and open it back up.

```mermaid
flowchart TD
  UserTikTok(["User Watching TikTok / IG"])

  subgraph CAPTURE["Phase 1: 1-Tap Capture (Dian & Reza)"]
    ShareSheet["OS Share Sheet<br/>Tap App X Icon"]
    ToastConfirm["Instant Toast Confirmation<br/>Saved in < 800ms"]
    PostAPI["POST /api/v1/links<br/>Create Pending Record"]
  end

  subgraph PIPELINE["Phase 2: Async Data & Tagging Pipeline (Arnetha)"]
    Scraper["URL Unfurler & Scraper<br/>oEmbed · OpenGraph · yt-dlp"]
    ThumbCache["Cache Thumbnail Image<br/>Supabase Storage Bucket"]
    TagEngine["3-Layer Tagging Engine<br/>Regex + Gemini 2.5 Flash + Search Grounding"]
    HybridIndex["Build Hybrid Index<br/>Tags · Weighted tsvector · pgvector"]
  end

  subgraph SEARCH["Phase 3: Instant Search & Recall (Reza & Dian)"]
    SearchBar["App X Search Bar<br/>Type: restaurant seafood kuningan"]
    QueryEngine["PostgreSQL Hybrid Query<br/>Tag Match + FTS + Fuzzy Trigram + Vector"]
    RankedCards["Visual Card Results<br/>Highlighted Tags & Cached Thumbnail"]
    OpenNative(["1-Tap Deep Link Back to TikTok"])
  end

  UserTikTok -->|"Share Link"| ShareSheet
  ShareSheet --> ToastConfirm
  ToastConfirm --> PostAPI
  PostAPI -.->|"Async Queue Job"| Scraper
  Scraper --> ThumbCache
  Scraper --> TagEngine
  ThumbCache --> HybridIndex
  TagEngine --> HybridIndex
  HybridIndex -->|"Stored in Postgres"| QueryEngine
  SearchBar -->|"GET /api/v1/links/search"| QueryEngine
  QueryEngine -->|"< 100ms Response"| RankedCards
  RankedCards -->|"Tap Open in TikTok"| OpenNative

  style UserTikTok fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style OpenNative fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style CAPTURE fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style PIPELINE fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style SEARCH fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style ToastConfirm fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style TagEngine fill:#f3e5f5,stroke:#6a1b9a,stroke-width:2px
  style QueryEngine fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style RankedCards fill:#e0f2f1,stroke:#00695c,stroke-width:2px
```

### Walkthrough of the End-to-End Lifecycle
1. **Phase 1 (Capture):** You share a link from TikTok to App X. The mobile share extension sends `POST /api/v1/links` and immediately confirms `"Saved!"` so you are never blocked waiting for AI processing.
2. **Phase 2 (Async Pipeline):** In the background, the worker resolves the short URL, downloads the thumbnail image into permanent storage, extracts caption keywords via Regex, and calls **Gemini 2.5 Flash (with Google Search Grounding)** to generate normalized bilingual tags (`restaurant`, `seafood`, `kuningan`, `jakarta selatan`) and search vectors.
3. **Phase 3 (Search & Recall):** When you open App X and type `restaurant seafood kuningan`, the hybrid PostgreSQL engine matches tags, full-text captions, fuzzy trigrams, and semantic embeddings in under 100ms, rendering the visual card with a direct deep-link back to TikTok.

---

## 2. Detailed Ingestion & Error-Handling Flowchart

This diagram details the decision branches, fallback mechanisms, and retry loops inside Arnetha and Reza's ingestion worker.

```mermaid
flowchart TD
  StartJob(["Worker Receives link.saved Event"])
  CheckDup{"Duplicate URL?"}
  MergeExisting["Update Timestamp & Append Note"]
  UnfurlURL["Resolve Short URL Redirects<br/>e.g. vt.tiktok.com -> canonical"]
  FetchMeta["Fetch oEmbed & OpenGraph Metadata"]
  MetaSuccess{"Metadata Found?"}
  FallbackYtDlp["Run yt-dlp / Jina Reader Fallback<br/>Extract Caption & Subtitles"]
  ScrapeCheck{"Scrape Succeeded?"}
  RetryCheck{"Retry < 3?"}
  MarkFailed["Set processing_status = failed<br/>Save Raw URL for Manual Retry"]
  CacheImg["Download & Upload Thumbnail<br/>to Cloud Storage Bucket"]
  RunTagging["Run Regex Hashtag Parser +<br/>Gemini 2.5 Flash Structured JSON"]
  SaveIndex["Write Tags, Weighted tsvector<br/>& Vector Embedding to Postgres"]
  DoneReady(["Set processing_status = ready"])

  StartJob --> CheckDup
  CheckDup -->|"Yes"| MergeExisting
  CheckDup -->|"No"| UnfurlURL
  MergeExisting --> DoneReady
  UnfurlURL --> FetchMeta
  FetchMeta --> MetaSuccess
  MetaSuccess -->|"Yes (Rich Caption)"| CacheImg
  MetaSuccess -->|"No (Empty / Blocked)"| FallbackYtDlp
  FallbackYtDlp --> ScrapeCheck
  ScrapeCheck -->|"Yes"| CacheImg
  ScrapeCheck -->|"No"| RetryCheck
  RetryCheck -->|"Yes (Backoff)"| FallbackYtDlp
  RetryCheck -->|"No"| MarkFailed
  CacheImg --> RunTagging
  RunTagging --> SaveIndex
  SaveIndex --> DoneReady

  style StartJob fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style DoneReady fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style MarkFailed fill:#ffe0b2,stroke:#e65100,stroke-width:2px
  style FallbackYtDlp fill:#ffe0b2,stroke:#e65100,stroke-width:2px
  style RunTagging fill:#f3e5f5,stroke:#6a1b9a,stroke-width:2px
  style SaveIndex fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style CacheImg fill:#e0f2f1,stroke:#00695c,stroke-width:2px
```

### Walkthrough of Ingestion Decisions & Fallbacks
- **Duplicate Check:** If you share a TikTok link you already saved 2 months ago, the worker skips redundant scraping, bumps the card to the top of your feed, and merges any new user note.
- **2-Tier Scraping Fallback:** Starts with fast oEmbed/OpenGraph (< 500ms). If TikTok/Instagram returns sparse metadata, it falls back to `yt-dlp` / Jina Reader with up to 3 exponential-backoff retries.
- **Graceful Degradation:** Even if a link is private or deleted after 3 retries, the link is never lost—it is saved with `processing_status = failed` so you can still open the URL or tap "Retry" in the UI.

---

## 3. Detailed Hybrid Search & Ranking Flowchart

This diagram shows how a search query like `restaurant seafood kuningan` is parsed, executed across 4 parallel index paths, and fused into a single ranked list.

```mermaid
flowchart LR
  UserQuery(["Search Input:<br/>restaurant seafood kuningan"])

  subgraph PARSE["1. Query Preprocessing"]
    Tokenize["Normalize & Tokenize<br/>['restaurant', 'seafood', 'kuningan']"]
    EmbedQuery["Compute Query Vector<br/>text-embedding-004 / BGE-M3"]
  end

  subgraph RETRIEVE["2. Parallel PostgreSQL Index Retrieval"]
    ExactTags["Path A: Exact Tag Match<br/>tags.name IN tokens (Weight 1.0)"]
    FullText["Path B: Weighted Full-Text Search<br/>search_vector @@ tsquery (Weight 0.8)"]
    FuzzyTrgm["Path C: Trigram Typo Match<br/>pg_trgm similarity > 0.35 (Weight 0.5)"]
    VectorSim["Path D: Semantic Vector Search<br/>pgvector HNSW cosine (Weight 0.6)"]
  end

  subgraph RANK["3. Score Fusion & UI Render"]
    Fusion["Reciprocal Rank & Score Fusion<br/>Boost links matching ALL 3 keywords"]
    RenderUI(["Return Top 20 Cards<br/>Highlight Matched Tags"])
  end

  UserQuery --> Tokenize
  UserQuery --> EmbedQuery
  Tokenize --> ExactTags
  Tokenize --> FullText
  Tokenize --> FuzzyTrgm
  EmbedQuery --> VectorSim
  ExactTags --> Fusion
  FullText --> Fusion
  FuzzyTrgm --> Fusion
  VectorSim --> Fusion
  Fusion --> RenderUI

  style UserQuery fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style RenderUI fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style PARSE fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style RETRIEVE fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style RANK fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style ExactTags fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style FullText fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style FuzzyTrgm fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style VectorSim fill:#f3e5f5,stroke:#6a1b9a,stroke-width:2px
  style Fusion fill:#fff9c4,stroke:#f9a825,stroke-width:2px
```

### Walkthrough of the Search & Ranking Flow
1. **Query Preprocessing:** The input string `"restaurant seafood kuningan"` is split into normalized tokens for lexical matching and simultaneously converted into a vector embedding for semantic matching.
2. **4-Path Parallel Retrieval inside PostgreSQL:**
   - **Path A (Exact Tags):** Scores links that have `#restaurant`, `#seafood`, and `#kuningan` in `link_tags`.
   - **Path B (Full-Text Search):** Scans the weighted `search_vector` (Title + Summary + Raw Caption + Transcript).
   - **Path C (Fuzzy Trigrams):** Handles misspellings like `restoran seafod kunigan`.
   - **Path D (Vector Similarity):** Finds conceptually matching links even if phrased differently (e.g., *"makan malam ikan bakar jaksel"*).
3. **Score Fusion:** Links matching multiple tokens across exact tags and caption text receive the highest combined score and render on screen in under 100ms with matched tags highlighted.
