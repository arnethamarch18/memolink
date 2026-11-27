# 01 — Product Requirements & UI/UX Design (App X)

- **Owner:** Dian (Product Owner & UI/UX Designer)
- **Target Go-Live:** Thursday, December 24, 2026
- **Product Vision:** Zero-friction link saving from social platforms (TikTok, Instagram, YouTube, Web) with instant natural-language and keyword recall.

---

## 1. Problem Statement & Core Use Case

Users discover valuable places, restaurants, tutorials, and products on TikTok and Instagram every day. However:
1. Social platforms trap saved posts inside siloed "Saved" tabs with poor search functionality.
2. Shared links (e.g., `https://vt.tiktok.com/ZS8...`) contain no readable text in the URL itself.
3. Users do not want to manually type 5 tags every time they save a link.

### Reference Use Case
> **Input:** The user watches a TikTok review of a seafood restaurant in Kuningan, Jakarta, taps **Share -> App X**, and closes their phone.
> **Output:** Weeks later, the user opens **App X**, taps the search bar, and types `restaurant`, `seafood`, or `kuningan`. The exact TikTok card surfaces immediately with a 1-tap button to open it back in TikTok.

---

## 2. User Journey Diagram Flow

The diagram below illustrates the two primary user flows owned by Dian: **1-Second Capture** (via OS Share Sheet) and **3-Second Recall** (via Instant Search).

```mermaid
flowchart LR
  StartShare(["User on TikTok / IG"])

  subgraph CAPTURE["1. Capture Flow (OS Share Sheet)"]
    TapShare["Tap Share to App X"]
    ToastUI["Bottom-Sheet Toast UI<br/>Auto-saves in < 800ms"]
    NoteOpt{"Add Quick Note?"}
    SaveNote["Attach User Note / Tag"]
  end

  subgraph RECALL["2. Recall Flow (App X Main UI)"]
    OpenApp["Open App X Home Feed"]
    SearchInput["Tap Search & Type Keywords<br/>e.g. restaurant seafood kuningan"]
    CardGrid["View Ranked Visual Cards<br/>Highlighted Tags & Thumbnail"]
    DetailDrawer["Open Card Detail Drawer<br/>Caption · Location · Tags"]
  end

  DeepLink(["Open Directly in TikTok / IG"])

  StartShare -->|"OS Share Intent"| TapShare
  TapShare --> ToastUI
  ToastUI --> NoteOpt
  NoteOpt -->|"Yes"| SaveNote
  NoteOpt -->|"No (2s Auto-Dismiss)"| OpenApp
  SaveNote --> OpenApp
  OpenApp --> SearchInput
  SearchInput -->|"150ms Debounce"| CardGrid
  CardGrid -->|"Tap Card"| DetailDrawer
  DetailDrawer -->|"Tap CTA Button"| DeepLink

  style StartShare fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style DeepLink fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
  style CAPTURE fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style RECALL fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
  style ToastUI fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style SearchInput fill:#fff9c4,stroke:#f9a825,stroke-width:2px
  style CardGrid fill:#e0f2f1,stroke:#00695c,stroke-width:2px
  style DetailDrawer fill:#e0f2f1,stroke:#00695c,stroke-width:2px
```

### Walkthrough of the User Journey
1. **Capture Flow:** From TikTok or Instagram, the user selects **App X** in the system share sheet. A bottom-sheet toast confirms the link is queued in under 800ms. If the user does nothing, it auto-dismisses after 2 seconds so they can keep scrolling TikTok.
2. **Recall Flow:** When the user opens App X, they land directly on the visual card feed with a prominent top search bar. Typing `restaurant seafood kuningan` filters cards in real time (< 150ms), highlighting matched tags (`#restaurant`, `#seafood`, `#kuningan`). Tapping a card opens the detail drawer with a deep-link button back to the native social app.

---

## 3. Functional Requirements & Priority Matrix

