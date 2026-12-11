(function () {
  'use strict';

  /**
   * Unified async data adapter (window.AppDB).
   * Currently backed by localStorage in "local" mode.
   * All UI code talks strictly to window.AppDB so upgrading to Firebase Firestore
   * later requires zero UI changes.
   */

  var ITEMS_KEY = 'gift_tracker_items_v2';
  var SETTINGS_KEY = 'gift_tracker_settings_v2';
  var LEGACY_KEY = 'gift_tracker_data_v1';

  var itemSubscribers = [];
  var settingSubscribers = [];

  function generateId(prefix) {
    var p = prefix || 'id';
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return p + '_' + crypto.randomUUID().slice(0, 8);
    }
    return p + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function sanitizeNumber(value) {
    if (value === '' || value === null || value === undefined) return null;
    var parsed = parseFloat(value);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.round(parsed * 100) / 100;
  }

  function normalizeGift(raw, ownerId) {
    var wrapped = Boolean(raw && raw.wrapped);
    var bought = wrapped ? true : Boolean(raw && raw.bought);
    var splitWith = [];
    if (Array.isArray(raw && raw.splitWith)) {
      raw.splitWith.forEach(function (pid) {
        if (typeof pid === 'string' && pid && pid !== ownerId && splitWith.indexOf(pid) === -1) {
          splitWith.push(pid);
        }
      });
    }
    return {
      id: raw && typeof raw.id === 'string' && raw.id ? raw.id : generateId('gift'),
      name: String((raw && raw.name) || '').trim(),
      price: sanitizeNumber(raw && raw.price),
      bought: bought,
      wrapped: wrapped,
      store: String((raw && raw.store) || '').trim(),
      note: String((raw && raw.note) || '').trim(),
      splitWith: splitWith,
      createdAt: raw && typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    };
  }

  function normalizePerson(raw) {
    var personId = raw && typeof raw.id === 'string' && raw.id ? raw.id : generateId('person');
    var gifts = Array.isArray(raw && raw.gifts)
      ? raw.gifts.map(function (g) { return normalizeGift(g, personId); }).filter(function (g) { return g.name.length > 0; })
      : [];
    var giftOrder = [];
    if (Array.isArray(raw && raw.giftOrder)) {
      raw.giftOrder.forEach(function (gid) {
        if (typeof gid === 'string' && gid && giftOrder.indexOf(gid) === -1) {
          giftOrder.push(gid);
        }
      });
    }
    return {
      id: personId,
      name: String((raw && raw.name) || '').trim(),
      budget: sanitizeNumber(raw && raw.budget),
      gifts: gifts,
      giftOrder: giftOrder,
      createdAt: raw && typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
      updatedAt: Date.now(),
    };
  }

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function readItems() {
    try {
      var raw = localStorage.getItem(ITEMS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map(normalizePerson).filter(function (p) { return p.name.length > 0; });
        }
      }
      // Seamless one-time migration from v1 storage key if present
      var legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        var legacyData = JSON.parse(legacy);
        if (legacyData && Array.isArray(legacyData.people)) {
          var migrated = legacyData.people.map(normalizePerson).filter(function (p) { return p.name.length > 0; });
          localStorage.setItem(ITEMS_KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
      return [];
    } catch (err) {
      console.error('AppDB readItems error:', err);
      return [];
    }
  }

  function writeItems(items) {
    var clean = items.map(normalizePerson).filter(function (p) { return p.name.length > 0; });
    localStorage.setItem(ITEMS_KEY, JSON.stringify(clean));
    notifyItems(clean);
    return clean;
  }

  function readSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      var base = { title: 'Christmas Gifts', year: new Date().getFullYear() };
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      return Object.assign(base, parsed || {});
    } catch (err) {
      return { title: 'Christmas Gifts', year: new Date().getFullYear() };
    }
  }

  function writeSettings(settings) {
    var next = Object.assign(readSettings(), settings || {});
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    notifySettings(next);
    return next;
  }

  function notifyItems(items) {
    var snapshot = clone(items);
    itemSubscribers.forEach(function (fn) {
      try { fn(snapshot); } catch (e) { console.error(e); }
    });
  }

  function notifySettings(settings) {
    var snapshot = clone(settings);
    settingSubscribers.forEach(function (fn) {
      try { fn(snapshot); } catch (e) { console.error(e); }
    });
  }

  // Sync across open tabs in local mode
  window.addEventListener('storage', function (e) {
    if (e.key === ITEMS_KEY) notifyItems(readItems());
    if (e.key === SETTINGS_KEY) notifySettings(readSettings());
  });

  window.AppDB = {
    mode: 'local',
    generateId: generateId,
    sanitizeNumber: sanitizeNumber,

    init: function () {
      return Promise.resolve({ mode: 'local' });
    },

    onAuthChange: function (cb) {
      if (typeof cb === 'function') {
        cb({ user: { local: true }, isAdmin: true });
      }
      return function () {};
    },

    signInWithGoogle: function () {
      return Promise.reject(new Error('Google Sign-In requires Firebase mode.'));
    },

    signOut: function () {
      return Promise.resolve();
    },

    subscribeItems: function (onData, onError) {
      try {
        itemSubscribers.push(onData);
        onData(clone(readItems()));
      } catch (err) {
        if (onError) onError(err);
      }
      return function unsubscribe() {
        itemSubscribers = itemSubscribers.filter(function (fn) { return fn !== onData; });
      };
    },

    subscribeSettings: function (onData, onError) {
      try {
        settingSubscribers.push(onData);
        onData(clone(readSettings()));
      } catch (err) {
        if (onError) onError(err);
      }
      return function unsubscribe() {
        settingSubscribers = settingSubscribers.filter(function (fn) { return fn !== onData; });
      };
    },

    saveItem: function (item) {
      var items = readItems();
      var normalized = normalizePerson(item);
      var idx = items.findIndex(function (p) { return p.id === normalized.id; });
      if (idx >= 0) {
        items[idx] = normalized;
      } else {
        items.push(normalized);
      }
      writeItems(items);
      return Promise.resolve(clone(normalized));
    },

    deleteItem: function (id) {
      var items = readItems();
      var next = items.filter(function (p) { return p.id !== id; });
      writeItems(next);
      return Promise.resolve();
    },

    batchImportItems: function (newItems, options) {
      var replace = Boolean(options && options.replace);
      var incoming = Array.isArray(newItems) ? newItems.map(normalizePerson) : [];
      if (replace) {
        var saved = writeItems(incoming);
        return Promise.resolve(clone(saved));
      }
      // Merge by id
      var existing = readItems();
      var byId = {};
      existing.forEach(function (p) { byId[p.id] = p; });
      incoming.forEach(function (p) { byId[p.id] = p; });
      var merged = Object.keys(byId).map(function (k) { return byId[k]; });
      var out = writeItems(merged);
      return Promise.resolve(clone(out));
    },

    clearAllItems: function () {
      writeItems([]);
      return Promise.resolve();
    },

    saveSettings: function (settings) {
      return Promise.resolve(clone(writeSettings(settings)));
    },

    exportAllData: function () {
      return Promise.resolve({
        app: 'gift-tracker',
        version: 2,
        exportedAt: new Date().toISOString(),
        settings: readSettings(),
        items: readItems(),
      });
    },

    restoreBackup: function (bundle, options) {
      if (!bundle || typeof bundle !== 'object') {
        return Promise.reject(new Error('Invalid backup JSON file.'));
      }
      var list = Array.isArray(bundle.items)
        ? bundle.items
        : Array.isArray(bundle.people)
          ? bundle.people
          : null;
      if (!list) {
        return Promise.reject(new Error('Backup file is missing a people/items list.'));
      }
      if (bundle.settings && typeof bundle.settings === 'object') {
        writeSettings(bundle.settings);
      }
      return this.batchImportItems(list, options || { replace: false });
    },
  };
})();
