import { storage } from './storage.js';
import {
  BUILD_INFO,
  registerServiceWorker,
  checkForAppUpdate,
  applyAppUpdate,
} from './version.js';

const currencyFmt = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatMoney(amount) {
  return currencyFmt.format(amount || 0);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function parseSafeUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      return { href: url.href, label: url.hostname.replace(/^www\./, '') };
    } catch {
      return null;
    }
  }
  return null;
}

// Application State
let data = null;
let prefs = storage.loadPrefs();
let expandedIds = new Set(prefs.expandedIds);
let activeFilter = 'all'; // 'all' | 'to-buy' | 'to-wrap' | 'done'
let updateReady = false;
let deferredInstallPrompt = null;
let toastTimer = null;
let undoHandler = null;
let confirmResolve = null;

// DOM References
const els = {
  grandTotal: document.getElementById('grandTotal'),
  spentTotal: document.getElementById('spentTotal'),
  remainingTotal: document.getElementById('remainingTotal'),
  boughtBar: document.getElementById('boughtBar'),
  wrappedBar: document.getElementById('wrappedBar'),
  summaryStats: document.getElementById('summaryStats'),
  addPersonForm: document.getElementById('addPersonForm'),
  personNameInput: document.getElementById('personNameInput'),
  personBudgetInput: document.getElementById('personBudgetInput'),
  controlsRow: document.getElementById('controlsRow'),
  filterPills: document.querySelectorAll('.filter-pill'),
  toggleAllBtn: document.getElementById('toggleAllBtn'),
  peopleList: document.getElementById('peopleList'),
  emptyState: document.getElementById('emptyState'),
  loadSampleBtn: document.getElementById('loadSampleBtn'),
  filterEmptyState: document.getElementById('filterEmptyState'),
  filterEmptyText: document.getElementById('filterEmptyText'),
  resetFilterBtn: document.getElementById('resetFilterBtn'),
  installBtn: document.getElementById('installBtn'),
  settingsBtn: document.getElementById('settingsBtn'),

  // Footer
  versionLabel: document.getElementById('versionLabel'),
  dateLabel: document.getElementById('dateLabel'),
  commitLabel: document.getElementById('commitLabel'),
  updateBtn: document.getElementById('updateBtn'),
  updateBtnText: document.getElementById('updateBtnText'),
  updateStatus: document.getElementById('updateStatus'),

  // Edit Gift Sheet
  giftSheetBackdrop: document.getElementById('giftSheetBackdrop'),
  editGiftForm: document.getElementById('editGiftForm'),
  editGiftPersonId: document.getElementById('editGiftPersonId'),
  editGiftId: document.getElementById('editGiftId'),
  editGiftName: document.getElementById('editGiftName'),
  editGiftPrice: document.getElementById('editGiftPrice'),
  editGiftStore: document.getElementById('editGiftStore'),
  editGiftNote: document.getElementById('editGiftNote'),
  editGiftBought: document.getElementById('editGiftBought'),
  editGiftWrapped: document.getElementById('editGiftWrapped'),
  deleteGiftBtn: document.getElementById('deleteGiftBtn'),

  // Edit Person Sheet
  personSheetBackdrop: document.getElementById('personSheetBackdrop'),
  editPersonForm: document.getElementById('editPersonForm'),
  editPersonId: document.getElementById('editPersonId'),
  editPersonName: document.getElementById('editPersonName'),
  editPersonBudget: document.getElementById('editPersonBudget'),
  deletePersonBtn: document.getElementById('deletePersonBtn'),

  // Settings Sheet
  settingsSheetBackdrop: document.getElementById('settingsSheetBackdrop'),
  themeButtons: document.querySelectorAll('.seg-btn[data-theme]'),
  exportBtn: document.getElementById('exportBtn'),
  importBtn: document.getElementById('importBtn'),
  importFileInput: document.getElementById('importFileInput'),
  clearAllBtn: document.getElementById('clearAllBtn'),

  // Confirm Delete Dialog
  confirmBackdrop: document.getElementById('confirmBackdrop'),
  confirmTitle: document.getElementById('confirmTitle'),
  confirmMessage: document.getElementById('confirmMessage'),
  confirmCancelBtn: document.getElementById('confirmCancelBtn'),
  confirmOkBtn: document.getElementById('confirmOkBtn'),

  // Toast
  toast: document.getElementById('toast'),
  toastText: document.getElementById('toastText'),
  toastUndoBtn: document.getElementById('toastUndoBtn'),
};

