# Memolink QA Review

## Quality Assurance Test Report

| Field | Value |
|---|---|
| Application | https://memo-link.netlify.app/ |
| Repository | https://github.com/arnethamarch18/memolink |
| Reviewed branch | `web-h5-latest` |
| Reviewed commit | `bb4ff80` |
| Test date | 2 December 2026 |
| QA verdict | **FAIL — not release-ready** |
| Test type | Manual functional, regression, PWA, accessibility, and repository review |

---

## 1. QA Summary

The application has a solid visual foundation and several core features work correctly. However, the main user journey is incomplete and multiple high-severity defects remain.

| Area | Result |
|---|---|
| Onboarding | Pass |
| Add link on desktop after onboarding | **Fail** |
| Add link through onboarding/prefill | Pass |
| Open saved link | **Fail** |
| Edit link | Partial pass |
| Delete link | Pass |
| Search | Pass |
| Platform filter | Pass |
| Sort | Pass |
| Grid/list view | Pass |
| Folder create/rename/delete/move | Pass with UX issues |
| Exact duplicate detection | Pass |
| Canonical duplicate detection | **Fail** |
| JSON import | Pass with UX issue |
| Android Share Target | **Fail** |
| Keyboard accessibility | **Fail** |
| Multi-tab consistency | **Fail** |
| Persistent storage | **Fail** |
| Security headers | **Fail** |
| Automated tests/CI | **Fail** |
| Production build | Pass |
| Dependency audit | Pass — 0 vulnerabilities reported |

**Release recommendation:** block public release until all P0 defects and critical P1 defects are fixed and retested.

---

## 2. Test Environment and Limitations

### Tested

- Live production URL
- Desktop Chromium browser
- Onboarding and empty state
- Add/edit/delete link
- Search, filter, sort, grid/list
- Folder creation, rename, deletion, and link movement
- Duplicate URL behavior
- JSON import
- Service worker registration and cache state
- Share Target POST behavior
- Keyboard focus behavior
- Console and network errors
- Security response headers
- Repository test/CI setup

### Not Physically Tested

- Android device Share Target
- iPhone Safari installation and behavior
- Firefox and Safari browsers
- Screen-reader usability
- True offline network conditions
- Large collections with thousands of links
- Low-end device performance

These require a physical-device and cross-browser QA cycle before launch.

---

## 3. Defects Found

### Severity Definitions

- **Blocker:** prevents the core product from working
- **High:** likely to cause data loss, reliability, privacy, or accessibility failure
- **Medium:** significant UX or quality issue
- **Low:** polish or consistency issue

---

### QA-001 — Saved links cannot be opened

**Severity:** Blocker
**Area:** Core functionality
**Status:** Fail

#### Steps

1. Save a link.
2. Click the card title, thumbnail, or card body.
3. Observe the browser.

#### Expected

The saved URL opens in a new tab.

#### Actual

Nothing happens. The card has no anchor or click handler.

#### Evidence

- Card DOM contains no `<a>` element.
- Clicking the card leaves the user on `https://memo-link.netlify.app/`.
- Overflow menu only contains Edit, Move Folder, and Delete.

#### Impact

The primary purpose of Memolink — saving and reopening links — is incomplete.

#### Required Fix

- Make the card title/thumbnail open the URL.
- Add an explicit **Open** menu action.
- Show the destination domain.
- Use safe external-link attributes.

---

### QA-002 — Desktop users cannot add links after onboarding

**Severity:** Blocker
**Area:** Desktop UX
**Status:** Fail

#### Steps

1. Open the app with a clean profile.
2. Skip onboarding.
3. Look for an Add Link control.
4. Repeat after saving one link through onboarding.

#### Expected

A persistent Add Link button is available on desktop.

#### Actual

- The mobile FAB is hidden at desktop widths.
- No desktop Add Link button exists.
- The empty state has no CTA.
- `.add-desktop` CSS exists, but the JSX element is missing.

#### Evidence

