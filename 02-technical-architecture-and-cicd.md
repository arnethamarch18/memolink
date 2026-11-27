# 02 — Technical Architecture, API Specs & CI/CD (App X)

- **Owner:** Reza (Full-Stack & App Developer)
- **Target Go-Live:** Thursday, December 24, 2026
- **Architecture Pattern:** Mobile/PWA Client + Low-Latency Ingestion API + Async Background Enrichment Worker + PostgreSQL Hybrid Search (`tsvector` + `pg_trgm` + `pgvector`).

---

## 1. High-Level System Architecture Diagram Flow

The diagram below shows how the mobile client, API layer, background worker, database, and external AI/scraping dependencies connect.

```mermaid
flowchart TD
  ClientApp["App X Client<br/>React Native Expo / PWA + Share Extension"]

  subgraph SERVING["Main Serving & Ingestion Stack"]
    ApiGateway["Backend API Service<br/>Next.js API / Fastify"]
    JobQueue["Async Job Queue<br/>Inngest / Trigger.dev"]
    WorkerPod["Scraper & Indexing Worker<br/>Unfurl · Caption · AI Tags"]
    PostgresDB[("PostgreSQL Database<br/>tsvector · pg_trgm · pgvector")]
    BlobStore[("Thumbnail Storage Bucket<br/>Supabase Storage / R2")]
  end

  subgraph EXTERNAL["Surrounding External Systems"]
    SocialPlatforms["Social Platforms<br/>TikTok · IG · YouTube oEmbed"]
    GeminiAPI["Gemini 2.5 Flash API<br/>JSON Tagging + Search Grounding"]
  end

  ClientApp -->|"1. POST /api/links (url)"| ApiGateway
  ClientApp -->|"2. GET /api/links/search?q="| ApiGateway
  ApiGateway -->|"Insert pending row & query FTS"| PostgresDB
  ApiGateway -.->|"Enqueue link.saved"| JobQueue
  JobQueue -.->|"Trigger worker"| WorkerPod
  WorkerPod -->|"Fetch metadata & media"| SocialPlatforms
  WorkerPod -->|"Cache thumbnail image"| BlobStore
  WorkerPod -->|"Extract tags & entities"| GeminiAPI
  WorkerPod -->|"Update tags & search_vector"| PostgresDB

  style ClientApp fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style SERVING fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style EXTERNAL fill:#fff3e0,stroke:#e65100,stroke-width:1px,stroke-dasharray: 5 5
  style ApiGateway fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style JobQueue fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style WorkerPod fill:#f3e5f5,stroke:#6a1b9a,stroke-width:2px
  style PostgresDB fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style BlobStore fill:#e0f2f1,stroke:#00695c,stroke-width:2px
```

### Walkthrough of the System Architecture
1. **Fast Write Path (`POST /api/links`):** The client sends the shared URL to `ApiGateway`. The API validates the URL, inserts a `pending` record in `PostgresDB`, pushes an event to `JobQueue`, and responds `201 Created` in under 300ms so the mobile share sheet closes immediately.
2. **Async Processing Path (`WorkerPod`):** The background worker resolves short links (`vt.tiktok.com`), scrapes caption/title metadata from `SocialPlatforms`, uploads the thumbnail permanently to `BlobStore`, calls `GeminiAPI` for structured bilingual tags, and writes the final search index to `PostgresDB`.
3. **Fast Read Path (`GET /api/links/search`):** Search requests hit `ApiGateway` and execute a single indexed PostgreSQL hybrid query returning ranked cards in under 100ms.

---

## 2. Technology Stack Decisions

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Frontend Client** | **React Native (Expo)** + `expo-share-intent` *(or Next.js PWA + iOS Shortcut fallback)* | Provides native iOS/Android Share Sheet extension plus smooth 60fps card feed. |
| **Backend API** | **Next.js App Router API (TypeScript)** or **Node.js Fastify** | Type-safe REST endpoints, easy deployment, shares types with frontend. |
| **Database & Storage** | **Supabase (PostgreSQL 16 + Storage Bucket)** | Built-in `tsvector` Full-Text Search, `pg_trgm` fuzzy search, `pgvector`, and S3-compatible image storage. |
| **Async Background Queue** | **Inngest** or **Trigger.dev** | Serverless background retries, concurrency control, and step-by-step logging without managing Redis clusters. |
| **Link Scraper Engine** | **oEmbed API + OpenGraph + `yt-dlp` / Jina Reader** | Layered scraping ensures fast metadata capture and resilient fallback when captions are hidden. |
| **AI Tagging & Embedding** | **Gemini 2.5 Flash** + **`text-embedding-004` (or `BAAI/bge-m3`)** | Best multimodal support, built-in Google Search grounding for venue locations, and strict JSON schema outputs. |