function applyTheme(theme) {
  prefs.theme = theme;
  if (theme === 'auto') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
  els.themeButtons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.theme === theme);
  });
  storage.savePrefs({ ...prefs, expandedIds: [...expandedIds] });
}

function savePrefsExpanded() {
  storage.savePrefs({ ...prefs, expandedIds: [...expandedIds] });
}

async function persistAndRender(focusPersonGiftInputId = null) {
  data = await storage.saveData(data);
  render();
  if (focusPersonGiftInputId) {
    const input = els.peopleList.querySelector(
      `[data-person-id="${CSS.escape(focusPersonGiftInputId)}"] .add-gift-name`
    );
    input?.focus();
  }
}

function showToast(message, onUndo = null) {
  clearTimeout(toastTimer);
  undoHandler = onUndo;
  els.toastText.textContent = message;
  els.toastUndoBtn.hidden = !onUndo;
  els.toast.hidden = false;
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
    undoHandler = null;
  }, onUndo ? 5000 : 2800);
}

function matchesFilter(gift, filter) {
  if (filter === 'to-buy') return !gift.bought;
  if (filter === 'to-wrap') return gift.bought && !gift.wrapped;
  if (filter === 'done') return gift.wrapped;
  return true;
}

function computeTotals() {
  let grandTotal = 0;
  let spentTotal = 0;
  let totalGifts = 0;
  let boughtGifts = 0;
  let wrappedGifts = 0;
  let toBuyCount = 0;
  let toWrapCount = 0;

  for (const person of data.people) {
    for (const gift of person.gifts) {
      totalGifts += 1;
      const price = gift.price ?? 0;
      grandTotal += price;
      if (gift.bought) {
        spentTotal += price;
        boughtGifts += 1;
      } else {
        toBuyCount += 1;
      }
      if (gift.wrapped) {
        wrappedGifts += 1;
      } else if (gift.bought) {
        toWrapCount += 1;
      }
    }
  }

  return {
    grandTotal,
    spentTotal,
    remainingTotal: Math.max(0, grandTotal - spentTotal),
    totalGifts,
    boughtGifts,
    wrappedGifts,
    toBuyCount,
    toWrapCount,
  };
}

function renderSummary(totals) {
  els.grandTotal.textContent = formatMoney(totals.grandTotal);
  els.spentTotal.textContent = formatMoney(totals.spentTotal);
  els.remainingTotal.textContent = formatMoney(totals.remainingTotal);

  const boughtPct = totals.totalGifts ? (totals.boughtGifts / totals.totalGifts) * 100 : 0;
  const wrappedPct = totals.totalGifts ? (totals.wrappedGifts / totals.totalGifts) * 100 : 0;
  els.boughtBar.style.width = `${boughtPct}%`;
  els.wrappedBar.style.width = `${wrappedPct}%`;

  const pCount = data.people.length;
  const personWord = pCount === 1 ? 'person' : 'people';
  const giftWord = totals.totalGifts === 1 ? 'gift' : 'gifts';

  if (totals.totalGifts === 0) {
    els.summaryStats.textContent = `${pCount} ${personWord} · 0 gifts`;
  } else {
    els.summaryStats.textContent =
      `${pCount} ${personWord} · ${totals.totalGifts} ${giftWord} · ` +
      `${totals.boughtGifts} bought · ${totals.wrappedGifts} wrapped`;
  }

  // Update filter pill counts
  document.querySelector('[data-count="all"]').textContent = String(totals.totalGifts);
  document.querySelector('[data-count="to-buy"]').textContent = String(totals.toBuyCount);
  document.querySelector('[data-count="to-wrap"]').textContent = String(totals.toWrapCount);
  document.querySelector('[data-count="done"]').textContent = String(totals.wrappedGifts);

  els.filterPills.forEach((pill) => {
    const active = pill.dataset.filter === activeFilter;
    pill.classList.toggle('is-active', active);
    pill.setAttribute('aria-selected', String(active));
  });
}

