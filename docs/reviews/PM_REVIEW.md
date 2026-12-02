# Memolink Enhancement & Remediation Requirements

## Project Manager Review — Proposed Requirements Baseline

| Field | Value |
|---|---|
| Product | Memolink PWA |
| Live prototype | https://memo-link.netlify.app/ |
| Repository | https://github.com/arnethamarch18/memolink |
| Reviewed branch | `web-h5-latest` |
| Reviewed commit | `bb4ff80` |
| Review date | 2 December 2026 |
| Document status | Proposed for stakeholder approval |
| Author | Project Management Review |

---

## 1. Executive Summary

Memolink has a strong MVP foundation: a clean responsive interface, local-first storage, folders, search, filtering, sorting, backup/import, and basic PWA support.

However, the product is **not ready for public release** because the core user journey is incomplete and several data-integrity issues exist.

The most critical findings are:

1. Saved links cannot be opened.
2. Desktop users cannot add links after onboarding.
3. Android Share Target fails when the IndexedDB database reaches version 2.
4. Incoming shares can overwrite an existing edited link.
5. The share queue has race conditions.
6. The repository default branch does not match the deployed product.
7. First-visit offline support is unreliable.
8. There are no automated tests or CI quality gates.

**Recommendation:** complete all P0 and P1 requirements before public launch. P2 enhancements should follow after a stable private beta.

---

## 2. Product Vision

> Memolink is a private, fast, and reliable personal link memory that helps users save, organize, and retrieve useful links across devices and platforms.

### 2.1 Product Objectives

1. Complete the core loop: **Save → Organize → Find → Open**.
2. Provide a consistent experience on desktop, Android, and iPhone.
3. Protect user data from loss, duplication, and accidental overwrite.
4. Make PWA behavior reliable, including offline use and Android sharing.
5. Establish a secure, private, and transparent data model.
6. Create a maintainable codebase with automated testing and release controls.
7. Remove ambiguity between the legacy Python prototype and the production PWA.

---

## 3. Scope

### 3.1 In Scope

- React/Vite PWA on branch `web-h5-latest`
- Core link CRUD and Open Link behavior
- Desktop, tablet, and mobile responsive behavior
- Folders and link organization
- Search, filtering, and sorting
- JSON backup and restore
- IndexedDB data integrity and migration
- Service worker and offline behavior
- Android Web Share Target
- Privacy and third-party metadata handling
- Accessibility
- Security headers
- Automated testing and CI
- Netlify deployment configuration
- Documentation and release management

### 3.2 Out of Scope for the Current Release

- Cloud accounts and synchronization
- Native iOS application
- Browser extension
- AI-generated tagging or summarization
- Team/shared collections
- Payments or subscription billing
- Full-text indexing of website content

---

## 4. Assumptions

1. The current release remains a **local-first PWA**.
2. React/Vite is the canonical production stack.
3. Netlify remains the production hosting provider.
4. IndexedDB remains the primary client-side database.
5. The Python/Flet application is legacy and will be archived or clearly separated.
6. No backend is required for the current remediation release.
7. Physical Android device testing is available before launch.

---

## 5. Priority Definitions

| Priority | Meaning |
|---|---|
| **P0** | Release blocker. Core functionality is broken or unsafe. |
| **P1** | Required before public beta or launch. Reliability, security, privacy, or quality risk. |
| **P2** | Post-MVP enhancement. Improves usability, scale, or market fit. |

---

## 6. Current-State Findings

