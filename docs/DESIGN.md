# Design System — Christmas Gift List (`DESIGN.md`)

> Kindle Paperwhite / Scribe e-reader aesthetic adapted for a calm, mobile-first Christmas Gift Tracker PWA.

## 1. Visual Philosophy
- **Matte Paper Calm:** Warm paper canvas (`#F6F2E9`), soft charcoal ink (`#1F1D1A`), and crisp `1px` hairlines (`--rule`) instead of stark white/black glare or loud gradients.
- **Evergreen Accent:** Matte forest evergreen (`#2F5D46` in Paper, `#2C5740` in Sepia, `#6DA98A` in Night) gives subtle seasonal warmth while staying calm and readable.
- **Typography:** `Literata` (serif) for headings, person names, and monetary totals; `Inter` (sans) for controls, pills, and `tabular-nums` alignment.
- **Live `Aa` Controls:** Switch **Paper / Sepia / Night**, **Compact / Standard / Large** root text size, and **Tight / Normal / Relaxed** line spacing anytime from the fixed-px `Aa` popover, with `<meta name="theme-color">` synced live.

## 2. Pages & Navigation
| Route | Tab Label | Purpose |
| :--- | :--- | :--- |
| `#list` (default) | **Gifts** | Grand total ledger, quick add person, horizontal swipe filter pills, expandable family cards with inline gift entry and 1-tap Bought/Wrapped toggles |
| `#totals` | **Totals** | Clean per-person spending summary (Spent / Planned / Budget) with 1-tap jump back to a person's card |
| `#settings` | **Backup** | Collapsible `<details>` cards (starting collapsed) for JSON Export/Import, Sample Data, Storage status, and Start Fresh |
| `#guide` | **Guide** | Renders `./README.md` directly in-app with jump links and code copy buttons |

## 3. Mobile-First Patterns
- Slim `60px` sticky top bar on all screens; fixed thumb-friendly bottom nav bar on phones (`<= 760px`) with `env(safe-area-inset-bottom)` padding.
- Horizontal single-row filter strip (`flex-wrap: nowrap; overflow-x: auto`) and active filter summary bar.
- Modals center on desktop and dock as bottom sheets on phones (`<= 640px`).
- Destructive actions (delete gift, remove person, clear all) always show a confirmation dialog (`role="alertdialog"`) before deleting, followed by an Undo toast.
- Quiet footer displays the SemVer version (`v1.0.x`), deploy timestamp, clickable commit SHA, and a one-tap **↻ Update** button that probes connectivity, refreshes caches, and reloads cleanly.