function buildPersonSubtitle(person) {
  const total = person.gifts.length;
  if (total === 0) return 'No gifts yet — tap to add';
  const toBuy = person.gifts.filter((g) => !g.bought).length;
  const toWrap = person.gifts.filter((g) => g.bought && !g.wrapped).length;
  const wrapped = person.gifts.filter((g) => g.wrapped).length;

  if (wrapped === total) {
    return `<span class="status-badge-done">All ${total} wrapped ✓</span>`;
  }

  const parts = [];
  if (toBuy > 0) parts.push(`${toBuy} to buy`);
  if (toWrap > 0) parts.push(`${toWrap} to wrap`);
  if (wrapped > 0) parts.push(`${wrapped} wrapped`);
  return parts.join(' · ');
}

function renderGiftRow(personId, gift) {
  const li = document.createElement('li');
  li.className = `gift-item${gift.wrapped ? ' is-wrapped' : ''}`;
  li.dataset.giftId = gift.id;

  const urlInfo = parseSafeUrl(gift.store);
  const metaParts = [];
  if (gift.price !== null) {
    metaParts.push(`<span class="gift-price">${escapeHtml(formatMoney(gift.price))}</span>`);
  }
  if (urlInfo) {
    metaParts.push(
      `<a class="gift-link" href="${escapeHtml(urlInfo.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(urlInfo.label)} ↗</a>`
    );
  } else if (gift.store) {
    metaParts.push(`<span>${escapeHtml(gift.store)}</span>`);
  }
  if (gift.note) {
    metaParts.push(`<span>${escapeHtml(gift.note)}</span>`);
  }

  li.innerHTML = `
    <div class="gift-main" role="button" tabindex="0" data-action="edit-gift" data-person-id="${escapeHtml(personId)}" data-gift-id="${escapeHtml(gift.id)}">
      <div class="gift-title">${escapeHtml(gift.name)}</div>
      ${metaParts.length ? `<div class="gift-meta">${metaParts.join(' · ')}</div>` : ''}
    </div>
    <div class="gift-toggles">
      <button
        type="button"
        class="status-btn${gift.bought ? ' is-bought' : ''}"
        data-action="toggle-bought"
        data-person-id="${escapeHtml(personId)}"
        data-gift-id="${escapeHtml(gift.id)}"
        aria-pressed="${gift.bought}"
        title="Mark as bought"
      >${gift.bought ? '✓ ' : ''}Bought</button>
      <button
        type="button"
        class="status-btn${gift.wrapped ? ' is-wrapped' : ''}"
        data-action="toggle-wrapped"
        data-person-id="${escapeHtml(personId)}"
        data-gift-id="${escapeHtml(gift.id)}"
        aria-pressed="${gift.wrapped}"
        title="Mark as wrapped"
      >${gift.wrapped ? '✓ ' : ''}Wrapped</button>
    </div>
  `;

  return li;
}