```text
FAB display: none
Desktop add button: not found
Empty-state Add CTA: not found
```

#### Impact

Desktop users can add at most the link offered during onboarding, then cannot add more.

#### Required Fix

- Add a desktop header **+ Add Link** button.
- Add an empty-state CTA.
- Retain the mobile FAB.
- Retest at 1280px, 1024px, 768px, 390px, and 360px.

---

### QA-003 — Android Share Target fails with IndexedDB v2

**Severity:** Blocker
**Area:** PWA / Android sharing
**Status:** Fail

#### Steps

1. Open the app so the database upgrades to version 2.
2. Submit a valid POST request to `/share`.
3. Observe the redirect.

#### Expected

```text
/?shared=1
```

A draft should be queued and the Add Link form should open.

#### Actual

```text
/?shared=error
```

#### Evidence

```text
Database version: 2
Service worker controller: true
Response URL: https://memo-link.netlify.app/?shared=error
```

#### Impact

The advertised Android “Share to Memolink” feature does not work for existing users.

#### Required Fix

- Align service-worker and application IndexedDB versions.
- Test first-run, upgraded, warm-start, and cold-start share scenarios.
- Test on a physical Android device.

---

### QA-004 — Canonical duplicate URLs are accepted

**Severity:** High
**Area:** Data integrity
**Status:** Fail

#### Steps

1. Save `https://example.com/qa-alpha`.
2. Save `https://EXAMPLE.com/qa-alpha`.
3. Check the collection count.

#### Expected

The second URL is rejected as a duplicate.

#### Actual

Both records are saved.

#### Evidence

```text
Links count after second save: 2
Toast: Link tersimpan
```

#### Impact

Collections can fill with duplicate links due to hostname case, trailing slashes, tracking parameters, or default ports.

#### Required Fix

- Normalize URLs before storing.
- Use a unique canonical-URL index.
- Perform duplicate check and insert atomically.

---

### QA-005 — Editing a URL does not refresh title or metadata

**Severity:** High
**Area:** Edit flow / metadata
**Status:** Fail

#### Steps

1. Edit an existing link.
2. Change the URL to a YouTube URL.
3. Save.
4. Observe the card.

#### Expected

The title and thumbnail refresh for the new URL.

#### Actual

The platform changes to YouTube, but the old keyword remains the title. No metadata refresh occurs.

#### Evidence

```text
Edited URL: YouTube
Displayed title: alpha,qa
```

The form also has no Title field.

#### Impact

Cards can display misleading or stale information.

#### Required Fix

- Add an editable Title field.
- Detect URL changes.
- Clear and re-fetch metadata when the URL changes.
- Preserve user-edited titles.

---

### QA-006 — Dialogs are not keyboard-accessible

**Severity:** High
**Area:** Accessibility
**Status:** Fail

#### Steps

1. Open the Edit Link dialog.
2. Press Escape.
3. Press Tab repeatedly.

#### Expected

- Escape closes the dialog.
- Focus remains inside the dialog.
- Focus returns to the triggering control after close.

#### Actual

- Escape does nothing.
- After three Tab presses, focus moves to background controls.
- Background controls remain keyboard-accessible while the modal is open.

#### Impact

Keyboard and assistive-technology users cannot operate the dialog reliably.

#### Required Fix

- Add focus trapping.
- Add Escape handling.
- Make background content inert.
- Restore focus after close.

---

### QA-007 — No multi-tab synchronization

**Severity:** High
**Area:** Data consistency
**Status:** Fail

#### Steps

1. Open Memolink in two tabs.
2. Add a link in the first tab.
3. Observe the second tab without reloading.

#### Expected

The second tab updates automatically.

#### Actual

The second tab remains stale until reload.

#### Evidence

```text
Tab A links: 2
Tab B links: 0
```

#### Impact

Users can make decisions based on stale data, and concurrent edits can overwrite each other.

#### Required Fix

- Add IndexedDB change notifications or BroadcastChannel synchronization.
- Refresh affected views automatically.
- Add conflict-handling rules.

