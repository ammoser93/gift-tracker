# Data Schema (`SCHEMA.md`)

All data is managed through `window.AppDB` (`js/db.js`) and stored as normalized JSON objects so the exact same schema maps 1:1 to Cloud Firestore documents later.

## Collection: `items` (Family Members)
Each record represents one person on your Christmas gift list (`localStorage` key: `gift_tracker_items_v2`; future Firestore path: `people/{personId}`).

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `string` | Unique ID (e.g. `person_a1b2c3d4`) |
| `name` | `string` | Display name (max 40 chars, required) |
| `budget` | `number \| null` | Optional target budget in USD (`>= 0`, rounded to 2 decimals) |
| `gifts` | `Gift[]` | Ordered array of gift ideas owned by this person |
| `giftOrder` | `string[]` | Optional custom display order of `gift.id`s on this person's card (including shared split gifts) |
| `createdAt` | `number` | Epoch ms timestamp |
| `updatedAt` | `number` | Epoch ms timestamp |

### Embedded Object: `Gift`
| Field | Type | Notes |
| :--- | :--- | :--- |
| `id` | `string` | Unique ID (e.g. `gift_e5f6g7h8`) |
| `name` | `string` | Gift description/idea (max 120 chars, required) |
| `price` | `number \| null` | Optional amount in USD (`>= 0`, rounded to 2 decimals) |
| `bought` | `boolean` | `true` when purchased (automatically `true` if `wrapped` is `true`) |
| `wrapped` | `boolean` | `true` when wrapped (setting `bought` to `false` clears `wrapped`) |
| `store` | `string` | Optional store name or `https://` URL |
| `note` | `string` | Optional note (size, color, etc.) |
| `splitWith` | `string[]` | Optional array of additional `person.id` recipients sharing this gift (price splits evenly to the exact cent across owner + `splitWith`, counted once in grand totals) |
| `createdAt` | `number` | Epoch ms timestamp |

## Document: `settings`
(`localStorage` key: `gift_tracker_settings_v2`; future Firestore path: `settings/app`)

```json
{
  "title": "Christmas Gifts",
  "year": 2026
}
```

## Portable Backup Bundle (`exportAllData()`)
```json
{
  "app": "gift-tracker",
  "version": 2,
  "exportedAt": "2026-12-11T16:30:00.000Z",
  "settings": { "title": "Christmas Gifts", "year": 2026 },
  "items": [ /* Person[] */ ]
}
```
`restoreBackup()` also accepts legacy v1 backups containing a top-level `people` array.