function renderPersonCard(person) {
  const filteredGifts = person.gifts.filter((g) => matchesFilter(g, activeFilter));
  if (activeFilter !== 'all' && filteredGifts.length === 0) {
    return null;
  }

  const isExpanded = activeFilter !== 'all' || expandedIds.has(person.id);
  const personSum = person.gifts.reduce((acc, g) => acc + (g.price ?? 0), 0);

  const card = document.createElement('article');
  card.className = `person-card${isExpanded ? ' is-expanded' : ''}`;
  card.dataset.personId = person.id;

  let budgetHtml = '';
  let budgetBarHtml = '';
  if (person.budget !== null && person.budget > 0) {
    const pct = Math.min(100, (personSum / person.budget) * 100);
    const isOver = personSum > person.budget;
    const isWarn = !isOver && pct >= 85;
    budgetHtml = `<div class="person-budget${isOver ? ' is-over' : ''}">of ${escapeHtml(formatMoney(person.budget))}</div>`;
    budgetBarHtml = `
      <div class="budget-bar" aria-hidden="true">
        <div class="budget-bar-fill${isOver ? ' is-over' : isWarn ? ' is-warn' : ''}" style="width: ${pct}%"></div>
      </div>
    `;
  }

  card.innerHTML = `
    <div class="person-header">
      <button
        type="button"
        class="person-toggle"
        data-action="toggle-person"
        data-person-id="${escapeHtml(person.id)}"
        aria-expanded="${isExpanded}"
      >
        <div class="person-info">
          <div class="person-name-row">
            <svg class="chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
            <span class="person-name">${escapeHtml(person.name)}</span>
          </div>
          <div class="person-sub">${buildPersonSubtitle(person)}</div>
        </div>
        <div class="person-sum-col">
          <div class="person-sum">${escapeHtml(formatMoney(personSum))}</div>
          ${budgetHtml}
        </div>
      </button>
      <button
        type="button"
        class="person-edit-btn"
        data-action="edit-person"
        data-person-id="${escapeHtml(person.id)}"
        aria-label="Edit ${escapeHtml(person.name)}"
        title="Edit person or budget"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 20h9"/>
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
        </svg>
      </button>
    </div>
    ${budgetBarHtml}
  `;

  if (isExpanded) {
    const body = document.createElement('div');
    body.className = 'person-body';

    if (activeFilter === 'all') {
      const form = document.createElement('form');
      form.className = 'add-gift-form';
      form.dataset.personId = person.id;
      form.autocomplete = 'off';
      form.innerHTML = `
        <input class="add-gift-name" type="text" placeholder="Add gift idea for ${escapeHtml(person.name)}..." maxlength="120" aria-label="Gift idea for ${escapeHtml(person.name)}" required>
        <input class="add-gift-price" type="number" inputmode="decimal" step="0.01" min="0" placeholder="$" aria-label="Gift price in dollars">
        <button class="add-gift-btn" type="submit" aria-label="Add gift">+</button>
      `;
      body.appendChild(form);
    }

    if (filteredGifts.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'person-no-gifts';
      empty.textContent = 'Type a gift idea above and press +';
      body.appendChild(empty);
    } else {
      const ul = document.createElement('ul');
      ul.className = 'gift-list';
      for (const gift of filteredGifts) {
        ul.appendChild(renderGiftRow(person.id, gift));
      }
      body.appendChild(ul);
    }

    card.appendChild(body);
  }

  return card;
}

function render() {
  const totals = computeTotals();
  renderSummary(totals);

  const hasPeople = data.people.length > 0;
  els.emptyState.hidden = hasPeople;
  els.controlsRow.hidden = !hasPeople;

  els.peopleList.innerHTML = '';

  if (!hasPeople) {
    els.filterEmptyState.hidden = true;
    return;
  }

  let renderedCards = 0;
  for (const person of data.people) {
    const card = renderPersonCard(person);
    if (card) {
      els.peopleList.appendChild(card);
      renderedCards += 1;
    }
  }

  if (renderedCards === 0 && activeFilter !== 'all') {
    const labels = {
      'to-buy': 'Everything on your list has been bought!',
      'to-wrap': 'Nothing waiting to be wrapped right now.',
      done: 'No wrapped gifts yet.',
    };
    els.filterEmptyText.textContent = labels[activeFilter] || 'Nothing matches this filter.';
    els.filterEmptyState.hidden = false;
  } else {
    els.filterEmptyState.hidden = true;
  }

  // Update Expand all / Collapse all label
  if (activeFilter !== 'all') {
    els.toggleAllBtn.hidden = true;
  } else {
    els.toggleAllBtn.hidden = data.people.length < 2;
    const allExpanded = data.people.every((p) => expandedIds.has(p.id));
    els.toggleAllBtn.textContent = allExpanded ? 'Collapse all' : 'Expand all';
  }
}

function closeConfirm(accepted) {
  els.confirmBackdrop.hidden = true;
  if (
    els.giftSheetBackdrop.hidden &&
    els.personSheetBackdrop.hidden &&
    els.settingsSheetBackdrop.hidden
  ) {
    document.body.style.overflow = '';
  }
  const resolve = confirmResolve;
  confirmResolve = null;
  resolve?.(accepted);
}

function confirmDelete({ title, message, confirmLabel = 'Delete' }) {
  if (confirmResolve) closeConfirm(false);
  els.confirmTitle.textContent = title;
  els.confirmMessage.textContent = message;
  els.confirmOkBtn.textContent = confirmLabel;
  els.confirmBackdrop.hidden = false;
  document.body.style.overflow = 'hidden';
  els.confirmCancelBtn.focus();
  return new Promise((resolve) => {
    confirmResolve = resolve;
  });
}

