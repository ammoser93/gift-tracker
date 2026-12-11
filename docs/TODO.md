# Roadmap (`TODO.md`)

## Completed
- [x] Kindle Paperwhite calm design system (`Paper`, `Sepia`, `Night` + live `Aa` font size & line spacing)
- [x] Mobile-first layout with slim top bar, fixed mobile bottom nav, and bottom-sheet modals
- [x] Notepad-simple inline person & gift entry with 1-tap `Bought` / `Wrapped` toggles
- [x] Per-person totals, optional budgets, grand total ledger, and dedicated `#totals` view
- [x] Split gifts between multiple people (counted once in grand total, exact-cent share per person)
- [x] Quick 1-tap Hide/Show privacy toggle in the top bar (defaults to shown on startup)
- [x] Long-press drag-to-reorder for people and gifts (with edge auto-scroll)
- [x] Horizontal filter strip (`All`, `To Buy`, `To Wrap`, `Wrapped`) with active filter summary bar
- [x] Confirmation dialog before every destructive delete + Undo snackbar
- [x] Unified `window.AppDB` storage adapter with JSON Export / Merge-Import / Replace-Import
- [x] Single-source `#guide` rendering `./README.md`
- [x] Jekyll-processed `version.json` live deploy stamp + footer **Check for update** button
- [x] Zero-dependency Windows local dev server (`serve.cmd` + `scripts/serve.ps1`)

## Next / Future Ideas
- [ ] Optional Firebase Firestore + Google Sign-In sync (plug into `js/firebase-config.js` & `js/db.js` with `firebase/firestore.rules`)
- [ ] Multi-year archive (switch between 2026, 2027, etc. to remember what you gave last year)
- [ ] Optional "Ordered / Shipped" status badge if needed
- [ ] Shareable/printable shopping checklist view
