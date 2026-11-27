# 04 — Project Timeline, Sprint Schedule & Action Items (App X)

- **Project Start Date:** Friday, November 27, 2026
- **Target Go-Live Date:** Thursday, December 24, 2026 (4 Weeks / 28 Calendar Days)
- **Team Members:**
  - **Dian:** Product Owner & UI/UX Designer
  - **Reza:** App & Full-Stack Developer
  - **Arnetha:** Project Manager, Data Pipeline Engineer & QA Lead

---

## 1. End-to-End Delivery Gantt Diagram

```mermaid
gantt
  title App X Delivery Roadmap (Nov 27 - Dec 24, 2026)
  dateFormat  YYYY-MM-DD
  axisFormat  %b %d

  section Sprint 1 (Foundation)
  PRD & Figma Core Screens (Dian)           :done,    s1_ui,   2026-11-27, 7d
  Repo, CI/CD & Postgres Schema (Reza)      :active,  s1_dev,  2026-11-27, 7d
  Scraper & Tagging Prototype (Arnetha)     :active,  s1_data, 2026-11-27, 7d
  Milestone 1: Design & Scraper Sign-off    :milestone, m1,    after s1_ui s1_dev s1_data, 0d

  section Sprint 2 (Core Build)
  Secondary UI & States in Figma (Dian)     :         s2_ui,   after m1, 7d
  Ingestion API, Worker & Home Feed (Reza)  :crit,    s2_dev,  after m1, 7d
  Regex + Gemini Tagging Pipeline (Arnetha) :crit,    s2_data, after m1, 7d
  Milestone 2: End-to-End Link Ingestion    :milestone, m2,    after s2_dev s2_data, 0d

  section Sprint 3 (Search & Share)
  UX Acceptance & Highlight Specs (Dian)    :         s3_ui,   after m2, 7d
  OS Share Sheet & Hybrid Search UI (Reza)  :crit,    s3_dev,  after m2, 7d
  50-Link Benchmark & Search Tuning (Arnetha):crit,   s3_data, after m2, 7d
  Milestone 3: Feature Freeze               :milestone, m3,    after s3_dev s3_data, 0d

  section Sprint 4 (QA & Launch)
  Full Team Bug Bash & UI Polish            :crit,    s4_qa,   after m3, 4d
  Production Deploy & Smoke Tests           :crit,    s4_dep,  after s4_qa, 2d
  GO-LIVE LAUNCH (Dec 24)                   :milestone, m4,    after s4_dep, 0d
```

### Walkthrough of the Delivery Schedule
- **Sprint 1 (Nov 27 – Dec 3):** Parallel kickoff where Dian designs the core Figma screens, Reza sets up the database and app shell, and Arnetha proves out the TikTok/IG link scraper and Gemini tagging script.
- **Sprint 2 (Dec 4 – Dec 10):** Reza and Arnetha integrate the scraping/tagging worker into `POST /api/links`, cache thumbnails in cloud storage, and render saved cards on the Home screen.
- **Sprint 3 (Dec 11 – Dec 17):** Reza implements the OS Share Extension and Hybrid Search bar while Arnetha tunes search ranking against the 50-link Golden Dataset. **Feature Freeze hits on Dec 17.**
- **Sprint 4 (Dec 18 – Dec 24):** Dedicated to end-to-end QA testing, bug fixes, UI polish sign-off by Dian, and production deployment for the **Dec 24 Go-Live**.

---

## 2. Master Milestone Tracker Table

| Sprint | Date Range | Milestone Gate | Key Deliverable | Sign-Off Owner | Status |
| :---: | :--- | :--- | :--- | :---: | :---: |
| **Sprint 1** | Nov 27 – Dec 3 | **M1: Foundation Ready** | Figma Core UI complete + Postgres DB live + Scraper CLI extracts tags from TikTok link | Dian & Arnetha | `[ ] Todo` |
| **Sprint 2** | Dec 4 – Dec 10 | **M2: Ingestion Live** | `POST /api/links` saves link, runs async tagging, caches thumbnail, shows card in app | Reza & Arnetha | `[ ] Todo` |
| **Sprint 3** | Dec 11 – Dec 17 | **M3: Feature Freeze** | Share directly from TikTok/IG + Search `restaurant seafood kuningan` returns top match | All Team | `[ ] Todo` |
| **Sprint 4** | Dec 18 – Dec 24 | **M4: Production Go-Live** | Zero P0/P1 bugs, <150ms search speed, passed 50-link QA benchmark, live on user device | Dian & Arnetha | `[ ] Todo` |