---

## 3. REST API Contract Specification

### 3.1 Save Shared Link
- **Endpoint:** `POST /api/v1/links`
- **Request Payload:**
  ```json
  {
    "url": "https://vt.tiktok.com/ZS8xxxxxx/",
    "user_note": "Seafood dinner spot"
  }
  ```
- **Response (`201 Created` - < 300ms):**
  ```json
  {
    "id": "b3d7a1c2-98f1-4a02-b823-982371928371",
    "original_url": "https://vt.tiktok.com/ZS8xxxxxx/",
    "processing_status": "pending",
    "created_at": "2026-12-05T12:30:00Z"
  }
  ```

### 3.2 Instant Keyword & Semantic Search
- **Endpoint:** `GET /api/v1/links/search?q=restaurant+seafood+kuningan&category=all&platform=all&limit=20`
- **Response (`200 OK` - < 100ms):**
  ```json
  {
    "query": "restaurant seafood kuningan",
    "total": 1,
    "results": [
      {
        "id": "b3d7a1c2-98f1-4a02-b823-982371928371",
        "title": "Layar Seafood Pesanggrahan / Kuningan",
        "canonical_url": "https://www.tiktok.com/@jakartafood/video/739182739182",
        "platform": "tiktok",
        "thumbnail_url": "https://storage.appx.id/thumbnails/b3d7a1c2.jpg",
        "category": "food_and_places",
        "location": "Kuningan, Jakarta Selatan",
        "tags": ["restaurant", "seafood", "kuningan", "jakarta selatan", "kepiting"],
        "matched_tags": ["restaurant", "seafood", "kuningan"],
        "score": 0.98
      }
    ]
  }
  ```

### 3.3 Manual Tag Update
- **Endpoint:** `PATCH /api/v1/links/:id/tags`
- **Request Payload:**
  ```json
  {
    "add_tags": ["date night", "family dinner"],
    "remove_tags": ["pesanggrahan"]
  }
  ```

---

## 4. CI/CD Pipeline Diagram Flow

The diagram below outlines the automated Continuous Integration and Continuous Deployment pipeline managed by Reza.

```mermaid
flowchart LR
  GitPush(["Git Push / PR"])

  subgraph CI["GitHub Actions CI"]
    LintType["ESLint & TypeScript<br/>tsc --noEmit"]
    UnitTests["Vitest Unit & Scraper Tests<br/>Mock TikTok/IG Payloads"]
    CheckPass{"CI Passed?"}
  end

  subgraph CD["Automated Deployment (main branch)"]
    DbMigrate["Supabase DB Migration<br/>SQL Schema & Indexes"]
    DeployBackend["Deploy API & Workers<br/>Vercel / Trigger.dev"]
    DeployMobile["Expo EAS Update / Build<br/>OTA & TestFlight"]
  end

  FailAlert["Slack / GitHub PR Failure Alert"]

  GitPush --> LintType
  LintType --> UnitTests
  UnitTests --> CheckPass
  CheckPass -->|"No"| FailAlert
  CheckPass -->|"Yes (Merged to main)"| DbMigrate
  DbMigrate --> DeployBackend
  DeployBackend --> DeployMobile

  style GitPush fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style CI fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style CD fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style LintType fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style UnitTests fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style DbMigrate fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style DeployBackend fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style DeployMobile fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style FailAlert fill:#ffe0b2,stroke:#e65100,stroke-width:2px
```

### Walkthrough of CI/CD Pipeline
1. **Pull Request Gate (CI):** Every push triggers linting, strict TypeScript typechecking, and Vitest unit tests against saved mock payloads from TikTok, Instagram, and YouTube.
2. **Main Branch Release (CD):** Merging to `main` first runs `supabase db push` to apply any SQL migrations or index updates, then deploys the backend API and worker functions, and finally triggers an **Expo EAS OTA Update** so testers (Dian and Arnetha) receive UI updates immediately on their phones.

---

## 5. Technical Checklist for Reza

- [ ] Configure monorepo structure (`apps/mobile`, `apps/api`, `packages/db`, `packages/scraper`).
- [ ] Set up Supabase PostgreSQL with `pg_trgm` and `vector` extensions enabled.
- [ ] Build thumbnail downloader & uploader so TikTok/IG image links are cached permanently.
- [ ] Configure Native Share Extension (`expo-share-intent`) + iOS Shortcut webhook fallback.
- [ ] Set up GitHub Actions CI workflow and staging environment by end of Sprint 1.