// Sheet helpers
function openSheet(backdropEl) {
  backdropEl.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeAllSheets() {
  els.giftSheetBackdrop.hidden = true;
  els.personSheetBackdrop.hidden = true;
  els.settingsSheetBackdrop.hidden = true;
  document.body.style.overflow = '';
}

function openEditGiftSheet(personId, giftId) {
  const person = data.people.find((p) => p.id === personId);
  const gift = person?.gifts.find((g) => g.id === giftId);
  if (!gift) return;

  els.editGiftPersonId.value = personId;
  els.editGiftId.value = giftId;
  els.editGiftName.value = gift.name;
  els.editGiftPrice.value = gift.price !== null ? String(gift.price) : '';
  els.editGiftStore.value = gift.store;
  els.editGiftNote.value = gift.note;
  els.editGiftBought.checked = gift.bought;
  els.editGiftWrapped.checked = gift.wrapped;

  openSheet(els.giftSheetBackdrop);
  els.editGiftName.focus();
}

function openEditPersonSheet(personId) {
  const person = data.people.find((p) => p.id === personId);
  if (!person) return;

  els.editPersonId.value = personId;
  els.editPersonName.value = person.name;
  els.editPersonBudget.value = person.budget !== null ? String(person.budget) : '';

  openSheet(els.personSheetBackdrop);
  els.editPersonName.focus();
}

// Event Listeners
els.addPersonForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = els.personNameInput.value.trim();
  if (!name) return;

  const budget = storage.sanitizeNumber(els.personBudgetInput.value);
  const newPerson = {
    id: storage.generateId('person'),
    name,
    budget,
    gifts: [],
    createdAt: Date.now(),
  };

  data.people.push(newPerson);
  expandedIds.add(newPerson.id);
  activeFilter = 'all';
  savePrefsExpanded();

  els.personNameInput.value = '';
  els.personBudgetInput.value = '';

  await persistAndRender(newPerson.id);
});

els.peopleList.addEventListener('submit', async (e) => {
  const form = e.target.closest('.add-gift-form');
  if (!form) return;
  e.preventDefault();

  const personId = form.dataset.personId;
  const nameInput = form.querySelector('.add-gift-name');
  const priceInput = form.querySelector('.add-gift-price');
  const name = nameInput.value.trim();
  if (!name) return;

  const person = data.people.find((p) => p.id === personId);
  if (!person) return;

  person.gifts.unshift({
    id: storage.generateId('gift'),
    name,
    price: storage.sanitizeNumber(priceInput.value),
    bought: false,
    wrapped: false,
    store: '',
    note: '',
    createdAt: Date.now(),
  });

  await persistAndRender(personId);
});

els.peopleList.addEventListener('click', async (e) => {
  // Let external store links open normally without opening the edit sheet
  if (e.target.closest('a.gift-link')) return;

  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;

  const action = actionEl.dataset.action;
  const personId = actionEl.dataset.personId;
  const giftId = actionEl.dataset.giftId;

  if (action === 'toggle-person') {
    if (activeFilter !== 'all') return;
    if (expandedIds.has(personId)) {
      expandedIds.delete(personId);
    } else {
      expandedIds.add(personId);
    }
    savePrefsExpanded();
    render();
    return;
  }

  if (action === 'edit-person') {
    openEditPersonSheet(personId);
    return;
  }

  if (action === 'edit-gift') {
    openEditGiftSheet(personId, giftId);
    return;
  }

  if (action === 'toggle-bought' || action === 'toggle-wrapped') {
    const person = data.people.find((p) => p.id === personId);
    const gift = person?.gifts.find((g) => g.id === giftId);
    if (!gift) return;

    if (action === 'toggle-bought') {
      gift.bought = !gift.bought;
      if (!gift.bought) gift.wrapped = false;
    } else {
      gift.wrapped = !gift.wrapped;
      if (gift.wrapped) gift.bought = true;
    }

    await persistAndRender();
  }
});

els.peopleList.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const giftMain = e.target.closest('.gift-main[data-action="edit-gift"]');
  if (!giftMain) return;
  e.preventDefault();
  openEditGiftSheet(giftMain.dataset.personId, giftMain.dataset.giftId);
});

// Filters & Expand/Collapse All
els.filterPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    activeFilter = pill.dataset.filter;
    render();
  });
});

els.resetFilterBtn.addEventListener('click', () => {
  activeFilter = 'all';
  render();
});

els.toggleAllBtn.addEventListener('click', () => {
  const allExpanded = data.people.every((p) => expandedIds.has(p.id));
  if (allExpanded) {
    expandedIds.clear();
  } else {
    data.people.forEach((p) => expandedIds.add(p.id));
  }
  savePrefsExpanded();
  render();
});