---

## 3. Trackable Action Items by Sprint & Owner

### Sprint 1: Foundation, UI Design & Pipeline Prototype (`Nov 27 – Dec 3, 2026`)

| ID | Owner | Task / Action Item | Deliverable / Acceptance Criteria | Due Date | Status |
| :---: | :---: | :--- | :--- | :---: | :---: |
| **S1-01** | **Dian** | Lock MVP Product Requirements & Category Taxonomy | Approved `01-product-requirements-and-ux.md` | Nov 28 | `[ ]` |
| **S1-02** | **Dian** | Create low-fidelity wireframes for Share Toast, Home Feed, Search, and Detail Drawer | Wireframe flow in Figma | Nov 29 | `[ ]` |
| **S1-03** | **Dian** | Design High-Fidelity Figma UI (Cards, Search Bar, Filter Pills, Typography, Colors) | Figma Dev-Ready Component Library | Dec 3 | `[ ]` |
| **S1-04** | **Reza** | Initialize Monorepo (`mobile`, `api`, `db`), TypeScript config, and GitHub Actions CI | Repo live with passing lint/typecheck CI | Nov 29 | `[ ]` |
| **S1-05** | **Reza** | Provision Supabase project (PostgreSQL + Storage Bucket) and run SQL schema migrations | `links`, `tags`, `link_tags` tables + GIN/HNSW indexes created | Dec 1 | `[ ]` |
| **S1-06** | **Reza** | Scaffold Mobile/PWA App navigation shell and theme tokens matching Dian's Figma | Base app running on simulator & device | Dec 3 | `[ ]` |
| **S1-07** | **Arnetha** | Set up Project Tracker board, daily 15-min standup schedule, and risk log | Shared tracking board live | Nov 28 | `[ ]` |
| **S1-08** | **Arnetha** | Collect 30 real TikTok/IG/Web links (including Kuningan seafood & Jakarta food spots) | Raw test URL spreadsheet | Nov 30 | `[ ]` |
| **S1-09** | **Arnetha** | Build standalone URL Unfurler + oEmbed / `yt-dlp` caption & thumbnail extractor script | Script outputs JSON metadata from raw TikTok short link | Dec 3 | `[ ]` |

---

### Sprint 2: Core Backend, Tagging Pipeline & Home Feed (`Dec 4 – Dec 10, 2026`)

| ID | Owner | Task / Action Item | Deliverable / Acceptance Criteria | Due Date | Status |
| :---: | :---: | :--- | :--- | :---: | :---: |
| **S2-01** | **Dian** | Design Empty States, Loading Skeleton Cards, Failed Link Retry UI, and App Icon | Complete edge-case screens in Figma | Dec 6 | `[ ]` |
| **S2-02** | **Dian** | Design Card Detail Drawer & Manual Tag Editor modal (`+ Add Tag` / `x Remove`) | Detail & Tag Edit specs handed to Reza | Dec 8 | `[ ]` |
| **S2-03** | **Dian** | Conduct Mid-Sprint UI review on Reza's Home Feed implementation | UI review feedback checklist | Dec 10 | `[ ]` |
| **S2-04** | **Reza** | Build `POST /api/v1/links` and `GET /api/v1/links` endpoints + duplicate link detection | API responds in < 300ms and queues job | Dec 6 | `[ ]` |
| **S2-05** | **Reza** | Implement Async Worker job integrating Arnetha's scraper + thumbnail bucket uploader | Thumbnails permanently cached in storage bucket | Dec 8 | `[ ]` |
| **S2-06** | **Reza** | Build Home Screen Masonry Card Grid, Category Filter Pills, and Card Detail Drawer | App displays real saved links from database | Dec 10 | `[ ]` |
| **S2-07** | **Arnetha** | Build Layer 1 (Regex `#hashtag` & caption keyword tokenizer) + Layer 2 (`Gemini 2.5 Flash` prompt) | Returns structured JSON with bilingual ID/EN tags & location | Dec 7 | `[ ]` |
| **S2-08** | **Arnetha** | Test Google Search Grounding for restaurant/venue links where caption lacks neighborhood | Venue name accurately resolves neighborhood (e.g., `Kuningan`) | Dec 9 | `[ ]` |
| **S2-09** | **Arnetha** | Write pipeline error-handling tests (private videos, deleted links, rate limits) | Worker handles errors gracefully with `status = failed` | Dec 10 | `[ ]` |