| Area | Finding | Priority | Business Impact |
|---|---|---:|---|
| Core flow | Saved links cannot be opened | P0 | Product’s main purpose is incomplete |
| Desktop UX | No Add Link control after onboarding | P0 | Desktop users cannot build their collection |
| Android sharing | Service worker opens DB v1 while app uses v2 | P0 | Share Target fails |
| Data integrity | Incoming share can overwrite an edited link | P0 | Potential user data loss |
| Data integrity | Share queue is not atomic | P0 | Shared drafts can be lost |
| Release management | Default branch contains old Python app | P0 | Contributors and deployers can work on wrong code |
| Offline | Hashed assets are not reliably precached | P1 | Offline promise is unreliable |
| Duplicate handling | Duplicate check is non-atomic and exact-string only | P1 | Duplicate links can be created |
| Save UX | Metadata request can delay save without feedback | P1 | App appears frozen |
| Metadata | Title is not editable; URL edits retain stale metadata | P1 | Incorrect card information |
| Privacy | Full URLs are sent to third-party services | P1 | Private links may be disclosed |
| Data safety | No persistent-storage request or backup reminder | P1 | Browser eviction may delete data |
| Testing | No automated tests or CI | P1 | Regressions are likely |
| Security | Missing CSP, Referrer-Policy, and nosniff headers | P1 | Reduced browser security |
| Accessibility | Dialogs lack focus trapping and Escape handling | P1 | Keyboard users cannot operate reliably |
| Scale | All links are rendered without pagination | P2 | Performance degrades with large collections |

---

## 7. Functional Requirements

### 7.1 P0 Requirements

#### FR-001: Open Saved Link

**User story:**
As a user, I want to open a saved link so that I can return to the original content.

**Requirements:**

- The system shall allow users to open a saved link from both grid and list views.
- The system shall provide an explicit **Open** action in the card overflow menu.
- The card title or thumbnail shall be clickable.
- External links shall open in a new tab/window.
- External links shall use `rel="noopener noreferrer"`.
- The card shall display the destination domain clearly.

**Acceptance criteria:**

1. Given a saved link, when the user clicks the card title, then the destination opens in a new tab.
2. Given a saved link, when the user selects **Open** from the overflow menu, then the destination opens.
3. The behavior is identical in grid and list views.
4. Keyboard users can activate the link using Enter.
5. Screen readers announce the link with a meaningful name.

**Evidence:** `src/main.jsx:403–469`

---

#### FR-002: Persistent Add Link Control on Desktop

**User story:**
As a desktop user, I want a visible Add Link button so that I can save links after onboarding.

**Requirements:**

- The system shall display an **Add Link** button on desktop widths.
- The system shall retain the mobile floating action button.
- The empty state shall include an inline **Add your first link** CTA.
- The Add Link control shall be available regardless of whether the collection is empty.

**Acceptance criteria:**

1. At viewport widths of 1280px, 1024px, 768px, 390px, and 360px, an Add Link control is visible.
2. After skipping onboarding, a desktop user can add a link.
3. After adding one link, the user can add another link.
4. The empty-state CTA opens the same Add Link form as the header/FAB.
5. Folder creation remains accessible on all supported viewports.

**Evidence:** `src/style.css:364–373`, `src/main.jsx:503–511`

---

#### FR-003: Android Share Target Database Compatibility

**User story:**
As an Android user, I want to share a link to Memolink so that it opens as a draft in the Add Link form.

**Requirements:**

- The service worker and application shall use the same IndexedDB version and schema.
- Share handling shall work on first install and after database upgrades.
- Share handling shall work when the app is closed, backgrounded, or already open.
- Failed shares shall display a clear error message.

**Acceptance criteria:**

1. With database version 2, a valid POST to `/share` creates a pending draft.
2. The user is redirected to `/?shared=1`, not `/?shared=error`.
3. The Add Link form opens with the shared URL prefilled.
4. The draft is not saved until the user presses Save.
5. The flow passes on a physical Android device.

**Evidence:** `src/store.js:5–13`, `public/sw.js:115–129`

---

#### FR-004: Share Draft State Isolation

**User story:**
As a user, I want incoming shares to remain separate from any link I am editing.

**Requirements:**

- Consuming a share shall reset all edit-state variables.
- A share shall always create a new link unless the user explicitly chooses an edit flow.
- Closing a form shall reset transient edit state.
- The system shall not overwrite an existing link when saving a shared URL.

**Acceptance criteria:**

1. Edit an existing link and close the form.
2. Receive a new shared URL.
3. Save the shared URL.
4. A new link is created.
5. The original edited link remains unchanged.

