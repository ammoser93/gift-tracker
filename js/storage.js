/**
 * Storage adapter for Gift Tracker.
 *
 * Currently persists to browser localStorage on the device.
 * All methods return Promises so this module can later be swapped to
 * Firebase Firestore without changing the UI layer.
 */

const STORAGE_KEY = 'gift_tracker_data_v1';
const PREFS_KEY = 'gift_tracker_prefs_v1';

const DEFAULT_DATA = {
  schemaVersion: 1,
  title: 'Christmas Gifts',
  year: new Date().getFullYear(),
  people: [],
};

const DEFAULT_PREFS = {
  theme: 'auto', // 'auto' | 'light' | 'dark'
  expandedIds: [],
};

function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

function normalizeGift(raw) {
  const wrapped = Boolean(raw?.wrapped);
  const bought = wrapped ? true : Boolean(raw?.bought);
  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : generateId('gift'),
    name: String(raw?.name ?? '').trim(),
    price: sanitizeNumber(raw?.price),
    bought,
    wrapped,
    store: String(raw?.store ?? '').trim(),
    note: String(raw?.note ?? '').trim(),
    createdAt: typeof raw?.createdAt === 'number' ? raw.createdAt : Date.now(),
  };
}

function normalizePerson(raw) {
  const gifts = Array.isArray(raw?.gifts)
    ? raw.gifts.map(normalizeGift).filter((g) => g.name.length > 0)
    : [];
  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : generateId('person'),
    name: String(raw?.name ?? '').trim(),
    budget: sanitizeNumber(raw?.budget),
    gifts,
    createdAt: typeof raw?.createdAt === 'number' ? raw.createdAt : Date.now(),
  };
}

function normalizeData(raw) {
  const people = Array.isArray(raw?.people)
    ? raw.people.map(normalizePerson).filter((p) => p.name.length > 0)
    : [];
  return {
    schemaVersion: 1,
    title: typeof raw?.title === 'string' && raw.title.trim() ? raw.title.trim() : DEFAULT_DATA.title,
    year: Number.isInteger(raw?.year) ? raw.year : new Date().getFullYear(),
    people,
  };
}

export const storage = {
  generateId,
  sanitizeNumber,

  async loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_DATA);
      return normalizeData(JSON.parse(raw));
    } catch (err) {
      console.error('Failed to read saved gift data:', err);
      return structuredClone(DEFAULT_DATA);
    }
  },

  async saveData(data) {
    const normalized = normalizeData(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  },

  loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      const parsed = JSON.parse(raw);
      return {
        theme: ['auto', 'light', 'dark'].includes(parsed?.theme) ? parsed.theme : 'auto',
        expandedIds: Array.isArray(parsed?.expandedIds) ? parsed.expandedIds : [],
      };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  },

  savePrefs(prefs) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (err) {
      console.error('Failed to save preferences:', err);
    }
  },

  exportJson(data) {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'gift-tracker',
      ...normalizeData(data),
    };
    return JSON.stringify(payload, null, 2);
  },

  parseImportedJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.people)) {
      throw new Error('Invalid backup file: expected a Gift Tracker JSON export.');
    }
    return normalizeData(parsed);
  },

  createSampleData() {
    const now = Date.now();
    return normalizeData({
      year: new Date().getFullYear(),
      people: [
        {
          id: generateId('person'),
          name: 'Mom',
          budget: 150,
          createdAt: now - 3000,
          gifts: [
            {
              id: generateId('gift'),
              name: 'Cashmere scarf',
              price: 68,
              bought: true,
              wrapped: true,
              store: 'Nordstrom',
              note: 'Deep forest green',
              createdAt: now - 2900,
            },
            {
              id: generateId('gift'),
              name: 'Artisan tea sampler',
              price: 32.5,
              bought: true,
              wrapped: false,
              store: 'Local tea shop',
              note: 'Herbal + Earl Grey',
              createdAt: now - 2800,
            },
            {
              id: generateId('gift'),
              name: 'Framed family photo',
              price: 25,
              bought: false,
              wrapped: false,
              store: '',
              note: '8x10 walnut frame',
              createdAt: now - 2700,
            },
          ],
        },
        {
          id: generateId('person'),
          name: 'Dad',
          budget: 120,
          createdAt: now - 2000,
          gifts: [
            {
              id: generateId('gift'),
              name: 'Insulated travel mug',
              price: 38,
              bought: true,
              wrapped: false,
              store: 'REI',
              note: 'Slate blue, 16oz',
              createdAt: now - 1900,
            },
            {
              id: generateId('gift'),
              name: 'Merino wool socks (2-pack)',
              price: 44,
              bought: false,
              wrapped: false,
              store: 'Darn Tough',
              note: 'Size L',
              createdAt: now - 1800,
            },
          ],
        },
        {
          id: generateId('person'),
          name: 'Alex',
          budget: null,
          createdAt: now - 1000,
          gifts: [
            {
              id: generateId('gift'),
              name: 'Board game — Wingspan',
              price: 54.99,
              bought: false,
              wrapped: false,
              store: '',
              note: '',
              createdAt: now - 900,
            },
          ],
        },
      ],
    });
  },
};
