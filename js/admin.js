(function () {
  'use strict';

  /**
   * Collapsible Settings / Backup & Restore page (#settings).
   * Cards start collapsed with count badges and rotating chevron,
   * remembering open state while on the page and resetting on route leave.
   */

  var openSections = {};

  function resetOpenState() {
    openSections = {};
  }

  function render(container, ctx) {
    var people = ctx.people || [];
    var totalGifts = people.reduce(function (sum, p) { return sum + p.gifts.length; }, 0);

    container.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h1 class="page-title">Backup &amp; Settings</h1>' +
          '<p class="page-subtitle">Phone storage backups, starter data, and maintenance.</p>' +
        '</div>' +
      '</div>' +
      '<div class="admin-stack">' +
        '<details class="collapsible-card" data-section="backup"' + (openSections.backup ? ' open' : '') + '>' +
          '<summary class="collapsible-summary">' +
            '<span class="collapsible-title-wrap"><span class="collapsible-caret">▸</span> Backup &amp; Restore</span>' +
            '<span class="count-pill">' + people.length + ' people · ' + totalGifts + ' gifts</span>' +
          '</summary>' +
          '<div class="collapsible-body">' +
            '<p class="hint-text">Your list is saved on this device. Export a JSON snapshot anytime to back it up, share across devices, or import into Firebase later.</p>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-primary" data-admin="export">Export JSON</button>' +
              '<button type="button" class="btn btn-secondary" data-admin="import-merge">Import (Merge)</button>' +
              '<button type="button" class="btn btn-ghost" data-admin="import-replace">Import (Replace)</button>' +
            '</div>' +
            '<input type="file" id="adminImportFile" accept="application/json,.json" hidden>' +
          '</div>' +
        '</details>' +

        '<details class="collapsible-card" data-section="sample"' + (openSections.sample ? ' open' : '') + '>' +
          '<summary class="collapsible-summary">' +
            '<span class="collapsible-title-wrap"><span class="collapsible-caret">▸</span> Sample Family</span>' +
            '<span class="count-pill">3 people</span>' +
          '</summary>' +
          '<div class="collapsible-body">' +
            '<p class="hint-text">Load a demo family (Mom, Dad, Alex) with sample gift ideas and budgets to explore the app.</p>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-secondary" data-admin="load-sample">Load sample family</button>' +
            '</div>' +
          '</div>' +
        '</details>' +

        '<details class="collapsible-card" data-section="storage"' + (openSections.storage ? ' open' : '') + '>' +
          '<summary class="collapsible-summary">' +
            '<span class="collapsible-title-wrap"><span class="collapsible-caret">▸</span> Storage Backend</span>' +
            '<span class="count-pill">' + (window.AppDB.mode === 'firebase' ? 'Firebase' : 'Local') + '</span>' +
          '</summary>' +
          '<div class="collapsible-body">' +
            '<p class="hint-text">Currently running in <strong>Local phone storage</strong> mode via <code>window.AppDB</code>. When you are ready for multi-device sync, connect Firebase in <code>js/firebase-config.js</code> and import your exported JSON backup.</p>' +
          '</div>' +
        '</details>' +

        '<details class="collapsible-card" data-section="danger"' + (openSections.danger ? ' open' : '') + '>' +
          '<summary class="collapsible-summary">' +
            '<span class="collapsible-title-wrap"><span class="collapsible-caret">▸</span> Start Fresh</span>' +
            '<span class="count-pill">Danger zone</span>' +
          '</summary>' +
          '<div class="collapsible-body">' +
            '<p class="hint-text">Remove all family members and gifts from this device. You will be asked to confirm before anything is deleted.</p>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-danger-soft" data-admin="clear-all">Clear all people &amp; gifts</button>' +
            '</div>' +
          '</div>' +
        '</details>' +
      '</div>';

    container.querySelectorAll('details[data-section]').forEach(function (el) {
      el.addEventListener('toggle', function () {
        openSections[el.getAttribute('data-section')] = el.open;
      });
    });

    var fileInput = container.querySelector('#adminImportFile');
    var importMode = 'merge';

    container.querySelector('[data-admin="export"]').addEventListener('click', function () {
      ctx.onExport();
    });

    container.querySelector('[data-admin="import-merge"]').addEventListener('click', function () {
      importMode = 'merge';
      fileInput.value = '';
      fileInput.click();
    });

    container.querySelector('[data-admin="import-replace"]').addEventListener('click', function () {
      importMode = 'replace';
      fileInput.value = '';
      fileInput.click();
    });

    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      ctx.onImport(file, importMode === 'replace');
    });

    container.querySelector('[data-admin="load-sample"]').addEventListener('click', function () {
      ctx.onLoadSample();
    });

    container.querySelector('[data-admin="clear-all"]').addEventListener('click', function () {
      ctx.onClearAll();
    });
  }

  window.AppAdmin = {
    render: render,
    resetOpenState: resetOpenState,
  };
})();