**Evidence:** `src/main.jsx:149–168`, `src/main.jsx:301–315`

---

#### FR-005: Atomic Share Queue

**User story:**
As a user, I want multiple shared links to be retained safely and processed in order.

**Requirements:**

- The share queue shall use atomic IndexedDB transactions.
- Dequeuing one draft shall not remove newly arriving drafts.
- Drafts shall be processed in arrival order.
- The active form draft shall not be replaced without user confirmation.

**Acceptance criteria:**

1. Two shares received in quick succession are both retained.
2. Saving the first draft presents the second draft.
3. No draft is lost during concurrent app/service-worker access.
4. If a share arrives while a form is open, the current form is preserved or the user is warned.

**Evidence:** `src/store.js:106–116`, `public/sw.js:137–142`

---

#### FR-006: Canonical Production Branch and Release Management

**User story:**
As a contributor or deployer, I want the repository default branch to match production.

**Requirements:**

- The production PWA shall be the canonical default branch.
- The legacy Python/Flet application shall be archived or moved to a clearly labeled branch/repository.
- Netlify deployment configuration shall be committed to the repository.
- README and deployment documentation shall match production.
- Releases shall be tagged.

**Acceptance criteria:**

1. Opening the GitHub repository shows the PWA as the default codebase.
2. A new contributor can run the production app using README instructions.
3. Netlify build settings are documented and reproducible.
4. The legacy prototype is clearly labeled as archived.
5. Production deployment is linked to a tagged release or protected branch.

---

### 7.2 P1 Requirements

#### FR-007: Reliable First-Visit Offline Support

The system shall precache all required hashed JS/CSS assets during the service worker install.

**Acceptance criteria:**

- After the first successful online visit, the app launches offline without a second online reload.
- The app shell, JS, CSS, manifest, and icons are available offline.
- A failed precache does not silently install an incomplete app.

---

#### FR-008: Canonical URL and Atomic Duplicate Prevention

The system shall normalize URLs and prevent duplicates atomically.

Normalization shall include:

- Lowercase hostname
- Removal of default ports
- Consistent trailing-slash handling
- Removal of common tracking parameters where safe
- Preservation of meaningful query parameters

**Acceptance criteria:**

- `https://Example.com` and `https://example.com/` are treated as duplicates.
- Duplicate detection and insertion occur in one transaction.
- Concurrent saves cannot create duplicate records.

---

#### FR-009: Save Loading and Error States

The system shall provide clear feedback while saving.

**Acceptance criteria:**

- The Save button is disabled while a save is in progress.
- A loading indicator is displayed.
- Storage errors are caught and shown to the user.
- Duplicate detection occurs before metadata network requests.
- Save confirmation appears within one second under normal conditions, excluding optional metadata enrichment.

---

#### FR-010: Editable Title and Metadata Refresh

The system shall allow users to edit the link title.

**Acceptance criteria:**

- Add and Edit forms include a Title field.
- Changing the URL triggers metadata refresh.
- Old title/thumbnail metadata is cleared when the URL changes.
- Users can override automatically fetched metadata.

---

#### FR-011: Safe Metadata Patching

Background metadata enrichment shall not overwrite newer user changes or restore deleted links.

**Acceptance criteria:**

- Metadata updates re-read the current record before writing.
- Only metadata fields are patched.
- Deleted links are not resurrected.
- User-edited titles are not overwritten automatically.

---

#### FR-012: Persistent Storage and Backup Reminders

The system shall request persistent storage where supported and remind users to export backups.

**Acceptance criteria:**

- The app calls `navigator.storage.persist()` where available.
- Storage usage is displayed or accessible.
- Users receive a backup reminder after a configurable period or number of saved links.
- The app warns that clearing browser data may delete local data.

---

#### FR-013: Import Validation and Limits

The system shall validate imported backups before writing.

**Acceptance criteria:**

