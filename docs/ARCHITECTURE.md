# Technical Architecture (`ARCHITECTURE.md`)

> Zero-build, free-to-host Progressive Web App using plain HTML/CSS/JavaScript, GitHub Pages (`main` branch), and a local-first `window.AppDB` adapter ready for Firebase Firestore.

## 1. Core Stack
- **Frontend:** Plain HTML5, CSS3 custom properties (`css/tokens.css`, `css/styles.css`), and classic `<script>` IIFE modules attaching to `window.*` (`window.AppDB`, `window.SampleData`, `window.AppGuide`, `window.AppAdmin`).
- **Routing:** Client-side hash router (`#list`, `#totals`, `#settings`, `#guide`) with `sessionStorage` scroll position memory per route.
- **Hosting:** Public GitHub repo + GitHub Pages deploying directly from `main / (root)` with Jekyll enabled (no `.nojekyll` and no Actions `.yml`) so `version.json` automatically stamps live commit SHA and deploy timestamp.
- **Local Dev Server:** `serve.cmd` + `scripts/serve.ps1` zero-dependency PowerShell HTTP server on `http://localhost:8080/`.

## 2. Storage Adapter (`js/db.js`)
All UI modules talk exclusively to `window.AppDB`:
- `mode` (`"local"` now; `"firebase"` when upgraded)
- `init()`, `onAuthChange(cb)`, `signInWithGoogle()`, `signOut()`
- `subscribeItems(onData, onError)`, `subscribeSettings(onData, onError)`
- `saveItem(person)`, `deleteItem(id)`, `batchImportItems(people, options)`, `clearAllItems()`
- `exportAllData()`, `restoreBackup(bundle, options)`

Migrating to Firebase later requires only populating `js/firebase-config.js`, swapping `js/db.js` to Firestore `onSnapshot` + Google Sign-In, adding `firebase/firestore.rules`, and importing your exported JSON backup.

## 3. Caching & Release Checklist
Whenever any file in `sw.js`'s `APP_SHELL` changes:
1. Bump SemVer `CACHE_NAME` in `sw.js` (e.g. `gift-tracker-v1.0.2` -> `gift-tracker-v1.0.3`).
2. Update the matching `version` in `js/version.js` (`v1.0.3` + timestamp) and `version.json` (`"v1.0.3"`).
3. Verify mobile `375px` layout and all 3 themes (`Paper`, `Sepia`, `Night`).
4. Commit and push to `main` — GitHub Pages automatically stamps the new SHA and deploy time in `version.json`, and the footer's one-tap **Update** button safely probes connectivity, clears SW caches, and reloads cleanly.
