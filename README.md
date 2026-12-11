# Christmas Gift List

A calm, mobile-first Progressive Web App for tracking Christmas gift ideas, prices, optional budgets, and **Bought / Wrapped** status for everyone in your family.

## Quick Start

- **Add a person:** Type a name (and optional `$` budget) in the top bar on **Gifts** and tap **Add**.
- **Log gift ideas fast:** Inside any person's card, type a gift idea + optional price and tap `+`.
- **Split gifts between people:** Tap any gift and pick multiple people under **Split between** — the gift appears on each recipient's card with their exact share while counting only once in your grand total.
- **Reorder anytime:** Long-press (press and hold) any person's header or gift item and drag up or down to reorganize the order.
- **Track progress in 1 tap:** Tap **Bought** or **Wrapped** on any gift (`Wrapped` automatically marks `Bought`).
- **Check sums at a glance:** See every person's total right on their card, or switch to the **Totals** tab for a clean side-by-side breakdown.
- **Filter while shopping:** Use **All**, **To Buy**, **To Wrap**, and **Wrapped** pills to focus on what's left.
- **Quick privacy hide/show:** Tap the eye icon in the top bar anytime to instantly mask gift names, notes, and prices from prying eyes (always defaults to shown when you open the app).
- **Customize reading comfort:** Tap **`Aa`** in the top bar to switch between **Paper**, **Sepia**, and **Night** themes, text size, and line spacing.

## Backups & Phone Storage

All gifts are saved automatically on your device via `window.AppDB` (`localStorage`). Open the **Backup** tab anytime to:

- **Export JSON** to save a portable copy of your list.
- **Import (Merge)** or **Import (Replace)** from a backup file.
- **Load sample family** to preview the app with demo items.
- **Clear all** (protected by a confirmation dialog + Undo toast).

## Hosting on GitHub Pages

This app deploys directly from the `main` branch with zero build step:

1. Open **Settings -> Pages** in your GitHub repository.
2. Under **Build and deployment -> Source**, select **Deploy from a branch**.
3. Choose **`main`** and **`/ (root)`**, then click **Save**.

GitHub Pages automatically processes `version.json` via Jekyll so the footer displays the live version, deploy time, and clickable git commit SHA.

## Local Development

Run the zero-dependency local server on Windows by double-clicking `serve.cmd` (or running `scripts/serve.ps1`):

```powershell
.\serve.cmd
```

Then open `http://localhost:8080/` in your browser.