- Invalid JSON is rejected with a clear message.
- File size limits are enforced.
- Imported image URLs are restricted to safe HTTP(S) values.
- Folder references are validated.
- The user sees a report of imported, duplicated, and skipped records.
- Large imports do not freeze the interface.

---

#### FR-014: Multi-Tab Consistency

The system shall keep data consistent across multiple open tabs.

**Acceptance criteria:**

- Adding, editing, moving, or deleting a link in one tab updates other open tabs.
- Concurrent writes do not silently overwrite newer data.
- Duplicate prevention still works across tabs.

---

#### FR-015: Storage Failure Handling

The system shall handle IndexedDB failures gracefully.

**Acceptance criteria:**

- Blocked, unavailable, or quota-exceeded states display a visible error.
- The app does not crash.
- Unsaved form data is preserved where possible.
- The user is guided to export data or free storage.

---

## 8. Non-Functional Requirements

### NFR-001: Privacy and Third-Party Requests

- Full saved URLs shall not be sent to third parties without explicit user consent.
- Metadata enrichment shall be opt-in or disabled by default.
- Google Fonts shall be self-hosted or removed.
- The privacy behavior shall be documented in the app and README.
- External image requests shall use an appropriate referrer policy.

### NFR-002: Security Headers

Production responses shall include:

