# Christmas Gift Tracker (PWA)

A super simple, mobile-first Progressive Web App for tracking Christmas gift ideas, prices, budgets, and **Bought / Wrapped** status for everyone in your family.

## Features
- **Fast, notepad-simple entry**: Add family members (with optional budgets) and rapid-fire gift ideas with prices inline.
- **1-tap status toggles**: Mark gifts **Bought** or **Wrapped** with big thumb-friendly pills (`Wrapped` automatically marks `Bought`).
- **Instant totals**: See each person's sum (plus optional budget bar) and your overall grand total / spent / remaining at a glance.
- **Shopping & wrapping filters**: One tap to filter by **All**, **To Buy**, **To Wrap**, or **Wrapped**.
- **Phone storage + JSON backup**: Saves automatically to `localStorage` on your device with 1-tap Export/Import JSON backup. Storage is isolated in `js/storage.js` so swapping in Firebase Firestore later is clean.
- **Installable Offline PWA**: Works offline with a Service Worker and displays the live **version, build date, git commit, and Check for update button** in the footer.

## Hosting on GitHub Pages (Direct from `main`)
Everything lives at the root of `main` with no build step required:
1. Go to **Settings → Pages** in your GitHub repository.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.

## Updating Version Info in the Footer
Before pushing a new release to `main`, you can stamp the version, today's date, and current short git commit into `version.json`, `js/version.js`, and `sw.js`:
```powershell
.\scripts\stamp-version.ps1 -Version 1.0.1
```

## Local Preview
Serve the folder with any static HTTP server, for example:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000`.
