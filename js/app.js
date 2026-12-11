(function () {
  'use strict';

  var BUILD_INFO = window.BUILD_INFO || { version: 'v1.0.2', updatedAt: '' };
  var DISPLAY_PREFS_KEY = 'gift_tracker_display_v2';
  var EXPANDED_KEY = 'gift_tracker_expanded_v2';
  var PREV_VERSION_KEY = 'gift-tracker-prev-version';

  var THEME_COLORS = {
    paper: '#F6F2E9',
    sepia: '#EFE5D1',
    night: '#191816',
  };

  var currencyFmt = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // App state
  var state = {
    route: 'list',
    people: [],
    settings: { title: 'Christmas Gifts', year: new Date().getFullYear() },
    filter: 'all', // 'all' | 'to-buy' | 'to-wrap' | 'done'
    privacyHidden: false, // Always defaults to shown on startup
    expandedIds: loadExpandedIds(),
    display: loadDisplayPrefs(),
    buildInfo: {
      version: BUILD_INFO.version,
      updatedAt: BUILD_INFO.updatedAt || '',
      sha: '',
      fullSha: '',
      deployedAt: '',
      repoUrl: '',
    },
    deferredInstall: null,
  };

  var toastTimer = null;
  var undoHandler = null;
  var confirmResolve = null;

  // DOM references
  var els = {
    viewRoot: document.getElementById('viewRoot'),
    modeBadge: document.getElementById('modeBadge'),
    installBtn: document.getElementById('installBtn'),
    privacyBtn: document.getElementById('privacyBtn'),
    aaBtn: document.getElementById('aaBtn'),
    aaPopover: document.getElementById('aaPopover'),
    themeColorMeta: document.querySelector('meta[name="theme-color"]'),

    // Footer
    footerStamp: document.getElementById('footerStamp'),
    refreshAppBtn: document.getElementById('refreshAppBtn'),
    refreshBtnLabel: document.getElementById('refreshBtnLabel'),

    // Edit Gift Modal
    giftModalBackdrop: document.getElementById('giftModalBackdrop'),
    editGiftForm: document.getElementById('editGiftForm'),
    editGiftPersonId: document.getElementById('editGiftPersonId'),
    editGiftId: document.getElementById('editGiftId'),
    editGiftName: document.getElementById('editGiftName'),
    editGiftPrice: document.getElementById('editGiftPrice'),
    editGiftStore: document.getElementById('editGiftStore'),
    editGiftNote: document.getElementById('editGiftNote'),
    editGiftSplitSection: document.getElementById('editGiftSplitSection'),
    editGiftSplitList: document.getElementById('editGiftSplitList'),
    editGiftSplitSummary: document.getElementById('editGiftSplitSummary'),
    editGiftBought: document.getElementById('editGiftBought'),
    editGiftWrapped: document.getElementById('editGiftWrapped'),
    deleteGiftBtn: document.getElementById('deleteGiftBtn'),

    // Edit Person Modal
    personModalBackdrop: document.getElementById('personModalBackdrop'),
    editPersonForm: document.getElementById('editPersonForm'),
    editPersonId: document.getElementById('editPersonId'),
    editPersonName: document.getElementById('editPersonName'),
    editPersonBudget: document.getElementById('editPersonBudget'),
    deletePersonBtn: document.getElementById('deletePersonBtn'),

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

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function formatMoney(amount) {
    return currencyFmt.format(amount || 0);
  }

  function displayMoney(amount) {
    return state.privacyHidden ? '$•••' : formatMoney(amount);
  }

  function syncPrivacyUI() {
    if (!els.privacyBtn) return;
    var hidden = state.privacyHidden;
    els.privacyBtn.setAttribute('aria-pressed', String(hidden));
    els.privacyBtn.setAttribute('aria-label', hidden ? 'Show gifts and prices' : 'Hide gifts and prices');
    els.privacyBtn.setAttribute('title', hidden ? 'Show gifts and prices' : 'Hide gifts and prices');
    var openIcon = els.privacyBtn.querySelector('.eye-open-icon');
    var offIcon = els.privacyBtn.querySelector('.eye-off-icon');
    if (openIcon) openIcon.hidden = hidden;
    if (offIcon) offIcon.hidden = !hidden;
  }

  function setPrivacyHidden(hidden) {
    state.privacyHidden = Boolean(hidden);
    if (state.privacyHidden) {
      closeModals();
    }
    syncPrivacyUI();
    renderCurrentRoute();
  }

  function renderPrivacyBannerHtml() {
    if (!state.privacyHidden) return '';
    return (
      '<div class="privacy-banner" role="status">' +
        '<span>Gifts &amp; prices hidden</span>' +
        '<button type="button" class="btn btn-primary" data-privacy-show="1">Show</button>' +
      '</div>'
    );
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseSafeUrl(value) {
    var trimmed = String(value || '').trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
    try {
      var u = new URL(trimmed);
      return { href: u.href, label: u.hostname.replace(/^www\./, '') };
    } catch (e) {
      return null;
    }
  }

  function formatDeployDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, {
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function loadDisplayPrefs() {
    try {
      var raw = JSON.parse(localStorage.getItem(DISPLAY_PREFS_KEY) || '{}');
      return {
        theme: ['paper', 'sepia', 'night'].indexOf(raw.theme) >= 0 ? raw.theme : 'paper',
        size: ['compact', 'standard', 'large'].indexOf(raw.size) >= 0 ? raw.size : 'standard',
        spacing: ['compact', 'standard', 'relaxed'].indexOf(raw.spacing) >= 0 ? raw.spacing : 'standard',
      };
    } catch (e) {
      return { theme: 'paper', size: 'standard', spacing: 'standard' };
    }
  }

  function saveDisplayPrefs() {
    try {
      localStorage.setItem(DISPLAY_PREFS_KEY, JSON.stringify(state.display));
    } catch (e) { /* ignore */ }
  }

  function loadExpandedIds() {
    try {
      var arr = JSON.parse(localStorage.getItem(EXPANDED_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) {
      return new Set();
    }
  }

  function saveExpandedIds() {
    try {
      localStorage.setItem(EXPANDED_KEY, JSON.stringify(Array.from(state.expandedIds)));
    } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------------
     Aa Display Controller (Paper / Sepia / Night + Font Size + Line Spacing)
     ------------------------------------------------------------------------ */
  function applyDisplayPrefs() {
    var root = document.documentElement;
    root.setAttribute('data-theme', state.display.theme);
    root.setAttribute('data-size', state.display.size);
    root.setAttribute('data-spacing', state.display.spacing);

    if (els.themeColorMeta) {
      els.themeColorMeta.setAttribute('content', THEME_COLORS[state.display.theme] || THEME_COLORS.paper);
    }

    els.aaPopover.querySelectorAll('[data-set-theme]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-set-theme') === state.display.theme);
    });
    els.aaPopover.querySelectorAll('[data-set-size]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-set-size') === state.display.size);
    });
    els.aaPopover.querySelectorAll('[data-set-spacing]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-set-spacing') === state.display.spacing);
    });
  }

  function setAaOpen(open) {
    els.aaPopover.hidden = !open;
    els.aaBtn.setAttribute('aria-expanded', String(open));
  }

  /* ------------------------------------------------------------------------
     Toast & Confirm Delete Dialog
     ------------------------------------------------------------------------ */
  function showToast(message, onUndo) {
    clearTimeout(toastTimer);
    undoHandler = onUndo || null;
    els.toastText.textContent = message;
    els.toastUndoBtn.hidden = !undoHandler;
    els.toast.hidden = false;
    toastTimer = setTimeout(function () {
      els.toast.hidden = true;
      undoHandler = null;
    }, undoHandler ? 5000 : 2800);
  }

  function closeConfirm(accepted) {
    els.confirmBackdrop.hidden = true;
    if (els.giftModalBackdrop.hidden && els.personModalBackdrop.hidden) {
      document.body.style.overflow = '';
    }
    var fn = confirmResolve;
    confirmResolve = null;
    if (fn) fn(accepted);
  }

  function confirmDelete(opts) {
    if (confirmResolve) closeConfirm(false);
    els.confirmTitle.textContent = opts.title || 'Confirm delete';
    els.confirmMessage.textContent = opts.message || 'Are you sure?';
    els.confirmOkBtn.textContent = opts.confirmLabel || 'Delete';
    els.confirmBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    els.confirmCancelBtn.focus();
    return new Promise(function (resolve) {
      confirmResolve = resolve;
    });
  }

  /* ------------------------------------------------------------------------
     Calculations
     ------------------------------------------------------------------------ */
  function matchesFilter(gift, filter) {
    if (filter === 'to-buy') return !gift.bought;
    if (filter === 'to-wrap') return gift.bought && !gift.wrapped;
    if (filter === 'done') return gift.wrapped;
    return true;
  }

  function buildPeopleById(people) {
    var map = {};
    people.forEach(function (p) { map[p.id] = p; });
    return map;
  }

  function getGiftParticipants(ownerId, gift, peopleById) {
    var list = [ownerId];
    if (Array.isArray(gift.splitWith)) {
      gift.splitWith.forEach(function (pid) {
        if (pid && pid !== ownerId && peopleById[pid] && list.indexOf(pid) === -1) {
          list.push(pid);
        }
      });
    }
    return list;
  }

  /**
   * Splits gift.price evenly across participants to the exact cent so the sum
   * of individual shares always equals gift.price with zero rounding drift.
   */
  function getSplitShare(price, participantIndex, participantCount) {
    if (price === null || price === undefined) return null;
    if (participantCount <= 1) return price;
    var totalCents = Math.round(price * 100);
    var base = Math.floor(totalCents / participantCount);
    var rem = totalCents % participantCount;
    return (base + (participantIndex < rem ? 1 : 0)) / 100;
  }

  /**
   * Returns all gift entries belonging to a person (both owned and shared with
   * them via splitWith), with that person's exact split share precomputed.
   */
  function getEntriesForPerson(personId, people, peopleById) {
    var map = peopleById || buildPeopleById(people);
    var targetPerson = map[personId];
    var orderList = targetPerson && Array.isArray(targetPerson.giftOrder) ? targetPerson.giftOrder : [];
    var orderIndex = {};
    orderList.forEach(function (gid, i) { orderIndex[gid] = i; });
    var hasCustomOrder = orderList.length > 0;

    var entries = [];

    people.forEach(function (owner) {
      owner.gifts.forEach(function (gift, ownedIdx) {
        var participants = getGiftParticipants(owner.id, gift, map);
        var idx = participants.indexOf(personId);
        if (idx === -1) return;
        entries.push({
          ownerId: owner.id,
          gift: gift,
          ownedIdx: owner.id === personId ? ownedIdx : -1,
          participants: participants,
          sharePrice: getSplitShare(gift.price, idx, participants.length),
          isSplit: participants.length > 1,
        });
      });
    });

    entries.sort(function (a, b) {
      if (hasCustomOrder) {
        var aHas = Object.prototype.hasOwnProperty.call(orderIndex, a.gift.id);
        var bHas = Object.prototype.hasOwnProperty.call(orderIndex, b.gift.id);
        if (aHas && bHas) return orderIndex[a.gift.id] - orderIndex[b.gift.id];
        if (!aHas && bHas) return -1;
        if (aHas && !bHas) return 1;
      }
      return (b.gift.createdAt || 0) - (a.gift.createdAt || 0);
    });
    return entries;
  }

  function computeTotals(people) {
    var grandTotal = 0;
    var spentTotal = 0;
    var totalBudget = 0;
    var hasAnyBudget = false;
    var totalGifts = 0;
    var boughtGifts = 0;
    var wrappedGifts = 0;
    var toBuyCount = 0;
    var toWrapCount = 0;

    people.forEach(function (person) {
      if (person.budget !== null && person.budget > 0) {
        totalBudget += person.budget;
        hasAnyBudget = true;
      }
      person.gifts.forEach(function (gift) {
        totalGifts += 1;
        var price = gift.price || 0;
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
      });
    });

    return {
      grandTotal: grandTotal,
      spentTotal: spentTotal,
      remainingTotal: Math.max(0, grandTotal - spentTotal),
      totalBudget: totalBudget,
      hasAnyBudget: hasAnyBudget,
      totalGifts: totalGifts,
      boughtGifts: boughtGifts,
      wrappedGifts: wrappedGifts,
      toBuyCount: toBuyCount,
      toWrapCount: toWrapCount,
    };
  }

  /* ------------------------------------------------------------------------
     Router + Scroll Position Memory
     ------------------------------------------------------------------------ */
  function parseRouteFromHash() {
    var h = (window.location.hash || '#list').replace(/^#/, '').split('/')[0].toLowerCase();
    if (h === '' || h === 'home' || h === 'list') return 'list';
    if (h === 'totals' || h === 'summary') return 'totals';
    if (h === 'settings' || h === 'admin' || h === 'backup') return 'settings';
    if (h === 'guide') return 'guide';
    return 'list';
  }

  function saveScrollForRoute(route) {
    try {
      sessionStorage.setItem('gift_scroll_' + route, String(window.scrollY || 0));
    } catch (e) { /* ignore */ }
  }

  function restoreScrollForRoute(route) {
    try {
      var saved = parseInt(sessionStorage.getItem('gift_scroll_' + route) || '0', 10);
      window.scrollTo(0, Number.isFinite(saved) ? saved : 0);
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  function updateNavHighlight(route) {
    document.querySelectorAll('[data-route-link]').forEach(function (a) {
      var target = a.getAttribute('data-route-link');
      var active = target === route;
      a.classList.toggle('is-active', active);
      if (active) {
        a.setAttribute('aria-current', 'page');
      } else {
        a.removeAttribute('aria-current');
      }
    });
  }

  function navigateToRoute(nextRoute, isHashChange) {
    if (state.route !== nextRoute) {
      saveScrollForRoute(state.route);
      if (state.route === 'settings' && window.AppAdmin) {
        window.AppAdmin.resetOpenState();
      }
      state.route = nextRoute;
    }
    updateNavHighlight(state.route);
    renderCurrentRoute();
    if (isHashChange) {
      requestAnimationFrame(function () {
        restoreScrollForRoute(state.route);
      });
    }
  }

  /* ------------------------------------------------------------------------
     View: Gifts List (#list)
     ------------------------------------------------------------------------ */
  function buildPersonSubtitle(entries) {
    var total = entries.length;
    if (total === 0) return 'No gifts yet — tap to add';
    var toBuy = 0;
    var toWrap = 0;
    var wrapped = 0;
    entries.forEach(function (entry) {
      var g = entry.gift;
      if (g.wrapped) wrapped += 1;
      else if (g.bought) toWrap += 1;
      else toBuy += 1;
    });
    if (wrapped === total) {
      return '<span class="status-complete">All ' + total + ' wrapped ✓</span>';
    }
    var parts = [];
    if (toBuy > 0) parts.push(toBuy + ' to buy');
    if (toWrap > 0) parts.push(toWrap + ' to wrap');
    if (wrapped > 0) parts.push(wrapped + ' wrapped');
    return parts.join(' · ');
  }

  function renderGiftRowHtml(viewPersonId, entry, peopleById) {
    var gift = entry.gift;
    var ownerId = entry.ownerId;

    if (state.privacyHidden) {
      return (
        '<li class="gift-item' + (gift.wrapped ? ' is-wrapped' : '') + '" data-gift-id="' + escapeHtml(gift.id) + '" data-view-person-id="' + escapeHtml(viewPersonId) + '">' +
          '<div class="gift-main" role="button" tabindex="0" data-action="edit-gift" data-person-id="' + escapeHtml(ownerId) + '" data-gift-id="' + escapeHtml(gift.id) + '">' +
            '<div class="gift-title is-masked">••••••••</div>' +
            (entry.sharePrice !== null ? '<div class="gift-meta"><span class="is-masked">$•••</span></div>' : '') +
          '</div>' +
          '<div class="gift-toggles">' +
            '<button type="button" class="status-toggle' + (gift.bought ? ' is-bought' : '') + '" data-action="toggle-bought" data-person-id="' + escapeHtml(ownerId) + '" data-gift-id="' + escapeHtml(gift.id) + '" aria-pressed="' + gift.bought + '">' +
              (gift.bought ? '✓ ' : '') + 'Bought' +
            '</button>' +
            '<button type="button" class="status-toggle' + (gift.wrapped ? ' is-wrapped' : '') + '" data-action="toggle-wrapped" data-person-id="' + escapeHtml(ownerId) + '" data-gift-id="' + escapeHtml(gift.id) + '" aria-pressed="' + gift.wrapped + '">' +
              (gift.wrapped ? '✓ ' : '') + 'Wrapped' +
            '</button>' +
          '</div>' +
        '</li>'
      );
    }

    var urlInfo = parseSafeUrl(gift.store);
    var metaParts = [];
    if (entry.sharePrice !== null) {
      metaParts.push('<span class="gift-price">' + escapeHtml(formatMoney(entry.sharePrice)) + '</span>');
    }
    if (entry.isSplit) {
      var others = entry.participants
        .filter(function (pid) { return pid !== viewPersonId && peopleById[pid]; })
        .map(function (pid) { return peopleById[pid].name; });
      var splitLabel = gift.price !== null
        ? 'Split ' + entry.participants.length + ' · ' + formatMoney(gift.price) + ' total'
        : 'Split ' + entry.participants.length;
      if (others.length) {
        splitLabel += ' · w/ ' + others.join(', ');
      }
      metaParts.push('<span class="gift-split-badge">' + escapeHtml(splitLabel) + '</span>');
    }
    if (urlInfo) {
      metaParts.push(
        '<a class="gift-link" href="' + escapeHtml(urlInfo.href) + '" target="_blank" rel="noopener noreferrer">' +
        escapeHtml(urlInfo.label) + ' ↗</a>'
      );
    } else if (gift.store) {
      metaParts.push('<span>' + escapeHtml(gift.store) + '</span>');
    }
    if (gift.note) {
      metaParts.push('<span>' + escapeHtml(gift.note) + '</span>');
    }

    return (
      '<li class="gift-item' + (gift.wrapped ? ' is-wrapped' : '') + '" data-gift-id="' + escapeHtml(gift.id) + '" data-view-person-id="' + escapeHtml(viewPersonId) + '">' +
        '<div class="gift-main" role="button" tabindex="0" data-action="edit-gift" data-person-id="' + escapeHtml(ownerId) + '" data-gift-id="' + escapeHtml(gift.id) + '">' +
          '<div class="gift-title">' + escapeHtml(gift.name) + '</div>' +
          (metaParts.length ? '<div class="gift-meta">' + metaParts.join(' · ') + '</div>' : '') +
        '</div>' +
        '<div class="gift-toggles">' +
          '<button type="button" class="status-toggle' + (gift.bought ? ' is-bought' : '') + '" data-action="toggle-bought" data-person-id="' + escapeHtml(ownerId) + '" data-gift-id="' + escapeHtml(gift.id) + '" aria-pressed="' + gift.bought + '">' +
            (gift.bought ? '✓ ' : '') + 'Bought' +
          '</button>' +
          '<button type="button" class="status-toggle' + (gift.wrapped ? ' is-wrapped' : '') + '" data-action="toggle-wrapped" data-person-id="' + escapeHtml(ownerId) + '" data-gift-id="' + escapeHtml(gift.id) + '" aria-pressed="' + gift.wrapped + '">' +
            (gift.wrapped ? '✓ ' : '') + 'Wrapped' +
          '</button>' +
        '</div>' +
      '</li>'
    );
  }

  function renderListView(focusPersonGiftInputId) {
    var totals = computeTotals(state.people);
    var peopleById = buildPeopleById(state.people);
    var boughtPct = totals.totalGifts ? (totals.boughtGifts / totals.totalGifts) * 100 : 0;
    var wrappedPct = totals.totalGifts ? (totals.wrappedGifts / totals.totalGifts) * 100 : 0;
    var pCount = state.people.length;

    var filterLabels = {
      'to-buy': 'To Buy',
      'to-wrap': 'To Wrap',
      done: 'Wrapped',
    };

    var filteredGiftIds = new Set();
    var cardsHtml = '';

    state.people.forEach(function (person) {
      var allEntries = getEntriesForPerson(person.id, state.people, peopleById);
      var visibleEntries = allEntries.filter(function (entry) { return matchesFilter(entry.gift, state.filter); });
      if (state.filter !== 'all' && visibleEntries.length === 0) return;
      visibleEntries.forEach(function (entry) { filteredGiftIds.add(entry.gift.id); });

      var isExpanded = state.filter !== 'all' || state.expandedIds.has(person.id);
      var personSum = allEntries.reduce(function (acc, entry) { return acc + (entry.sharePrice || 0); }, 0);

      var budgetHtml = '';
      var hairlineHtml = '';
      if (person.budget !== null && person.budget > 0) {
        var pct = Math.min(100, (personSum / person.budget) * 100);
        var isOver = personSum > person.budget;
        var isWarn = !isOver && pct >= 85;
        budgetHtml = '<div class="person-budget' + (isOver ? ' is-over' : '') + '">of ' + escapeHtml(displayMoney(person.budget)) + '</div>';
        hairlineHtml =
          '<div class="budget-hairline" aria-hidden="true">' +
            '<div class="budget-hairline-fill' + (isOver ? ' is-over' : isWarn ? ' is-warn' : '') + '" style="width:' + pct + '%"></div>' +
          '</div>';
      }

      var bodyHtml = '';
      if (isExpanded) {
        var addFormHtml = state.filter === 'all'
          ? '<form class="add-gift-form" data-person-id="' + escapeHtml(person.id) + '" autocomplete="off">' +
              '<input class="add-gift-name" type="text" placeholder="Add gift idea for ' + escapeHtml(person.name) + '..." maxlength="120" aria-label="Gift idea for ' + escapeHtml(person.name) + '" required>' +
              '<input class="add-gift-price" type="number" inputmode="decimal" step="0.01" min="0" placeholder="$" aria-label="Price">' +
              '<button class="add-gift-submit" type="submit" aria-label="Add gift">+</button>' +
            '</form>'
          : '';

        var listHtml = visibleEntries.length === 0
          ? '<div class="person-empty-gifts">Type a gift idea above and tap +</div>'
          : '<ul class="gift-list">' + visibleEntries.map(function (entry) { return renderGiftRowHtml(person.id, entry, peopleById); }).join('') + '</ul>';

        bodyHtml = '<div class="person-body">' + addFormHtml + listHtml + '</div>';
      }

      cardsHtml +=
        '<article class="person-card' + (isExpanded ? ' is-expanded' : '') + '" data-person-id="' + escapeHtml(person.id) + '">' +
          '<div class="person-header">' +
            '<button type="button" class="person-toggle" data-action="toggle-person" data-person-id="' + escapeHtml(person.id) + '" aria-expanded="' + isExpanded + '">' +
              '<div class="person-info">' +
                '<div class="person-name-row">' +
                  '<svg class="chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>' +
                  '<span class="person-name">' + escapeHtml(person.name) + '</span>' +
                '</div>' +
                '<div class="person-sub">' + buildPersonSubtitle(allEntries) + '</div>' +
              '</div>' +
              '<div class="person-sum-col">' +
                '<div class="person-sum' + (state.privacyHidden ? ' is-masked' : '') + '">' + escapeHtml(displayMoney(personSum)) + '</div>' +
                budgetHtml +
              '</div>' +
            '</button>' +
            '<button type="button" class="icon-action-btn" data-action="edit-person" data-person-id="' + escapeHtml(person.id) + '" aria-label="Edit ' + escapeHtml(person.name) + '" title="Edit person or budget">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>' +
            '</button>' +
          '</div>' +
          hairlineHtml +
          bodyHtml +
        '</article>';
    });

    var filteredGiftCount = filteredGiftIds.size;

    var allExpanded = pCount > 0 && state.people.every(function (p) { return state.expandedIds.has(p.id); });

    var controlsHtml = pCount > 0
      ? '<div class="toolbar-row">' +
          '<div class="filter-strip" role="tablist" aria-label="Filter gifts">' +
            '<button type="button" class="filter-pill' + (state.filter === 'all' ? ' is-active' : '') + '" data-filter="all" role="tab" aria-selected="' + (state.filter === 'all') + '">All <span class="pill-count">' + totals.totalGifts + '</span></button>' +
            '<button type="button" class="filter-pill' + (state.filter === 'to-buy' ? ' is-active' : '') + '" data-filter="to-buy" role="tab" aria-selected="' + (state.filter === 'to-buy') + '">To Buy <span class="pill-count">' + totals.toBuyCount + '</span></button>' +
            '<button type="button" class="filter-pill' + (state.filter === 'to-wrap' ? ' is-active' : '') + '" data-filter="to-wrap" role="tab" aria-selected="' + (state.filter === 'to-wrap') + '">To Wrap <span class="pill-count">' + totals.toWrapCount + '</span></button>' +
            '<button type="button" class="filter-pill' + (state.filter === 'done' ? ' is-active' : '') + '" data-filter="done" role="tab" aria-selected="' + (state.filter === 'done') + '">Wrapped <span class="pill-count">' + totals.wrappedGifts + '</span></button>' +
          '</div>' +
          (state.filter === 'all' && pCount >= 2
            ? '<button type="button" class="text-link-btn" id="toggleAllBtn">' + (allExpanded ? 'Collapse all' : 'Expand all') + '</button>'
            : '') +
        '</div>'
      : '';

    var activeFilterBarHtml = state.filter !== 'all' && pCount > 0
      ? '<div class="active-filter-bar">' +
          '<span>Showing <strong>' + filteredGiftCount + '</strong> of ' + totals.totalGifts + ' gifts</span>' +
          '<span class="active-filter-chip">' + escapeHtml(filterLabels[state.filter]) +
            '<button type="button" class="chip-remove" data-reset-filter="1" aria-label="Clear filter">×</button>' +
          '</span>' +
        '</div>'
      : '';

    var contentHtml = '';
    if (pCount === 0) {
      contentHtml =
        '<div class="empty-card">' +
          '<h2>Your gift list is ready</h2>' +
          '<p>Add someone above to start logging ideas, prices, and what is bought or wrapped.</p>' +
          '<button type="button" class="btn btn-ghost" id="emptyLoadSampleBtn">Load sample family</button>' +
        '</div>';
    } else if (!cardsHtml) {
      var emptyMsgs = {
        'to-buy': 'Everything on your list has been bought.',
        'to-wrap': 'Nothing waiting to be wrapped right now.',
        done: 'No gifts marked wrapped yet.',
      };
      contentHtml =
        '<div class="empty-card">' +
          '<p>' + escapeHtml(emptyMsgs[state.filter] || 'Nothing matches this filter.') + '</p>' +
          '<button type="button" class="btn btn-ghost" data-reset-filter="1">Show all gifts</button>' +
        '</div>';
    } else {
      contentHtml = '<div class="people-list">' + cardsHtml + '</div>';
    }

    els.viewRoot.innerHTML =
      renderPrivacyBannerHtml() +
      '<section class="ledger-card" aria-label="Spending summary">' +
        '<div class="ledger-top">' +
          '<div>' +
            '<div class="ledger-label">Total Planned</div>' +
            '<div class="ledger-total' + (state.privacyHidden ? ' is-masked' : '') + '">' + escapeHtml(displayMoney(totals.grandTotal)) + '</div>' +
          '</div>' +
          '<div class="ledger-splits">' +
            '<div>Spent: <strong>' + escapeHtml(displayMoney(totals.spentTotal)) + '</strong></div>' +
            '<div>Left: <strong>' + escapeHtml(displayMoney(totals.remainingTotal)) + '</strong></div>' +
          '</div>' +
        '</div>' +
        '<div class="progress-track" aria-hidden="true">' +
          '<div class="progress-bought" style="width:' + boughtPct + '%"></div>' +
          '<div class="progress-wrapped" style="width:' + wrappedPct + '%"></div>' +
        '</div>' +
        '<div class="ledger-meta">' +
          '<span>' + pCount + (pCount === 1 ? ' person' : ' people') + ' · ' + totals.totalGifts + (totals.totalGifts === 1 ? ' gift' : ' gifts') + ' · ' + totals.boughtGifts + ' bought · ' + totals.wrappedGifts + ' wrapped</span>' +
          (totals.hasAnyBudget ? '<span>Budgets: ' + escapeHtml(displayMoney(totals.totalBudget)) + '</span>' : '') +
        '</div>' +
      '</section>' +

      '<form id="addPersonForm" class="quick-add-form" autocomplete="off">' +
        '<input id="personNameInput" class="input-name" type="text" placeholder="Add person (e.g. Mom, Dad)..." maxlength="40" aria-label="Person name" required>' +
        '<input id="personBudgetInput" class="input-budget" type="number" inputmode="decimal" step="0.01" min="0" placeholder="$ Budget" aria-label="Optional budget">' +
        '<button type="submit" class="btn btn-primary">Add</button>' +
      '</form>' +

      controlsHtml +
      activeFilterBarHtml +
      contentHtml;

    bindListViewEvents();

    if (focusPersonGiftInputId) {
      var targetInput = els.viewRoot.querySelector(
        '[data-person-id="' + CSS.escape(focusPersonGiftInputId) + '"] .add-gift-name'
      );
      if (targetInput) targetInput.focus();
    }
  }

  function bindListViewEvents() {
    var addPersonForm = document.getElementById('addPersonForm');
    if (addPersonForm) {
      addPersonForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var nameInput = document.getElementById('personNameInput');
        var budgetInput = document.getElementById('personBudgetInput');
        var name = nameInput.value.trim();
        if (!name) return;

        var newPerson = {
          id: window.AppDB.generateId('person'),
          name: name,
          budget: window.AppDB.sanitizeNumber(budgetInput.value),
          gifts: [],
          createdAt: Date.now(),
        };
        state.expandedIds.add(newPerson.id);
        state.filter = 'all';
        saveExpandedIds();

        window.AppDB.saveItem(newPerson).then(function () {
          renderListView(newPerson.id);
        });
      });
    }

    var emptySampleBtn = document.getElementById('emptyLoadSampleBtn');
    if (emptySampleBtn) {
      emptySampleBtn.addEventListener('click', loadSampleFamily);
    }

    var toggleAllBtn = document.getElementById('toggleAllBtn');
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener('click', function () {
        var allExp = state.people.every(function (p) { return state.expandedIds.has(p.id); });
        if (allExp) state.expandedIds.clear();
        else state.people.forEach(function (p) { state.expandedIds.add(p.id); });
        saveExpandedIds();
        renderListView();
      });
    }

    els.viewRoot.querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.filter = btn.getAttribute('data-filter');
        renderListView();
      });
    });

    els.viewRoot.querySelectorAll('[data-reset-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.filter = 'all';
        renderListView();
      });
    });

    els.viewRoot.querySelectorAll('.add-gift-form').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var personId = form.getAttribute('data-person-id');
        var person = state.people.find(function (p) { return p.id === personId; });
        if (!person) return;

        var nameVal = form.querySelector('.add-gift-name').value.trim();
        var priceVal = form.querySelector('.add-gift-price').value;
        if (!nameVal) return;

        var updated = JSON.parse(JSON.stringify(person));
        var newGiftId = window.AppDB.generateId('gift');
        updated.gifts.unshift({
          id: newGiftId,
          name: nameVal,
          price: window.AppDB.sanitizeNumber(priceVal),
          bought: false,
          wrapped: false,
          store: '',
          note: '',
          splitWith: [],
          createdAt: Date.now(),
        });
        if (Array.isArray(updated.giftOrder) && updated.giftOrder.length > 0) {
          updated.giftOrder.unshift(newGiftId);
        }

        window.AppDB.saveItem(updated).then(function () {
          renderListView(personId);
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     View: Totals Summary (#totals)
     ------------------------------------------------------------------------ */
  function renderTotalsView() {
    var totals = computeTotals(state.people);

    if (state.people.length === 0) {
      els.viewRoot.innerHTML =
        '<div class="page-header"><div><h1 class="page-title">Person Totals</h1><p class="page-subtitle">At-a-glance spending sums for everyone on your list.</p></div></div>' +
        '<div class="empty-card"><h2>No totals yet</h2><p>Add family members and gifts on the Gifts tab to see per-person sums here.</p><a class="btn btn-primary" href="#list">Go to Gifts</a></div>';
      return;
    }

    var peopleById = buildPeopleById(state.people);
    var rowsHtml = state.people.map(function (person) {
      var entries = getEntriesForPerson(person.id, state.people, peopleById);
      var planned = 0;
      var spent = 0;
      var wrapped = 0;
      entries.forEach(function (entry) {
        var share = entry.sharePrice || 0;
        planned += share;
        if (entry.gift.bought) spent += share;
        if (entry.gift.wrapped) wrapped += 1;
      });
      var isOver = person.budget !== null && person.budget > 0 && planned > person.budget;
      var budgetCell = person.budget !== null && person.budget > 0 ? displayMoney(person.budget) : '—';

      return (
        '<div class="totals-row">' +
          '<button type="button" class="totals-person-btn" data-jump-person="' + escapeHtml(person.id) + '">' +
            '<span class="totals-person-name">' + escapeHtml(person.name) + '</span>' +
            '<span class="totals-person-meta">' + entries.length + (entries.length === 1 ? ' gift' : ' gifts') + ' · ' + wrapped + ' wrapped</span>' +
          '</button>' +
          '<div class="totals-num">' + escapeHtml(displayMoney(spent)) + '</div>' +
          '<div class="totals-num' + (isOver && !state.privacyHidden ? ' is-over' : '') + '">' + escapeHtml(displayMoney(planned)) + '</div>' +
          '<div class="totals-num">' + escapeHtml(budgetCell) + '</div>' +
        '</div>'
      );
    }).join('');

    els.viewRoot.innerHTML =
      renderPrivacyBannerHtml() +
      '<div class="page-header">' +
        '<div>' +
          '<h1 class="page-title">Person Totals</h1>' +
          '<p class="page-subtitle">Tap any person to jump straight to their gifts.</p>' +
        '</div>' +
      '</div>' +
      '<div class="totals-table-card">' +
        '<div class="totals-row is-head">' +
          '<div>Person</div>' +
          '<div class="totals-num">Spent</div>' +
          '<div class="totals-num">Planned</div>' +
          '<div class="totals-num">Budget</div>' +
        '</div>' +
        rowsHtml +
        '<div class="totals-row is-grand">' +
          '<div>Total (' + state.people.length + ')</div>' +
          '<div class="totals-num">' + escapeHtml(displayMoney(totals.spentTotal)) + '</div>' +
          '<div class="totals-num">' + escapeHtml(displayMoney(totals.grandTotal)) + '</div>' +
          '<div class="totals-num">' + (totals.hasAnyBudget ? escapeHtml(displayMoney(totals.totalBudget)) : '—') + '</div>' +
        '</div>' +
      '</div>';

    els.viewRoot.querySelectorAll('[data-jump-person]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = btn.getAttribute('data-jump-person');
        state.expandedIds.add(pid);
        state.filter = 'all';
        saveExpandedIds();
        window.location.hash = '#list';
      });
    });
  }

  /* ------------------------------------------------------------------------
     View: Settings & Guide
     ------------------------------------------------------------------------ */
  function renderCurrentRoute() {
    if (state.route === 'list') {
      renderListView();
    } else if (state.route === 'totals') {
      renderTotalsView();
    } else if (state.route === 'settings') {
      window.AppAdmin.render(els.viewRoot, {
        people: state.people,
        onExport: exportBackupFile,
        onImport: importBackupFile,
        onLoadSample: loadSampleFamily,
        onClearAll: clearAllWithConfirm,
      });
    } else if (state.route === 'guide') {
      window.AppGuide.render(els.viewRoot, showToast);
    }
  }

  /* ------------------------------------------------------------------------
     Backup, Sample & Clear Actions
     ------------------------------------------------------------------------ */
  function exportBackupFile() {
    window.AppDB.exportAllData().then(function (bundle) {
      var json = JSON.stringify(bundle, null, 2);
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'gift-tracker-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('JSON backup downloaded');
    });
  }

  function importBackupFile(file, replace) {
    file.text().then(function (text) {
      var parsed = JSON.parse(text);
      var previous = JSON.parse(JSON.stringify(state.people));
      return window.AppDB.restoreBackup(parsed, { replace: replace }).then(function (saved) {
        saved.slice(0, 2).forEach(function (p) { state.expandedIds.add(p.id); });
        saveExpandedIds();
        showToast((replace ? 'Replaced with ' : 'Imported ') + saved.length + ' people', function () {
          window.AppDB.batchImportItems(previous, { replace: true });
        });
      });
    }).catch(function (err) {
      showToast((err && err.message) || 'Could not read backup JSON');
    });
  }

  function loadSampleFamily() {
    var sample = window.SampleData.createSamplePeople();
    window.AppDB.batchImportItems(sample, { replace: false }).then(function () {
      state.expandedIds.add(sample[0].id);
      state.expandedIds.add(sample[1].id);
      saveExpandedIds();
      showToast('Sample family loaded');
      if (state.route !== 'list') {
        window.location.hash = '#list';
      }
    });
  }

  function clearAllWithConfirm() {
    if (state.people.length === 0) {
      showToast('List is already empty');
      return;
    }
    var totalPeople = state.people.length;
    var totalGifts = state.people.reduce(function (sum, p) { return sum + p.gifts.length; }, 0);
    confirmDelete({
      title: 'Clear entire list?',
      message: 'This will remove ' + totalPeople + (totalPeople === 1 ? ' person' : ' people') + ' and ' + totalGifts + (totalGifts === 1 ? ' gift' : ' gifts') + ' from this device.',
      confirmLabel: 'Clear all',
    }).then(function (confirmed) {
      if (!confirmed) return;
      var previous = JSON.parse(JSON.stringify(state.people));
      state.expandedIds.clear();
      saveExpandedIds();
      window.AppDB.clearAllItems().then(function () {
        showToast('Cleared all gifts', function () {
          window.AppDB.batchImportItems(previous, { replace: true });
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Edit Gift & Edit Person Modals (All deletes require confirmation)
     ------------------------------------------------------------------------ */
  function closeModals() {
    els.giftModalBackdrop.hidden = true;
    els.personModalBackdrop.hidden = true;
    if (els.confirmBackdrop.hidden) {
      document.body.style.overflow = '';
    }
  }

  function getSelectedSplitIds() {
    var ids = [];
    els.editGiftSplitList.querySelectorAll('input[type="checkbox"]:checked').forEach(function (cb) {
      ids.push(cb.value);
    });
    return ids;
  }

  function updateSplitSummary() {
    var selectedIds = getSelectedSplitIds();
    var count = selectedIds.length;
    var peopleById = buildPeopleById(state.people);
    var price = window.AppDB.sanitizeNumber(els.editGiftPrice.value);

    els.editGiftSplitList.querySelectorAll('.split-chip').forEach(function (chip) {
      var cb = chip.querySelector('input');
      chip.classList.toggle('is-selected', Boolean(cb && cb.checked));
    });

    if (count === 0) {
      els.editGiftSplitSummary.textContent = 'Select at least 1 person';
      return;
    }

    if (count === 1) {
      var onlyPerson = peopleById[selectedIds[0]];
      els.editGiftSplitSummary.textContent = onlyPerson ? 'All for ' + onlyPerson.name : '';
      return;
    }

    if (price !== null && price > 0) {
      var firstShare = getSplitShare(price, 0, count);
      var lastShare = getSplitShare(price, count - 1, count);
      var shareText = firstShare === lastShare
        ? formatMoney(firstShare) + ' each'
        : formatMoney(firstShare) + ' / ' + formatMoney(lastShare);
      els.editGiftSplitSummary.textContent =
        'Split ' + count + ' ways: ' + shareText + ' (' + formatMoney(price) + ' total)';
    } else {
      var names = selectedIds
        .map(function (id) { return peopleById[id] ? peopleById[id].name : ''; })
        .filter(Boolean);
      els.editGiftSplitSummary.textContent = 'Split between ' + names.join(', ');
    }
  }

  function renderSplitPicker(ownerId, gift) {
    if (state.people.length < 2) {
      els.editGiftSplitSection.hidden = true;
      els.editGiftSplitList.innerHTML = '';
      els.editGiftSplitSummary.textContent = '';
      return;
    }

    var peopleById = buildPeopleById(state.people);
    var participants = getGiftParticipants(ownerId, gift, peopleById);

    els.editGiftSplitList.innerHTML = state.people.map(function (p) {
      var checked = participants.indexOf(p.id) !== -1;
      return (
        '<label class="split-chip' + (checked ? ' is-selected' : '') + '">' +
          '<input type="checkbox" value="' + escapeHtml(p.id) + '"' + (checked ? ' checked' : '') + '>' +
          '<span>' + escapeHtml(p.name) + '</span>' +
        '</label>'
      );
    }).join('');

    els.editGiftSplitSection.hidden = false;
    updateSplitSummary();
  }

  function openEditGiftModal(personId, giftId) {
    var person = state.people.find(function (p) { return p.id === personId; });
    var gift = person && person.gifts.find(function (g) { return g.id === giftId; });
    if (!gift) return;

    els.editGiftPersonId.value = personId;
    els.editGiftId.value = giftId;
    els.editGiftName.value = gift.name;
    els.editGiftPrice.value = gift.price !== null ? String(gift.price) : '';
    els.editGiftStore.value = gift.store;
    els.editGiftNote.value = gift.note;
    els.editGiftBought.checked = gift.bought;
    els.editGiftWrapped.checked = gift.wrapped;

    renderSplitPicker(personId, gift);

    els.giftModalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    els.editGiftName.focus();
  }

  function openEditPersonModal(personId) {
    var person = state.people.find(function (p) { return p.id === personId; });
    if (!person) return;

    els.editPersonId.value = personId;
    els.editPersonName.value = person.name;
    els.editPersonBudget.value = person.budget !== null ? String(person.budget) : '';

    els.personModalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    els.editPersonName.focus();
  }

  /* ------------------------------------------------------------------------
     Long-Press Drag-to-Reorder (People Cards & Gift Items)
     ------------------------------------------------------------------------ */
  var LONG_PRESS_MS = 380;
  var MOVE_CANCEL_PX = 10;
  var suppressNextClick = false;
  var drag = null;
  var autoScrollRaf = null;

  function cancelPendingLongPress() {
    if (drag && drag.timer) {
      clearTimeout(drag.timer);
      drag.timer = null;
    }
    if (drag && !drag.active) {
      drag = null;
    }
  }

  function stopAutoScroll() {
    if (autoScrollRaf) {
      cancelAnimationFrame(autoScrollRaf);
      autoScrollRaf = null;
    }
  }

  function updateDragPosition(clientY) {
    if (!drag || !drag.active) return;
    drag.lastY = clientY;
    var top = clientY - drag.offsetY;
    drag.ghost.style.top = top + 'px';

    var siblings = Array.prototype.slice.call(drag.container.children).filter(function (el) {
      return el !== drag.placeholder && el !== drag.sourceEl && el.matches(drag.itemSelector);
    });

    var inserted = false;
    for (var i = 0; i < siblings.length; i++) {
      var rect = siblings[i].getBoundingClientRect();
      var midY = rect.top + rect.height / 2;
      if (clientY < midY) {
        drag.container.insertBefore(drag.placeholder, siblings[i]);
        inserted = true;
        break;
      }
    }
    if (!inserted) {
      drag.container.appendChild(drag.placeholder);
    }
  }

  function runAutoScroll() {
    if (!drag || !drag.active) {
      stopAutoScroll();
      return;
    }
    var edge = 72;
    var y = drag.lastY;
    var delta = 0;
    if (y < edge) {
      delta = -Math.ceil(((edge - y) / edge) * 10);
    } else if (y > window.innerHeight - edge) {
      delta = Math.ceil(((y - (window.innerHeight - edge)) / edge) * 10);
    }
    if (delta !== 0) {
      window.scrollBy(0, delta);
      updateDragPosition(y);
    }
    autoScrollRaf = requestAnimationFrame(runAutoScroll);
  }

  function startActiveDrag() {
    if (!drag || drag.active) return;

    if (state.filter !== 'all') {
      drag = null;
      showToast('Switch to All to reorder');
      return;
    }

    var itemCount = drag.container.querySelectorAll(':scope > ' + drag.itemSelector).length;
    if (itemCount < 2) {
      drag = null;
      return;
    }

    drag.active = true;
    suppressNextClick = true;

    if (navigator.vibrate) {
      try { navigator.vibrate(18); } catch (e) { /* ignore */ }
    }

    var rect = drag.sourceEl.getBoundingClientRect();
    var previewEl = drag.type === 'person'
      ? drag.sourceEl.querySelector('.person-header') || drag.sourceEl
      : drag.sourceEl;
    var previewRect = previewEl.getBoundingClientRect();

    // Create floating ghost clone
    var ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.style.width = rect.width + 'px';
    ghost.style.left = rect.left + 'px';
    ghost.style.top = previewRect.top + 'px';
    ghost.appendChild(previewEl.cloneNode(true));
    document.body.appendChild(ghost);

    // Create drop placeholder
    var placeholder = document.createElement(drag.type === 'gift' ? 'li' : 'div');
    placeholder.className = 'drag-placeholder';
    placeholder.style.height = Math.max(48, Math.round(previewRect.height)) + 'px';

    drag.ghost = ghost;
    drag.placeholder = placeholder;
    drag.offsetY = drag.startY - previewRect.top;

    drag.container.insertBefore(placeholder, drag.sourceEl);
    drag.sourceEl.hidden = true;
    document.body.classList.add('is-reordering');

    updateDragPosition(drag.lastY);
    runAutoScroll();
  }

  function finishDrag(commit) {
    stopAutoScroll();
    if (!drag) return;
    if (drag.timer) {
      clearTimeout(drag.timer);
      drag.timer = null;
    }

    if (!drag.active) {
      drag = null;
      return;
    }

    var current = drag;
    drag = null;

    document.body.classList.remove('is-reordering');

    var orderedIds = [];
    if (commit) {
      Array.prototype.forEach.call(current.container.children, function (child) {
        if (child === current.placeholder) {
          orderedIds.push(current.dragId);
        } else if (child !== current.sourceEl && child.matches(current.itemSelector)) {
          var cid = child.getAttribute(current.idAttr);
          if (cid) orderedIds.push(cid);
        }
      });
    }

    if (current.ghost && current.ghost.parentNode) {
      current.ghost.parentNode.removeChild(current.ghost);
    }
    if (current.placeholder && current.placeholder.parentNode) {
      current.placeholder.parentNode.removeChild(current.placeholder);
    }
    current.sourceEl.hidden = false;

    setTimeout(function () { suppressNextClick = false; }, 120);

    if (!commit || orderedIds.length < 2) return;

    if (current.type === 'person') {
      var prevOrder = state.people.map(function (p) { return p.id; }).join(',');
      if (orderedIds.join(',') === prevOrder) return;

      var byId = buildPeopleById(state.people);
      var reordered = [];
      orderedIds.forEach(function (id) {
        if (byId[id]) reordered.push(JSON.parse(JSON.stringify(byId[id])));
      });
      state.people.forEach(function (p) {
        if (orderedIds.indexOf(p.id) === -1) reordered.push(JSON.parse(JSON.stringify(p)));
      });
      window.AppDB.batchImportItems(reordered, { replace: true }).then(function () {
        showToast('Order updated');
      });
    } else if (current.type === 'gift') {
      var targetPerson = state.people.find(function (p) { return p.id === current.viewPersonId; });
      if (!targetPerson) return;

      var prevEntries = getEntriesForPerson(targetPerson.id, state.people);
      var prevGiftOrder = prevEntries.map(function (e) { return e.gift.id; }).join(',');
      if (orderedIds.join(',') === prevGiftOrder) return;

      var updated = JSON.parse(JSON.stringify(targetPerson));
      updated.giftOrder = orderedIds.slice();

      // Also reorder owned gifts array to match new relative order
      var orderPos = {};
      orderedIds.forEach(function (gid, idx) { orderPos[gid] = idx; });
      updated.gifts.sort(function (a, b) {
        var pa = Object.prototype.hasOwnProperty.call(orderPos, a.id) ? orderPos[a.id] : 9999;
        var pb = Object.prototype.hasOwnProperty.call(orderPos, b.id) ? orderPos[b.id] : 9999;
        return pa - pb;
      });

      window.AppDB.saveItem(updated).then(function () {
        showToast('Order updated');
      });
    }
  }

  els.viewRoot.addEventListener('pointerdown', function (e) {
    if (state.route !== 'list') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('input, button.icon-action-btn, button.status-toggle, a.gift-link, .add-gift-form')) {
      return;
    }

    var giftItem = e.target.closest('.gift-item[data-gift-id]');
    var personHeader = !giftItem ? e.target.closest('.person-header') : null;
    if (!giftItem && !personHeader) return;

    cancelPendingLongPress();

    if (giftItem) {
      var giftList = giftItem.closest('.gift-list');
      if (!giftList) return;
      drag = {
        type: 'gift',
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        sourceEl: giftItem,
        container: giftList,
        itemSelector: '.gift-item[data-gift-id]',
        idAttr: 'data-gift-id',
        dragId: giftItem.getAttribute('data-gift-id'),
        viewPersonId: giftItem.getAttribute('data-view-person-id'),
        active: false,
        timer: setTimeout(startActiveDrag, LONG_PRESS_MS),
      };
    } else if (personHeader) {
      var personCard = personHeader.closest('.person-card[data-person-id]');
      var peopleList = personCard ? personCard.closest('.people-list') : null;
      if (!personCard || !peopleList) return;
      drag = {
        type: 'person',
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        sourceEl: personCard,
        container: peopleList,
        itemSelector: '.person-card[data-person-id]',
        idAttr: 'data-person-id',
        dragId: personCard.getAttribute('data-person-id'),
        active: false,
        timer: setTimeout(startActiveDrag, LONG_PRESS_MS),
      };
    }
  });

  window.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      var dx = e.clientX - drag.startX;
      var dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
        cancelPendingLongPress();
      } else {
        drag.lastY = e.clientY;
      }
      return;
    }
    e.preventDefault();
    updateDragPosition(e.clientY);
  }, { passive: false });

  // Prevent iOS Safari page scrolling while actively dragging an item
  window.addEventListener('touchmove', function (e) {
    if (drag && drag.active) {
      e.preventDefault();
    }
  }, { passive: false });

  window.addEventListener('pointerup', function (e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    finishDrag(true);
  });

  window.addEventListener('pointercancel', function (e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    finishDrag(false);
  });

  els.viewRoot.addEventListener('contextmenu', function (e) {
    if (drag || e.target.closest('.person-header, .gift-main')) {
      e.preventDefault();
    }
  });

  /* ------------------------------------------------------------------------
     Delegated Interactions on List View
     ------------------------------------------------------------------------ */
  els.viewRoot.addEventListener('click', function (e) {
    if (suppressNextClick) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClick = false;
      return;
    }
    if (e.target.closest('[data-privacy-show]')) {
      setPrivacyHidden(false);
      return;
    }
    if (e.target.closest('a.gift-link')) return;
    var actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    var action = actionEl.getAttribute('data-action');
    var personId = actionEl.getAttribute('data-person-id');
    var giftId = actionEl.getAttribute('data-gift-id');

    if (action === 'toggle-person') {
      if (state.filter !== 'all') return;
      if (state.expandedIds.has(personId)) state.expandedIds.delete(personId);
      else state.expandedIds.add(personId);
      saveExpandedIds();
      renderListView();
      return;
    }

    if (action === 'edit-person') {
      openEditPersonModal(personId);
      return;
    }

    if (action === 'edit-gift') {
      if (state.privacyHidden) {
        showToast('Tap Show to view or edit gifts');
        return;
      }
      openEditGiftModal(personId, giftId);
      return;
    }

    if (action === 'toggle-bought' || action === 'toggle-wrapped') {
      var person = state.people.find(function (p) { return p.id === personId; });
      if (!person) return;
      var updated = JSON.parse(JSON.stringify(person));
      var gift = updated.gifts.find(function (g) { return g.id === giftId; });
      if (!gift) return;

      if (action === 'toggle-bought') {
        gift.bought = !gift.bought;
        if (!gift.bought) gift.wrapped = false;
      } else {
        gift.wrapped = !gift.wrapped;
        if (gift.wrapped) gift.bought = true;
      }
      window.AppDB.saveItem(updated);
    }
  });

  els.viewRoot.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var el = e.target.closest('.gift-main[data-action="edit-gift"]');
    if (!el) return;
    e.preventDefault();
    if (state.privacyHidden) {
      showToast('Tap Show to view or edit gifts');
      return;
    }
    openEditGiftModal(el.getAttribute('data-person-id'), el.getAttribute('data-gift-id'));
  });

  // Gift Modal Events
  els.editGiftWrapped.addEventListener('change', function () {
    if (els.editGiftWrapped.checked) els.editGiftBought.checked = true;
  });
  els.editGiftBought.addEventListener('change', function () {
    if (!els.editGiftBought.checked) els.editGiftWrapped.checked = false;
  });

  els.editGiftPrice.addEventListener('input', function () {
    if (!els.editGiftSplitSection.hidden) updateSplitSummary();
  });

  els.editGiftSplitList.addEventListener('change', function (e) {
    var cb = e.target;
    if (!cb || cb.type !== 'checkbox') return;
    if (getSelectedSplitIds().length === 0) {
      cb.checked = true;
      showToast('Pick at least 1 person');
    }
    updateSplitSummary();
  });

  els.editGiftForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var personId = els.editGiftPersonId.value;
    var giftId = els.editGiftId.value;
    var person = state.people.find(function (p) { return p.id === personId; });
    if (!person) return;

    var name = els.editGiftName.value.trim();
    if (!name) return;

    var selectedIds = els.editGiftSplitSection.hidden ? [personId] : getSelectedSplitIds();
    if (selectedIds.length === 0) selectedIds = [personId];

    var newPrice = window.AppDB.sanitizeNumber(els.editGiftPrice.value);
    var newStore = els.editGiftStore.value.trim();
    var newNote = els.editGiftNote.value.trim();
    var newWrapped = els.editGiftWrapped.checked;
    var newBought = newWrapped ? true : els.editGiftBought.checked;

    if (selectedIds.indexOf(personId) !== -1) {
      var updated = JSON.parse(JSON.stringify(person));
      var gift = updated.gifts.find(function (g) { return g.id === giftId; });
      if (!gift) return;

      gift.name = name;
      gift.price = newPrice;
      gift.store = newStore;
      gift.note = newNote;
      gift.wrapped = newWrapped;
      gift.bought = newBought;
      gift.splitWith = selectedIds.filter(function (id) { return id !== personId; });

      closeModals();
      window.AppDB.saveItem(updated);
      return;
    }

    // Owner was unchecked — transfer gift to the first newly selected person
    var nextPeople = JSON.parse(JSON.stringify(state.people));
    var oldOwner = nextPeople.find(function (p) { return p.id === personId; });
    var newOwnerId = selectedIds[0];
    var newOwner = nextPeople.find(function (p) { return p.id === newOwnerId; });
    if (!oldOwner || !newOwner) return;

    var giftIdx = oldOwner.gifts.findIndex(function (g) { return g.id === giftId; });
    if (giftIdx === -1) return;
    var moved = oldOwner.gifts.splice(giftIdx, 1)[0];

    moved.name = name;
    moved.price = newPrice;
    moved.store = newStore;
    moved.note = newNote;
    moved.wrapped = newWrapped;
    moved.bought = newBought;
    moved.splitWith = selectedIds.slice(1);
    newOwner.gifts.unshift(moved);

    state.expandedIds.add(newOwnerId);
    saveExpandedIds();
    closeModals();
    window.AppDB.batchImportItems(nextPeople, { replace: true });
  });

  els.deleteGiftBtn.addEventListener('click', function () {
    var personId = els.editGiftPersonId.value;
    var giftId = els.editGiftId.value;
    var person = state.people.find(function (p) { return p.id === personId; });
    if (!person) return;

    var idx = person.gifts.findIndex(function (g) { return g.id === giftId; });
    if (idx === -1) return;
    var gift = person.gifts[idx];

    var peopleById = buildPeopleById(state.people);
    var participants = getGiftParticipants(personId, gift, peopleById);
    var targetDesc = participants.length > 1
      ? '(split between ' + participants.map(function (id) { return peopleById[id].name; }).join(', ') + ')'
      : 'from ' + person.name + '’s list';

    confirmDelete({
      title: 'Delete gift?',
      message: 'Are you sure you want to delete "' + gift.name + '" ' + targetDesc + '?',
      confirmLabel: 'Delete',
    }).then(function (confirmed) {
      if (!confirmed) return;
      var updated = JSON.parse(JSON.stringify(person));
      var removed = updated.gifts.splice(idx, 1)[0];
      closeModals();
      window.AppDB.saveItem(updated).then(function () {
        showToast('Deleted "' + removed.name + '"', function () {
          var current = state.people.find(function (p) { return p.id === personId; });
          if (!current) return;
          var restored = JSON.parse(JSON.stringify(current));
          restored.gifts.splice(Math.min(idx, restored.gifts.length), 0, removed);
          window.AppDB.saveItem(restored);
        });
      });
    });
  });

  // Person Modal Events
  els.editPersonForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var personId = els.editPersonId.value;
    var person = state.people.find(function (p) { return p.id === personId; });
    if (!person) return;

    var name = els.editPersonName.value.trim();
    if (!name) return;

    var updated = JSON.parse(JSON.stringify(person));
    updated.name = name;
    updated.budget = window.AppDB.sanitizeNumber(els.editPersonBudget.value);

    closeModals();
    window.AppDB.saveItem(updated);
  });

  els.deletePersonBtn.addEventListener('click', function () {
    var personId = els.editPersonId.value;
    var person = state.people.find(function (p) { return p.id === personId; });
    if (!person) return;

    var peopleById = buildPeopleById(state.people);
    var exclusiveCount = 0;
    var sharedOwnedCount = 0;
    person.gifts.forEach(function (g) {
      var participants = getGiftParticipants(personId, g, peopleById);
      if (participants.length > 1) sharedOwnedCount += 1;
      else exclusiveCount += 1;
    });

    var note = exclusiveCount > 0
      ? ' and ' + (exclusiveCount === 1 ? 'their 1 gift' : 'their ' + exclusiveCount + ' gifts')
      : '';
    var sharedNote = sharedOwnedCount > 0
      ? ' ' + sharedOwnedCount + ' shared ' + (sharedOwnedCount === 1 ? 'gift' : 'gifts') + ' will stay on the other recipients’ lists.'
      : '';

    confirmDelete({
      title: 'Remove ' + person.name + '?',
      message: 'Are you sure you want to remove ' + person.name + note + '?' + sharedNote,
      confirmLabel: 'Remove',
    }).then(function (confirmed) {
      if (!confirmed) return;
      var previousAll = JSON.parse(JSON.stringify(state.people));
      var nextPeople = JSON.parse(JSON.stringify(state.people));
      var removedPerson = nextPeople.find(function (p) { return p.id === personId; });

      // Transfer any shared gifts owned by this person to the next remaining recipient
      if (removedPerson) {
        removedPerson.gifts.forEach(function (g) {
          var others = (g.splitWith || []).filter(function (pid) { return pid !== personId; });
          var newOwner = others.length ? nextPeople.find(function (p) { return p.id === others[0]; }) : null;
          if (newOwner) {
            var transferred = JSON.parse(JSON.stringify(g));
            transferred.splitWith = others.slice(1);
            newOwner.gifts.unshift(transferred);
          }
        });
      }

      // Remove the person and strip them from any remaining splitWith lists
      nextPeople = nextPeople.filter(function (p) { return p.id !== personId; });
      nextPeople.forEach(function (p) {
        p.gifts.forEach(function (g) {
          if (Array.isArray(g.splitWith)) {
            g.splitWith = g.splitWith.filter(function (pid) { return pid !== personId; });
          }
        });
      });

      state.expandedIds.delete(personId);
      saveExpandedIds();
      closeModals();

      window.AppDB.batchImportItems(nextPeople, { replace: true }).then(function () {
        showToast('Removed ' + person.name, function () {
          state.expandedIds.add(person.id);
          saveExpandedIds();
          window.AppDB.batchImportItems(previousAll, { replace: true });
        });
      });
    });
  });

  // Modal & Popover Dismissals
  document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', closeModals);
  });

  [els.giftModalBackdrop, els.personModalBackdrop].forEach(function (backdrop) {
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModals();
    });
  });

  els.confirmCancelBtn.addEventListener('click', function () { closeConfirm(false); });
  els.confirmOkBtn.addEventListener('click', function () { closeConfirm(true); });
  els.confirmBackdrop.addEventListener('click', function (e) {
    if (e.target === els.confirmBackdrop) closeConfirm(false);
  });

  els.toastUndoBtn.addEventListener('click', function () {
    var fn = undoHandler;
    undoHandler = null;
    clearTimeout(toastTimer);
    els.toast.hidden = true;
    if (fn) fn();
  });

  // Privacy Hide/Show Toggle
  if (els.privacyBtn) {
    els.privacyBtn.addEventListener('click', function () {
      setPrivacyHidden(!state.privacyHidden);
    });
  }

  // Aa Popover Events (pointerdown outside for iOS reliability)
  els.aaBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    setAaOpen(els.aaPopover.hidden);
  });

  els.aaPopover.addEventListener('click', function (e) {
    var themeBtn = e.target.closest('[data-set-theme]');
    var sizeBtn = e.target.closest('[data-set-size]');
    var spacingBtn = e.target.closest('[data-set-spacing]');
    if (themeBtn) state.display.theme = themeBtn.getAttribute('data-set-theme');
    else if (sizeBtn) state.display.size = sizeBtn.getAttribute('data-set-size');
    else if (spacingBtn) state.display.spacing = spacingBtn.getAttribute('data-set-spacing');
    else return;
    saveDisplayPrefs();
    applyDisplayPrefs();
  });

  document.addEventListener('pointerdown', function (e) {
    if (!els.aaPopover.hidden && !els.aaPopover.contains(e.target) && e.target !== els.aaBtn) {
      setAaOpen(false);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!els.confirmBackdrop.hidden) {
      closeConfirm(false);
      return;
    }
    if (!els.aaPopover.hidden) {
      setAaOpen(false);
      return;
    }
    closeModals();
  });

  /* ------------------------------------------------------------------------
     PWA Install, Live Jekyll Version Stamp & Check for Update Button
     ------------------------------------------------------------------------ */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    state.deferredInstall = e;
    els.installBtn.hidden = false;
  });

  els.installBtn.addEventListener('click', function () {
    if (!state.deferredInstall) return;
    state.deferredInstall.prompt();
    state.deferredInstall.userChoice.then(function () {
      state.deferredInstall = null;
      els.installBtn.hidden = true;
    });
  });

  window.addEventListener('appinstalled', function () {
    els.installBtn.hidden = true;
    showToast('App installed');
  });

  function renderFooterStamp() {
    var info = state.buildInfo;
    var parts = ['<span>' + escapeHtml(info.version || BUILD_INFO.version) + '</span>'];
    var formattedDate = formatDeployDate(info.deployedAt) || info.updatedAt;
    if (formattedDate) {
      parts.push('<span aria-hidden="true">·</span>');
      parts.push('<span>' + escapeHtml(formattedDate) + '</span>');
    }
    if (info.sha) {
      parts.push('<span aria-hidden="true">·</span>');
      if (info.repoUrl && info.fullSha) {
        parts.push(
          '<a class="footer-commit-link" href="' + escapeHtml(info.repoUrl + '/commit/' + info.fullSha) + '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(info.sha) + '</a>'
        );
      } else {
        parts.push('<code class="footer-commit-link">' + escapeHtml(info.sha) + '</code>');
      }
    }
    els.footerStamp.innerHTML = parts.join('');
  }

  function fetchLiveVersionJson() {
    return fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) return null;
        return res.text();
      })
      .then(function (text) {
        if (!text) return null;
        // On GitHub Pages, Jekyll strips front matter and outputs clean JSON.
        // On localhost, raw Jekyll front matter is gracefully ignored.
        var trimmed = text.trim();
        if (!trimmed.startsWith('{')) return null;
        return JSON.parse(trimmed);
      })
      .catch(function () {
        return null;
      });
  }

  function checkPostUpdateBanner() {
    // Clean cache-busting query param from URL bar if present
    var url = new URL(window.location.href);
    if (url.searchParams.has('updated')) {
      url.searchParams.delete('updated');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }

    var prevVersion = sessionStorage.getItem(PREV_VERSION_KEY);
    if (prevVersion) {
      sessionStorage.removeItem(PREV_VERSION_KEY);
      if (prevVersion !== BUILD_INFO.version) {
        showToast('Updated to ' + BUILD_INFO.version + '!');
      } else {
        showToast('Up to date (' + BUILD_INFO.version + ')');
      }
    }
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
      return;
    }

    var hadController = Boolean(navigator.serviceWorker.controller);
    var reloadingForUpdate = false;

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      // Only auto-reload when no edit/confirm modal is open
      var modalOpen = !els.giftModalBackdrop.hidden || !els.personModalBackdrop.hidden || !els.confirmBackdrop.hidden;
      if (!hadController || reloadingForUpdate || modalOpen) return;
      reloadingForUpdate = true;
      window.location.reload();
    });

    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then(function (reg) { return reg.update().catch(function () {}); })
        .catch(function () {});
    });
  }

  if (els.refreshAppBtn) {
    els.refreshAppBtn.addEventListener('click', function () {
      els.refreshAppBtn.disabled = true;
      els.refreshBtnLabel.textContent = 'Checking...';

      fetch('./js/version.js?t=' + Date.now(), { cache: 'no-store' })
        .then(function (probe) {
          if (!probe.ok) throw new Error('Offline');
          return probe.text();
        })
        .then(function () {
          els.refreshBtnLabel.textContent = 'Updating...';
          sessionStorage.setItem(PREV_VERSION_KEY, BUILD_INFO.version);

          var clearCaches = ('caches' in window)
            ? caches.keys().then(function (keys) {
                return Promise.all(keys.map(function (k) { return caches.delete(k); }));
              }).catch(function () {})
            : Promise.resolve();

          var unregisterSw = ('serviceWorker' in navigator)
            ? navigator.serviceWorker.getRegistrations().then(function (regs) {
                return Promise.all(regs.map(function (r) { return r.unregister(); }));
              }).catch(function () {})
            : Promise.resolve();

          // Force-revalidate the browser's HTTP cache (bypassing GitHub Pages' 10-min max-age)
          var urlsToRefresh = ['./', './index.html', './README.md', './sw.js'];
          document.querySelectorAll('link[rel="stylesheet"][href], script[src]').forEach(function (el) {
            var ref = el.getAttribute('href') || el.getAttribute('src');
            if (ref && ref.startsWith('./') && urlsToRefresh.indexOf(ref) === -1) {
              urlsToRefresh.push(ref);
            }
          });

          return Promise.all([clearCaches, unregisterSw])
            .then(function () {
              return Promise.all(urlsToRefresh.map(function (url) {
                return fetch(url, { cache: 'reload' }).catch(function () {});
              }));
            })
            .then(function () {
              var nextUrl = new URL(window.location.href);
              nextUrl.searchParams.set('updated', String(Date.now()));
              window.location.replace(nextUrl.toString());
            });
        })
        .catch(function () {
          els.refreshBtnLabel.textContent = 'Offline';
          showToast('Offline — using saved app');
          setTimeout(function () {
            els.refreshBtnLabel.textContent = 'Update';
            els.refreshAppBtn.disabled = false;
          }, 2000);
        });
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function init() {
    applyDisplayPrefs();
    syncPrivacyUI();
    renderFooterStamp();
    checkPostUpdateBanner();

    // Fetch live Jekyll version.json stamp on startup for commit SHA & deploy time
    fetchLiveVersionJson().then(function (info) {
      if (!info) return;
      state.buildInfo = Object.assign({}, state.buildInfo, {
        sha: info.sha || '',
        fullSha: info.fullSha || '',
        deployedAt: info.deployedAt || '',
        repoUrl: info.repoUrl || '',
      });
      renderFooterStamp();
    });

    registerSW();

    window.addEventListener('hashchange', function () {
      navigateToRoute(parseRouteFromHash(), true);
    });

    window.AppDB.init().then(function () {
      els.modeBadge.textContent = window.AppDB.mode === 'firebase' ? 'Cloud' : 'Local';

      window.AppDB.subscribeSettings(function (settings) {
        state.settings = settings;
      });

      window.AppDB.subscribeItems(function (items) {
        state.people = items;
        renderCurrentRoute();
      });

      navigateToRoute(parseRouteFromHash(), false);
    });
  }

  init();
})();