// Sample Data Button
els.loadSampleBtn.addEventListener('click', async () => {
  data = storage.createSampleData();
  expandedIds = new Set(data.people.slice(0, 2).map((p) => p.id));
  savePrefsExpanded();
  await persistAndRender();
  showToast('Sample family loaded');
});

// Edit Gift Sheet Events
els.editGiftWrapped.addEventListener('change', () => {
  if (els.editGiftWrapped.checked) {
    els.editGiftBought.checked = true;
  }
});

els.editGiftBought.addEventListener('change', () => {
  if (!els.editGiftBought.checked) {
    els.editGiftWrapped.checked = false;
  }
});

els.editGiftForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const person = data.people.find((p) => p.id === els.editGiftPersonId.value);
  const gift = person?.gifts.find((g) => g.id === els.editGiftId.value);
  if (!gift) return;

  const name = els.editGiftName.value.trim();
  if (!name) return;

  gift.name = name;
  gift.price = storage.sanitizeNumber(els.editGiftPrice.value);
  gift.store = els.editGiftStore.value.trim();
  gift.note = els.editGiftNote.value.trim();
  gift.wrapped = els.editGiftWrapped.checked;
  gift.bought = gift.wrapped ? true : els.editGiftBought.checked;

  closeAllSheets();
  await persistAndRender();
});

els.deleteGiftBtn.addEventListener('click', async () => {
  const personId = els.editGiftPersonId.value;
  const giftId = els.editGiftId.value;
  const person = data.people.find((p) => p.id === personId);
  if (!person) return;

  const idx = person.gifts.findIndex((g) => g.id === giftId);
  if (idx === -1) return;

  const gift = person.gifts[idx];
  const confirmed = await confirmDelete({
    title: 'Delete gift?',
    message: `Are you sure you want to delete "${gift.name}" from ${person.name}’s list?`,
    confirmLabel: 'Delete',
  });
  if (!confirmed) return;

  const [removed] = person.gifts.splice(idx, 1);
  closeAllSheets();
  await persistAndRender();

  showToast(`Deleted "${removed.name}"`, async () => {
    const target = data.people.find((p) => p.id === personId);
    if (!target) return;
    target.gifts.splice(Math.min(idx, target.gifts.length), 0, removed);
    await persistAndRender();
  });
});

// Edit Person Sheet Events
els.editPersonForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const person = data.people.find((p) => p.id === els.editPersonId.value);
  if (!person) return;

  const name = els.editPersonName.value.trim();
  if (!name) return;

  person.name = name;
  person.budget = storage.sanitizeNumber(els.editPersonBudget.value);

  closeAllSheets();
  await persistAndRender();
});

els.deletePersonBtn.addEventListener('click', async () => {
  const personId = els.editPersonId.value;
  const idx = data.people.findIndex((p) => p.id === personId);
  if (idx === -1) return;

  const person = data.people[idx];
  const giftCount = person.gifts.length;
  const giftNote =
    giftCount > 0
      ? ` and ${giftCount === 1 ? 'their 1 gift' : `all ${giftCount} of their gifts`}`
      : '';
  const confirmed = await confirmDelete({
    title: `Remove ${person.name}?`,
    message: `Are you sure you want to remove ${person.name}${giftNote}?`,
    confirmLabel: 'Remove',
  });
  if (!confirmed) return;

  const [removed] = data.people.splice(idx, 1);
  expandedIds.delete(personId);
  savePrefsExpanded();
  closeAllSheets();
  await persistAndRender();

  showToast(`Removed ${removed.name}`, async () => {
    data.people.splice(Math.min(idx, data.people.length), 0, removed);
    expandedIds.add(removed.id);
    savePrefsExpanded();
    await persistAndRender();
  });
});

// Settings & Backup Sheet Events
els.settingsBtn.addEventListener('click', () => {
  openSheet(els.settingsSheetBackdrop);
});

els.themeButtons.forEach((btn) => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
});