| ID | Feature | Description | Priority | Owner |
| :--- | :--- | :--- | :---: | :--- |
| **FR-01** | **OS Share Sheet Capture** | Receive shared links directly from TikTok, Instagram, YouTube, X, and browsers without opening the full app. | **P0 (MVP)** | Reza / Dian |
| **FR-02** | **Quick Note / Tag on Save** | Optional input in the share toast allowing the user to type a custom note or tag before auto-dismiss. | **P1 (MVP)** | Dian / Reza |
| **FR-03** | **Automated Tagging & Metadata** | Automatically extract thumbnail, title, caption keywords, `#hashtags`, location (`Kuningan`), and category (`Restaurant`, `Seafood`). | **P0 (MVP)** | Arnetha |
| **FR-04** | **Instant Keyword Search** | Type-ahead search bar matching tags, title, location, caption keywords, and bilingual synonyms (ID/EN). | **P0 (MVP)** | Reza / Arnetha |
| **FR-05** | **Category & Platform Filters** | Horizontal filter pills (`All`, `Food & Places`, `Travel`, `Shopping`, `Tech`, `TikTok`, `Instagram`). | **P0 (MVP)** | Dian / Reza |
| **FR-06** | **Visual Masonry Card Feed** | Display saved links with cached thumbnail, platform badge, clean title, and top 3–4 keyword tags. | **P0 (MVP)** | Dian / Reza |
| **FR-07** | **Detail Drawer & Tag Editor** | Bottom drawer displaying full raw caption, AI summary, extracted location, manual `+ / x` tag editing, and "Open Original App" CTA. | **P0 (MVP)** | Dian / Reza |
| **FR-08** | **Processing & Error States** | Show skeleton badge (`"Extracting tags..."`) while pipeline runs, and retry button if scraping fails. | **P1 (MVP)** | Dian / Reza |

---

## 4. Screen-by-Screen UI/UX Specifications (Figma Deliverables)

### Screen 1: Native Share Sheet Overlay (Toast)
- **Layout:** Compact bottom sheet (30% screen height) with rounded top corners (`24px`).
- **Elements:**
  - Status header: Green checkmark icon + `"Saved to App X"`.
  - Optional input pill: `"+ Add note or tag (optional)"`.
  - Auto-dismiss progress bar (2.0 seconds unless user taps the input field).

### Screen 2: Home Feed & Search Screen
- **Top Sticky Header:**
  - Search Bar (`"Search keywords: seafood, kuningan, restaurant..."`) with clear (`X`) button.
  - Horizontal scrollable Filter Chips:
    - Categories: `All`, `🍽️ Food & Places`, `✈️ Travel`, `🛍️ Shopping`, `💻 Tech`, `💡 Inspiration`
    - Platforms: `🎵 TikTok`, `📸 Instagram`, `▶️ YouTube`, `🌐 Web`
- **Card Component (2-Column Grid or Vertical Feed):**
  - **Thumbnail:** 4:5 or 16:9 cached cover image with dark gradient bottom overlay.
  - **Platform Badge:** Top-right floating pill (`TikTok` / `IG`).
  - **Title:** 2-line max clamped clean title (e.g., *"Layar Seafood Pesanggrahan / Kuningan"*).
  - **Tag Chips:** Up to 4 pill badges (`#restaurant`, `#seafood`, `#kuningan`, `#jaksel`).

### Screen 3: Search Results State
- **Behavior:** Triggers after 150ms debounce once the user types >= 2 characters.
- **Visual Feedback:** Matching tags on each card are highlighted in accent color; matching words in the caption snippet are bolded.
- **Empty Search State:** Illustration + `"No saved links match 'xyz'. Try broader keywords."`

### Screen 4: Card Detail & Tag Edit Drawer
- **Header:** Thumbnail preview + Platform icon + Author handle (`@creator`).
- **Primary CTA:** Full-width button `"Open in TikTok ↗"` (uses native deep link).
- **Tags Section:** All extracted tags displayed as interactive pills. Tapping `x` removes a tag; tapping `+ Add Tag` lets the user add custom keywords.
- **Details Section:**
  - Extracted Location (e.g., `📍 Kuningan, Jakarta Selatan`).
  - Full original caption & hashtags (collapsible).

---

## 5. Product Acceptance Criteria (Definition of Done)

- [ ] Sharing a TikTok URL from the TikTok app takes **<= 2 taps** and confirms save in **< 800ms**.
- [ ] A link with an Indonesian food review in Kuningan is searchable via any of: `restaurant`, `restoran`, `seafood`, `kuningan`, or `jakarta selatan`.
- [ ] Thumbnails still load properly 7+ days after saving (verified stored in our own cloud storage bucket, not expiring TikTok CDN links).
- [ ] Search results render in **< 150ms** on a database of 1,000+ saved links.