---

### QA-008 — Persistent storage is not requested

**Severity:** High
**Area:** Data safety
**Status:** Fail

#### Test

```js
await navigator.storage.persisted()
```

#### Actual

```text
false
```

#### Impact

The browser may evict IndexedDB data under storage pressure. For an app whose footer says data is saved on the device, this is a significant durability risk.

#### Required Fix

- Request persistent storage where supported.
- Show storage usage.
- Add backup reminders.
- Warn users about browser-data deletion.

---

### QA-009 — Share queue has data-loss race conditions

**Severity:** High
**Area:** Data integrity
**Status:** Confirmed by code inspection

The queue is read separately from the operation that clears or rewrites it. A concurrent service-worker write can be erased.

#### Required Fix

- Use an atomic dequeue transaction.
- Preserve newly arriving drafts.
- Add concurrency tests.

---

### QA-010 — Incoming share can overwrite an edited link

**Severity:** High
**Area:** Data integrity
**Status:** Confirmed by code/state inspection

Closing the edit form does not fully reset edit state. Consuming a share does not explicitly reset `editing`, so a shared URL can be saved through `updateLink()` instead of `addLink()`.

#### Required Fix

- Reset all edit state when consuming a share.
- Add a regression test for edit → close → share → save.

---

### QA-011 — Touch targets are below recommended size

**Severity:** Medium
**Area:** Mobile accessibility
**Status:** Fail

Measured sizes:

| Control | Size |
|---|---:|
| Platform filter chips | 32px high |
| Card overflow button | 32×32px |
| Section header | 31px high |
| Toolbar buttons | 48×48px |
| Header utility buttons | 44×44px |

#### Expected

Interactive targets should be at least 44×44 CSS pixels.

#### Required Fix

Increase chip, kebab, and section-header touch areas without changing visual density.

---

### QA-012 — Missing security headers

**Severity:** Medium
**Area:** Security
**Status:** Fail

Production currently lacks:

- `Content-Security-Policy`
- `X-Content-Type-Options`
- `Referrer-Policy`
- `Permissions-Policy`

HSTS is present.

#### Required Fix

Add explicit Netlify security headers.

---

### QA-013 — Manifest served with incorrect MIME type

**Severity:** Medium
**Area:** PWA installation
**Status:** Fail

Current response:

```text
Content-Type: application/octet-stream
```

Expected:

```text
application/manifest+json
```

#### Impact

May affect PWA installation or validation in some browsers.

---

### QA-014 — Console contains unhandled favicon 404s

**Severity:** Low
**Area:** Runtime quality
**Status:** Fail

Example:

```text
Failed to load resource: the server responded with a status of 404
URL: t0.gstatic.com/faviconV2...
```

#### Impact

No functional failure, but console noise makes real issues harder to detect.

#### Required Fix

- Use a more reliable favicon strategy.
- Avoid external favicon requests where possible.
- Suppress expected fallback failures or replace them with local placeholders.

---

### QA-015 — Import error message is too technical

**Severity:** Low
**Area:** Error handling
**Status:** Needs improvement

Malformed JSON produces:

```text
Gagal impor: Expected property name or '}' in JSON at position 1
```

#### Expected

A user-friendly message such as:

> File backup tidak valid. Pastikan file berasal dari Export Backup Memolink.

---

### QA-016 — Rename Folder dialog has inconsistent labeling

**Severity:** Low
**Area:** UX consistency
**Status:** Needs improvement

When renaming:

- Eyebrow says `RENAME FOLDER`
- Heading says `New Folder`
- Description says `Create folders...`

#### Required Fix

Use rename-specific heading and description.

---

### QA-017 — Language is inconsistent

**Severity:** Low
**Area:** Localization
**Status:** Needs improvement

Examples:

- Onboarding: English
- Empty state: Indonesian
- Toasts: Indonesian
- Folder form: English
- Footer: Indonesian

#### Required Fix

Choose a primary language or implement a proper localization layer.

---

## 4. Features That Passed