els.exportBtn.addEventListener('click', () => {
  const json = storage.exportJson(data);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `gift-tracker-backup-${today}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup exported');
});

els.importBtn.addEventListener('click', () => {
  els.importFileInput.value = '';
  els.importFileInput.click();
});

els.importFileInput.addEventListener('change', async () => {
  const file = els.importFileInput.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const imported = storage.parseImportedJson(text);
    const previous = structuredClone(data);
    data = imported;
    expandedIds = new Set(data.people.slice(0, 2).map((p) => p.id));
    savePrefsExpanded();
    closeAllSheets();
    await persistAndRender();
    showToast(`Imported ${data.people.length} people`, async () => {
      data = previous;
      await persistAndRender();
    });
  } catch (err) {
    showToast(err?.message || 'Could not import file');
  }
});

els.clearAllBtn.addEventListener('click', async () => {
  if (data.people.length === 0) {
    closeAllSheets();
    return;
  }

  const totalPeople = data.people.length;
  const totalGifts = data.people.reduce((sum, p) => sum + p.gifts.length, 0);
  const confirmed = await confirmDelete({
    title: 'Clear entire list?',
    message: `This will remove ${totalPeople} ${totalPeople === 1 ? 'person' : 'people'} and ${totalGifts} ${totalGifts === 1 ? 'gift' : 'gifts'} from this device.`,
    confirmLabel: 'Clear all',
  });
  if (!confirmed) return;

  const previous = structuredClone(data);
  data.people = [];
  expandedIds.clear();
  activeFilter = 'all';
  savePrefsExpanded();
  closeAllSheets();
  await persistAndRender();
  showToast('Cleared all gifts', async () => {
    data = previous;
    await persistAndRender();
  });
});

// Confirm Delete Dialog Events
els.confirmCancelBtn.addEventListener('click', () => closeConfirm(false));
els.confirmOkBtn.addEventListener('click', () => closeConfirm(true));
els.confirmBackdrop.addEventListener('click', (e) => {
  if (e.target === els.confirmBackdrop) closeConfirm(false);
});

// Close sheets via backdrop, X button, or Escape
document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
  btn.addEventListener('click', closeAllSheets);
});

[els.giftSheetBackdrop, els.personSheetBackdrop, els.settingsSheetBackdrop].forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeAllSheets();
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!els.confirmBackdrop.hidden) {
    closeConfirm(false);
    return;
  }
  closeAllSheets();
});

// Toast Undo
els.toastUndoBtn.addEventListener('click', async () => {
  const fn = undoHandler;
  undoHandler = null;
  clearTimeout(toastTimer);
  els.toast.hidden = true;
  if (fn) await fn();
});

// PWA Install Prompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  els.installBtn.hidden = false;
});

els.installBtn.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  els.installBtn.hidden = true;
});

window.addEventListener('appinstalled', () => {
  els.installBtn.hidden = true;
  showToast('App installed!');
});

// Footer Version & Update Button
function renderBuildInfo() {
  els.versionLabel.textContent = `v${BUILD_INFO.version}`;
  els.dateLabel.textContent = BUILD_INFO.date;
  els.commitLabel.textContent = BUILD_INFO.commit.slice(0, 7);
}

function markUpdateReady(message = 'Update available — tap to reload') {
  updateReady = true;
  els.updateBtn.classList.add('is-ready');
  els.updateBtnText.textContent = 'Update & reload';
  els.updateStatus.textContent = message;
  els.updateStatus.classList.add('is-good');
}

els.updateBtn.addEventListener('click', async () => {
  if (updateReady) {
    els.updateBtnText.textContent = 'Updating...';
    await applyAppUpdate();
    return;
  }

  els.updateBtn.classList.add('is-checking');
  els.updateBtn.disabled = true;
  els.updateBtnText.textContent = 'Checking...';
  els.updateStatus.textContent = '';
  els.updateStatus.classList.remove('is-good');

  const result = await checkForAppUpdate();

  els.updateBtn.classList.remove('is-checking');
  els.updateBtn.disabled = false;

  if (result.status === 'update-available') {
    markUpdateReady(result.message);
  } else {
    els.updateBtnText.textContent = 'Check for update';
    els.updateStatus.textContent = result.message;
    if (result.status === 'up-to-date') {
      els.updateStatus.classList.add('is-good');
    }
  }
});

// Boot
async function init() {
  applyTheme(prefs.theme);
  renderBuildInfo();
  data = await storage.loadData();
  render();

  registerServiceWorker(() => {
    markUpdateReady('New version downloaded — tap to reload');
  });
}

init();
