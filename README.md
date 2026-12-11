# Christmas Gift Tracker (PWA)

A super simple, mobile-first Progressive Web App for tracking Christmas gift ideas, prices, budgets, and **Bought / Wrapped** status for everyone in your family.

## Features
- **Fast, notepad-simple entry**: Add family members (with optional budgets) and rapid-fire gift ideas with prices inline.
- **1-tap status toggles**: Mark gifts **Bought** or **Wrapped** with big thumb-friendly pills (`Wrapped` automatically marks `Bought`).
- **Instant totals**: See each person's sum (plus optional budget bar) and your overall grand total / spent / remaining at a glance.
- **Shopping & wrapping filters**: One tap to filter by **All**, **To Buy**, **To Wrap**, or **Wrapped**.
- **Phone storage + JSON backup**: Saves automatically to `localStorage` on your device with 1-tap Export/Import JSON backup. Storage is isolated in `js/storage.js` so swapping in Firebase Firestore later is clean.
- **Installable Offline PWA**: Works offline with a Service Worker and displays the live **version, build date, git commit, and Update check button** in the footer.

## Hosting on GitHub Pages
This repository includes a GitHub Actions workflow (`.github/workflows/deploy.yml`) that automatically stamps the latest git commit SHA & deploy date and deploys on every push to `main`.

To enable it in GitHub:
1. Go to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Push to `main` (or manually run the workflow in the **Actions** tab).

## Local Preview
Since there is no build step, serve the folder with any static HTTP server, for example:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000`.
