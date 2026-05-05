# TMDBSync — Client-Only Browser Extension (System Design)

> Machine-readable markdown for an AI agent to operate from or use as a spec.

---

# Overview

**Goal:** A fully client-side, open-source browser extension that syncs user actions directly to TMDB using the user's `session_id`. No backend, no server-side keys, user data stays in the browser.

**Primary features**

* Sign-in with TMDB (v3 session flow).
* Detect movies / TV shows on streaming sites.
* Match content to TMDB records.
* Add/remove items to/from the user's TMDB watchlist.
* Submit ratings (movie / tv / episode / season).
* Local cache & mappings to reduce API calls and improve UX.
* Secure client-only storage of `session_id`.

---

# Table of contents

1. [High-level architecture & process flow](#high-level-architecture--process-flow)
2. [Agent responsibilities & event handlers](#agent-responsibilities--event-handlers)
3. [Feature design & API usage](#feature-design--api-usage)
4. [Authentication & storing session_id securely](#authentication--storing-session_id-securely)
5. [Matching engine (title → TMDB id)](#matching-engine-title--tmdb-id)
6. [Rating policy & logic](#rating-policy--logic)
7. [API key handling & tokens](#api-key-handling--tokens)
8. [Storage layout & data model](#storage-layout--data-model)
9. [Failure modes, rate-limiting, and edge cases](#failure-modes-rate-limiting-and-edge-cases)
10. [Manifest & repo skeleton](#manifest--repo-skeleton)
11. [Operational checklist & integration hints for the AI agent](#operational-checklist--integration-hints-for-the-ai-agent)

---

# High-level architecture & process flow

```
User Browser
┌─────────────────────────────┐
│ Extension UI (popup)        │
│ Content scripts (pages)     │
│ Background/service worker   │
└─────────────┬───────────────┘
              │
              ▼
   Local encrypted storage (chrome.storage.local)
              │
              ▼
           TMDB API
 (v4 read token for reads, v3 session_id for writes)
```

## End-to-end flows (short)

* **Sign-in**: request_token → user approval on TMDB → exchange for `session_id` → store encrypted.
* **Detect & Match**: content script extracts metadata → background searches TMDB → compute confidence → auto-match or ask user → store mapping.
* **Watchlist**: user-triggered or auto (on page open) `POST /account/{account_id}/watchlist`.
* **Rating**: when user finishes viewing (detected or user action) submit rating via v3 session write endpoints.

---

# Agent responsibilities & event handlers

This section is shaped so an AI agent can control logic and respond to events.

## State the agent must maintain

* `session_id` (encrypted)
* `account_id` (cached after first write/read)
* `site_to_tmdb_mapping` (per-site local cache of matched ids)
* `tmdb_config` (image base urls, sizes)
* user preferences (auto-add to watchlist, auto-rate, default rating)

## Event handlers (what agent should do)

* `onInstall()` — show onboarding and prompt login.
* `onPopupOpen()` — show signed-in status, account actions, manual match/submit.
* `onSitePageLoad(metadata)` — try fast-match, inject UI.
* `onUserAuthClick()` — start auth flow.
* `onUserConfirmMatch(tmdbId)` — store mapping, optionally add to watchlist.
* `onPlayStart()` — (optional) mark “watch intent”; if user preference → add to watchlist.
* `onPlaybackEnd()` — if user preference → submit rating.
* `onApiError(error)` — handle 401 → re-auth; 429 → exponential backoff.

---

# Feature design & API usage

> All API calls should use the v4 read token for read-only requests (search, configuration). Write operations require `session_id`.

## Sample read endpoints (use v4 token in Authorization header)

* `GET /search/multi?query={q}` — find movie/tv/person
* `GET /configuration` — base URLs and image sizes
* `GET /movie/{movie_id}` — movie details
* `GET /tv/{tv_id}` — tv details
* `GET /tv/{tv_id}/season/{s}` — season details

**Header example:**

```http
Authorization: Bearer <TMDB_V4_READ_TOKEN>
```

## Sample write endpoints (require v3 session_id)

* Add to watchlist:

  ```http
  POST /account/{account_id}/watchlist?api_key=<V3_API_KEY>
  Body: { "media_type":"movie", "media_id":123, "watchlist":true }
  ```
* Remove from watchlist: same endpoint with `watchlist:false`.
* Rate a movie:

  ```http
  POST /movie/{movie_id}/rating?api_key=<V3_API_KEY>&session_id=<SESSION_ID>
  Body: { "value": 8.0 }
  ```
* Rate an episode:

  ```http
  POST /tv/{tv_id}/season/{season_number}/episode/{episode_number}/rating?api_key=<V3_API_KEY>&session_id=<SESSION_ID>
  Body: { "value": 8.0 }
  ```

> Note: append `?api_key=<V3_API_KEY>` to v3 write endpoints as required by TMDB v3 authentication.

---

# Authentication & storing `session_id` securely

## v3 session flow (steps the agent performs)

1. **Request token**
   `GET https://api.themoviedb.org/3/authentication/token/new?api_key=<V3_API_KEY>`
   → response: `{ "success":true, "request_token":"..." }`

2. **User authorizes**
   Open a new tab to:
   `https://www.themoviedb.org/authenticate/{request_token}`
   After user logs in and approves, proceed.

3. **Create session**
   `POST https://api.themoviedb.org/3/authentication/session/new?api_key=<V3_API_KEY>`
   Body: `{ "request_token":"..." }`
   → response: `{ "success":true, "session_id":"..." }`

4. Optionally get the account id:
   `GET /account?api_key=<V3_API_KEY>&session_id=<SESSION_ID>`

## Secure storage (recommended)

* Use `chrome.storage.local` (or `browser.storage.local`).
* **Encrypt** the `session_id` before writing.
* Use the Web Crypto API for symmetric encryption with a derived key.

### Example (high-level JS pseudocode)

```js
// Derive key (not sent anywhere). Using extension id (or other non-secret) and a per-install random salt.
async function deriveKey() {
  const raw = new TextEncoder().encode(extensionId + navigator.userAgent);
  const base = await crypto.subtle.digest('SHA-256', raw);
  return crypto.subtle.importKey('raw', base, 'AES-GCM', false, ['encrypt','decrypt']);
}

async function encryptSession(sessionId) {
  const key = await deriveKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, new TextEncoder().encode(sessionId));
  return { ct: arrayBufferToBase64(ct), iv: arrayBufferToBase64(iv) };
}

async function decryptSession(stored) {
  const key = await deriveKey();
  const ct = base64ToArrayBuffer(stored.ct);
  const iv = base64ToArrayBuffer(stored.iv);
  const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv}, key, ct);
  return new TextDecoder().decode(pt);
}
```

**Important notes**

* The key derivation above uses non-secret inputs to make the stored ciphertext less trivial to decrypt for casual attackers. This is not perfect secret storage; for improved safety, prompt the user for a passphrase if you require extremely high security.
* If user revokes session on TMDB, re-auth flow must be initiated.

---

# Matching engine (title → TMDB id)

## Inputs

* `title` (string)
* `year` (optional)
* `season_number` (optional)
* `episode_number` (optional)
* `duration` (optional)
* `site` (e.g., netflix.com)

## Step-by-step algorithm

1. Normalize extracted title: lowercase, remove punctuation, remove leading articles (the/a/an), trim whitespace.
2. Call `GET /search/multi?query={normalized_title}`.
3. For each candidate result, compute a **score**:

   * `title_similarity` — normalized Levenshtein or token set ratio (0..1).
   * `year_match` — +0.2 if year exact; +0.1 if year within ±1; 0 otherwise.
   * `type_bonus` — +0.05 if candidate type matches expected (movie vs tv).
   * `episode_info` — +0.1 if episode/season numbers exist and match.
   * `popularity_normalization` — small bonus for higher popularity to break ties (e.g., +0.02 for top 10% popularity).
4. Combined score (example weights):

   ```
   score = 0.7*title_similarity + 0.2*year_score + 0.05*type_bonus + 0.05*episode_bonus
   ```
5. Thresholds:

   * `score >= 0.85` → auto-accept match
   * `0.6 <= score < 0.85` → show a one-time confirmation UI to the user
   * `score < 0.6` → present top candidates list to user for manual pick
6. Save mapping `site_page_id -> tmdb_id` in local cache for faster future decisions.

## Caching policy

* Cache search results for a page for 30 days (user-configurable).
* Cache TMDB configuration for 7 days.

---

# Rating policy & logic

## When to submit ratings

* **Auto**: if user enables `auto-rate-on-finish`, rating is submitted when playback end is detected.
* **Manual**: user can rate via extension UI/popup or injected widget.

## Defaults & preferences

* `autoRate`: boolean
* `defaultRating`: float (1.0 — 10.0), TMDB accepts increments of 0.5 or 1.0 depending on endpoint — validate exact allowed values.
* `confirmBeforeRate`: boolean (if true, show a dialog before sending the rating)

## Idempotency & state

* Store last-submitted rating for `tmdb_media_id` in local cache.
* If same rating is re-submitted, skip the network call.
* Allow user to change rating and resubmit (overwrite on TMDB).

## Example rating request (movie)

```http
POST https://api.themoviedb.org/3/movie/{movie_id}/rating?api_key=<V3_API_KEY>&session_id=<SESSION_ID>
Content-Type: application/json
Body: { "value": 8.0 }
```

---

# API key handling & tokens

## What to include in the extension repo (safe, client-only)

* **TMDB v4 read token** (Bearer) — safe for public use; used for all reads.

  * Example: `Authorization: Bearer <V4_READ_TOKEN>`
* **TMDB v3 API key** — required by v3 write endpoints as URL parameter (note: this is not a user session secret — it is required by the API). Because there is no backend, this value will exist in the extension code. TMDB's policy accepts this for client apps.

## Security guidance

* Do **not** embed any user credentials.
* The `session_id` is the user's credential and must be stored encrypted.
* Throttle write requests to avoid abuse.
* Make write actions explicitly user-initiated or gated behind a user setting.

---

# Storage layout & data model (chrome.storage.local)

```json
{
  "session": { "ct":"...", "iv":"..." },          // encrypted session_id
  "account": { "id": 12345, "username": "Alice" }, // from GET /account
  "mappings": {
    "netflix:watch/abc123": { "tmdb_id": 54321, "type":"tv", "confirmed": true, "lastSeen": 1710000000000 }
  },
  "preferences": {
    "autoAddWatchlist": true,
    "autoRateOnFinish": false,
    "defaultRating": 8.0
  },
  "cache": {
    "tmdb_config": { "fetchedAt": 1700000000000, "data": {...} },
    "search:inception": { "results": [...], "fetchedAt": 1700000000000 }
  }
}
```

---

# Failure modes, rate-limiting, and edge cases

## Rate limiting

* Use local caching.
* On HTTP 429: exponential backoff — retry after `Retry-After` header if present; otherwise backoff base 1s, factor 2, cap 1 minute.
* For more conservative behavior, keep average reads < 40 requests/min per active user (adjust if TMDB specifies different limits).

## Common errors & handling

* `401 Unauthorized` for write calls → session invalid → prompt re-auth.
* `429 Too Many Requests` → backoff and inform user if the action failed.
* Network offline → queue optimistic local change and retry later (but inform user the change hasn't been submitted).
* Revoked session on TMDB → user must re-authenticate.

## Privacy & consent

* Always show the user what will be written to their TMDB account (e.g., "Add to watchlist: [Movie Title]?").
* Provide an option to export/import local mappings (for transfer between devices).

---

# Manifest & repo skeleton

## Minimal `manifest.json` (MV3 sketch)

```json
{
  "manifest_version": 3,
  "name": "TMDBSync",
  "version": "0.1.0",
  "permissions": [
    "storage",
    "tabs",
    "activeTab",
    "scripting"
  ],
  "host_permissions": [
    "*://*.netflix.com/*",
    "*://*.primevideo.com/*",
    "*://*.youtube.com/*"
  ],
  "action": { "default_popup": "popup/index.html" },
  "background": { "service_worker": "background/service-worker.js" },
  "content_scripts": [
    {
      "matches": ["*://*.netflix.com/*", "*://*.primevideo.com/*"],
      "js": ["content/content-script.js"],
      "run_at": "document_idle"
    }
  ]
}
```

## Repo skeleton

```
tmdbsync/
├─ extension/
│  ├─ manifest.json
│  ├─ background/
│  │  └─ service-worker.js
│  ├─ content/
│  │  └─ injectors/ (site-specific detectors)
│  ├─ popup/
│  ├─ auth/
│  │  └─ auth.js
│  ├─ tmdb/
│  │  └─ client.js
│  └─ utils/
├─ docs/
│  └─ design.md
└─ README.md
```

---

# Operational checklist & integration hints for the AI agent

This section gives explicit, short instructions the AI agent can use to perform operations.

## Config / secrets (agent should ensure)

* `TMDB_V4_READ_TOKEN` — safe to place in code or extension config
* `TMDB_V3_API_KEY` — placed in extension build (public)
* Do not request user passwords; only initiate TMDB's auth flow

## On `onInstall` (agent)

* Show onboarding modal with a "Sign in with TMDB" button
* Pre-fetch TMDB configuration (`/configuration`) and cache

## On `onSitePageLoad(metadata)` (agent)

* Try fast local mapping: if `mappings[site_page_id]` exists and `lastSeen < 30d`, use it
* Else run `search/multi` → scoring → if `score >= .85` → auto-match and inject UI
* If `.6 <= score < .85` → show one-click confirm panel
* If `score < .6` → show top N candidates for pick

## For writes (watchlist/rating) (agent)

1. Confirm that `session_id` is present and decryptable
2. Call the appropriate v3 write endpoint; append `api_key` and `session_id`
3. On success, persist the action locally (update cache & mappings)
4. If network error, queue and show user a toast "Queued — will retry"

## Logging & telemetry (agent)

* Log local-only events for debugging (do not ship user-identifying data).
* Provide an opt-in debug mode that outputs action traces.

---

# Example: Minimal auth module (pseudocode)

```js
async function startAuth() {
  // 1. create request token
  const tokenResp = await fetch(`https://api.themoviedb.org/3/authentication/token/new?api_key=${V3_API_KEY}`);
  const { request_token } = await tokenResp.json();

  // 2. open tmdb auth page
  const authUrl = `https://www.themoviedb.org/authenticate/${request_token}`;
  chrome.tabs.create({ url: authUrl });

  // 3. after approval the extension asks user to click "Continue" in popup, then exchange token:
  const sessionResp = await fetch(`https://api.themoviedb.org/3/authentication/session/new?api_key=${V3_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request_token })
  });
  const { session_id } = await sessionResp.json();

  // 4. encrypt & store
  const encrypted = await encryptSession(session_id);
  chrome.storage.local.set({ session: encrypted });
}
```

---

# Next steps & checklist you can hand to your AI agent

* [ ] Implement `tmdb/client.js` for search & config reads (use v4 bearer).
* [ ] Implement `auth/auth.js` for session flow and secure storage.
* [ ] Add content scripts for the first target site (e.g., Netflix).
* [ ] Implement matching & scoring module + local cache.
* [ ] Implement watchlist/rating UI injection and popup controls.
* [ ] Add robust error handling, backoff, and local queue for offline writes.
* [ ] Prepare README with attribution: “Data provided by TMDB” per TMDB policy.

---

# Short summary (for quick agent use)

* Use **v4 read token** for reads, **v3 API key + session_id** for writes.
* Store `session_id` encrypted in `chrome.storage.local`.
* Match content using `search/multi` then apply scoring with thresholding.
* Add to watchlist and submit ratings directly to TMDB — no backend required.
* Cache aggressively to avoid rate limits and improve UX.
* Make every destructive/write action either user approved or configurable (auto vs manual).

---

If you want, I can:

* Convert this into a JSON policy document for direct ingestion by your agent,
* Produce sample working JS modules (`auth.js`, `tmdb-client.js`, `matching.js`), or
* Generate a README.md ready for your GitHub repo (with badges & contribution guide).