---

### Sprint 3: OS Share Sheet & Hybrid Search Engine (`Dec 11 – Dec 17, 2026`)

| ID | Owner | Task / Action Item | Deliverable / Acceptance Criteria | Due Date | Status |
| :---: | :---: | :--- | :--- | :---: | :---: |
| **S3-01** | **Dian** | Finalize Share Sheet Toast UI specs and Search Keyword Highlighting micro-interactions | Figma prototype for Share & Search highlight | Dec 13 | `[ ]` |
| **S3-02** | **Dian** | Run Product Owner Acceptance Review across all MVP user stories (`FR-01` to `FR-08`) | Signed-off PO Acceptance Checklist | Dec 17 | `[ ]` |
| **S3-03** | **Reza** | Implement OS Share Sheet Extension (`expo-share-intent` + iOS Shortcut / PWA fallback) | Sharing from TikTok/IG opens App X toast and saves link | Dec 14 | `[ ]` |
| **S3-04** | **Reza** | Build PostgreSQL Hybrid Search query (`tsvector` + exact tag match + `pg_trgm` + `pgvector`) | `GET /api/v1/links/search` returns ranked results in < 100ms | Dec 15 | `[ ]` |
| **S3-05** | **Reza** | Connect debounced Search Bar UI, tag highlighting, manual tag editing, and TikTok deep-linking | Full Feature-Complete App build | Dec 17 | `[ ]` |
| **S3-06** | **Arnetha** | Expand Golden Test Dataset to 50 real links with expected search keyword queries | 50-Link QA Benchmark table ready | Dec 13 | `[ ]` |
| **S3-07** | **Arnetha** | Benchmark search accuracy & tune PostgreSQL ranking weights (Weight A/B/C + Trigram threshold) | >= 90% of test queries return target link in Top 3 results | Dec 16 | `[ ]` |
| **S3-08** | **Arnetha** | Enforce **Feature Freeze Gate** at end of day Dec 17 | Scope locked for Sprint 4 QA | Dec 17 | `[ ]` |

---

### Sprint 4: QA Bug Bash, Polish & Go-Live (`Dec 18 – Dec 24, 2026`)

| ID | Owner | Task / Action Item | Deliverable / Acceptance Criteria | Due Date | Status |
| :---: | :---: | :--- | :--- | :---: | :---: |
| **S4-01** | **Arnetha** | Execute full end-to-end QA test suite (Share flow, Tag accuracy, Search speed, Offline/Error states) | Complete QA Execution Report & Bug Tickets | Dec 19 | `[ ]` |
| **S4-02** | **Reza** | Fix all P0/P1 bugs identified during QA Bug Bash & optimize image caching / query latency | Zero open P0/P1 defects | Dec 21 | `[ ]` |
| **S4-03** | **Dian** | Final UI/UX Polish review (animations, spacing, dark/light contrast, loading skeletons) | Design QA Sign-Off | Dec 21 | `[ ]` |
| **S4-04** | **Reza** | Deploy final Production Backend, Database backups, and Release Mobile Build | Production environment live & monitored | Dec 22 | `[ ]` |
| **S4-05** | **Arnetha** | Execute Production Smoke Test with live TikTok & Instagram links | Production Smoke Test Passed | Dec 23 | `[ ]` |
| **S4-06** | **All Team** | **Official Go-Live & Launch Celebration** | **App X Live in Daily Use** | **Dec 24** | `[ ]` |