- `Content-Security-Policy`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy`
- `Permissions-Policy`
- HSTS, already present

### NFR-003: Manifest MIME Type

`manifest.webmanifest` shall be served as:

```text
application/manifest+json
```

### NFR-004: Accessibility

The application shall target WCAG 2.2 AA.

Required behavior:

- Dialog focus trapping
- Escape key closes dialogs
- Focus returns to the triggering control
- Background content is inert while dialogs are open
- Interactive targets are at least 44×44 CSS pixels
- Screen-reader labels for icon-only controls
- Visible keyboard focus states
- Reduced-motion support

### NFR-005: Performance

Targets:

- Initial usable render within 2 seconds on a mid-range mobile device over 4G
- Search/filter response within 100ms for 1,000 links
- Offline launch within 3 seconds
- No unbounded rendering for large collections
- Initial gzipped JS remains below 250 KB

### NFR-006: Compatibility

Supported matrix:

- Latest two versions of Chrome, Edge, Firefox, and Safari
- Android Chrome
- iOS Safari
- PWA installation on Android and iOS
- Android Share Target
- iOS copy/paste fallback for sharing

### NFR-007: Data Integrity

- No silent data loss
- Atomic writes for critical operations
- No duplicate canonical URLs
- Backup export/import shall preserve links and folders
- Database upgrades shall preserve existing data

### NFR-008: Maintainability

- ESLint shall be configured.
- Formatting shall be standardized.
- Critical modules shall have automated tests.
- CI shall run tests, lint, build, and dependency audit.
- TypeScript adoption should be evaluated for the data layer.

---

## 9. P2 Enhancement Requirements

| ID | Enhancement | Description |
|---|---|---|
| ENH-001 | Favorites/Pinning | Allow users to pin important links |
| ENH-002 | Tag Management | Dedicated tags with autocomplete and filtering |
| ENH-003 | Bulk Actions | Multi-select delete, move, or export |
| ENH-004 | Copy/Share Link | Copy URL or use native share sheet |
| ENH-005 | URL Display | Show domain and full URL in a detail view |
| ENH-006 | Pagination/Virtualization | Support large collections without performance loss |
| ENH-007 | Dark Mode | System-aware dark theme |
| ENH-008 | Localization | Consistent primary language and locale support |
| ENH-009 | Import Preview | Preview changes before applying import |
| ENH-010 | Conflict Resolution | Let users choose how to handle duplicate/conflicting imports |
| ENH-011 | Cloud Sync Roadmap | Define future account and sync architecture |
| ENH-012 | Browser Extension | Post-MVP capture integration |

---

## 10. Delivery Plan

### Milestone 1 — P0 Hotfix

**Objective:** restore the core product loop and prevent data loss.

Deliverables:

- Open Link functionality
- Desktop Add Link control
- Share Target database fix
- Share/edit state isolation
- Atomic share queue
- Canonical production branch
- Updated README and Netlify deployment documentation

**Exit criteria:**

- All P0 requirements accepted
- Core add/open/edit/delete flow passes on desktop and mobile
- Android share passes on a physical device
- No known data-loss defect remains

---

### Milestone 2 — P1 Reliability and Data Integrity

**Objective:** make the PWA dependable.

Deliverables:

- Build-generated precache
- Canonical URL handling
- Atomic duplicate prevention
- Save loading/error states
- Editable title and metadata refresh
- Safe metadata patching
- Persistent storage and backup reminders
- Import validation
- Multi-tab consistency

**Exit criteria:**

- Offline works after first visit
- No duplicate canonical URLs
- Backup/restore passes
- No silent storage failures

---

### Milestone 3 — Privacy, Security, Accessibility, and Quality

**Objective:** prepare for public beta.

Deliverables:

- Privacy controls for metadata enrichment
- Self-hosted or removed third-party fonts
- CSP and security headers
- Correct manifest MIME type
- Dialog accessibility improvements
- 44px touch targets
- Automated tests
- CI pipeline
- Physical Android/iOS test evidence

**Exit criteria:**

- All P1 requirements accepted
- Zero open P0/P1 defects
- Lighthouse accessibility score remains ≥95
- Security review completed

---

### Milestone 4 — P2 Enhancements

**Objective:** improve retention and scale.

Candidates:

- Favorites and tags
- Bulk actions
- Copy/share actions
- Pagination/virtualization
- Dark mode
- Localization
- Import preview

---

## 11. Definition of Done

A requirement is considered Done only when:

1. Acceptance criteria are met.
2. Code is reviewed.
3. Automated tests are added where applicable.
4. Manual QA evidence is attached.
5. Documentation is updated.
6. No new P0 or P1 defect is introduced.
7. Desktop and mobile behavior are verified.
8. Relevant physical-device testing is completed.
9. Accessibility impact is reviewed.
10. Release notes are updated.

---

## 12. Launch Gates

Public launch shall not proceed unless:

- All P0 requirements are closed.
- All P1 requirements are closed or formally accepted by the PM.
- Core user journey passes on desktop and mobile.
- Android Share Target passes on a physical device.
- Offline mode passes after first visit.
- Backup export/import passes.
- No open data-loss or security defect exists.
- CI is green.
- The repository default branch matches production.
- Rollback procedure is documented.

---

## 13. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Browser storage eviction | User data loss | Persistent storage request and backup reminders |
| Service worker cache bugs | App fails to update or launch | Versioned precache and update/rollback tests |
| Third-party metadata leakage | Privacy breach | Opt-in enrichment and referrer controls |
| Branch confusion | Wrong code deployed | Canonical default branch and protected releases |
| No physical-device testing | PWA/share bugs reach users | Mandatory Android/iOS test matrix |
| Scope creep | Delayed remediation | P0/P1 launch gate; P2 deferred |
| Legacy migration complexity | Existing users lose data | Read-only migration script and round-trip tests |
| Small-team capacity | Incomplete quality work | Prioritize P0 first; automate repeatable checks |

---

## 14. Open Decisions for Stakeholders

1. Should the legacy Python/Flet app be archived, deleted, or moved to a separate repository?
2. Should Memolink remain local-only for the next release?
3. Should metadata enrichment be opt-in, default-on with disclosure, or removed?
4. What is the primary language: English, Indonesian, or bilingual?
5. Should the product name be standardized as **Memolink** or **Link Collector**?
6. What is the target launch: private beta or public release?
7. Which devices must be supported at launch?
8. How often should users be reminded to export backups?
9. Should cloud sync be included in the next major roadmap?

---

## 15. Recommendation

Approve the following scope for immediate delivery:

1. All **P0** requirements.
2. P1 requirements related to offline reliability, data integrity, privacy, security, accessibility, and CI.
3. Defer all P2 enhancements until after the private beta.

Once this requirements baseline is approved, the next step is to move into implementation.