The following worked during testing:

1. **Onboarding**
   - Carousel displays correctly.
   - Skip works.
   - Add Link CTA opens the form.

2. **Add Link through onboarding/prefill**
   - URL and keyword save correctly.
   - Success toast appears.

3. **Delete Link**
   - Confirmation dialog appears.
   - Link is removed.
   - Success toast appears.

4. **Search**
   - Matching keyword returns the link.
   - No-match state displays correctly.

5. **Platform Filter**
   - TikTok filter shows no results for a Website link.
   - Website filter restores the result.

6. **Sort**
   - Title sorting reorders cards correctly.

7. **Grid/List View**
   - View toggles and persists through localStorage.

8. **Folders**
   - Create works.
   - Rename works.
   - Move link to folder works.
   - Folder count updates.
   - Delete folder keeps the link but removes folder assignment.

9. **JSON Import**
   - Valid link imports.
   - Invalid row is skipped.
   - Report counts are correct.
   - Malformed JSON is rejected.

10. **Service Worker**
    - Registers successfully.
    - Becomes active.
    - Controls the page after reload.
    - Cache version is present.

11. **Build**
    - Production build succeeds.
    - No dependency vulnerabilities reported by npm audit.

12. **Baseline Lighthouse**
    - Accessibility: 100
    - Best Practices: 100
    - SEO: 100

Note: Lighthouse does not detect the functional blockers above.

---

## 5. Repository and Process Gaps

### No Automated Tests

The PWA has no unit, integration, or end-to-end tests.

### No CI Pipeline

There is no automated gate for:

- Tests
- Lint
- Build
- Dependency audit
- Deployment validation

### Default Branch Mismatch

The repository default branch is the older Python/Flet application, while production is `web-h5-latest`.

### Documentation Drift

- README claims features that are incomplete.
- Deployment documentation does not fully match Netlify production.
- Branding alternates between Memolink and Link Collector.

---

## 6. QA Prioritization

### P0 — Must Fix Before Any Release

1. Restore Open Link.
2. Add desktop Add Link control.
3. Fix Share Target database version.
4. Fix share/edit state isolation.
5. Make share queue atomic.
6. Make the production branch the canonical default branch.

### P1 — Must Fix Before Public Beta

1. Canonical URL duplicate prevention.
2. Editable title and metadata refresh.
3. Keyboard-accessible dialogs.
4. Multi-tab synchronization.
5. Persistent storage and backup reminders.
6. Security headers and manifest MIME type.
7. Automated tests and CI.
8. First-visit offline verification.
9. Physical Android/iOS testing.

### P2 — Improve After Beta

1. Larger touch targets.
2. User-friendly import errors.
3. Consistent localization.
4. Folder dialog copy.
5. Favicon fallback cleanup.
6. Pagination/virtualization.
7. Favorites, tags, and bulk actions.

---

## 7. Recommended QA Exit Criteria

The build should not be approved until:

- [ ] Users can add, open, edit, and delete links on desktop and mobile.
- [ ] Desktop Add Link remains available after onboarding.
- [ ] Android Share Target works on a physical device.
- [ ] Sharing never overwrites an existing link.
- [ ] Canonical duplicates are rejected.
- [ ] Editing a URL refreshes metadata correctly.
- [ ] Dialogs pass keyboard testing.
- [ ] Multi-tab behavior is consistent.
- [ ] Offline mode works after the first visit.
- [ ] Backup export/import passes round-trip testing.
- [ ] No P0 or P1 defects remain open.
- [ ] CI passes tests, lint, build, and audit.
- [ ] The default GitHub branch matches production.

---

## 8. Final QA Opinion

**Memolink looks polished, but the current build fails core functional QA.** The most urgent issues are not visual; they are workflow completeness, data integrity, PWA reliability, and release management.

The product should remain in **internal testing / private beta** until the P0 items are fixed and the P1 reliability and accessibility items are verified.

All temporary QA links and folders created during testing were removed. No application files were modified during the QA review.
