(function () {
  'use strict';

  /**
   * Fetches and renders ./README.md directly inside #guide so GitHub docs
   * and in-app help stay single-source and never drift out of sync.
   */

  var cachedHtml = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function slugify(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function renderInline(text) {
    var s = escapeHtml(text);
    // Inline code
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Links [text](url)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    // Bold & italic
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return s;
  }

  function markdownToHtml(md) {
    var lines = md.replace(/\r\n/g, '\n').split('\n');
    var html = [];
    var toc = [];
    var inCode = false;
    var codeLines = [];
    var listType = null;

    function closeList() {
      if (listType) {
        html.push('</' + listType + '>');
        listType = null;
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      if (line.trim().startsWith('```')) {
        closeList();
        if (!inCode) {
          inCode = true;
          codeLines = [];
        } else {
          inCode = false;
          var codeText = codeLines.join('\n');
          html.push(
            '<div class="guide-code-wrap">' +
              '<button type="button" class="copy-code-btn" data-copy-code="1">Copy</button>' +
              '<pre><code>' + escapeHtml(codeText) + '</code></pre>' +
            '</div>'
          );
        }
        continue;
      }

      if (inCode) {
        codeLines.push(line);
        continue;
      }

      var trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }

      var hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
        closeList();
        var level = hMatch[1].length;
        var title = hMatch[2];
        var id = 'guide-' + slugify(title);
        if (level === 2) {
          toc.push({ id: id, title: title });
        }
        html.push('<h' + level + ' id="' + id + '">' + renderInline(title) + '</h' + level + '>');
        continue;
      }

      var ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        if (listType !== 'ul') {
          closeList();
          listType = 'ul';
          html.push('<ul>');
        }
        html.push('<li>' + renderInline(ulMatch[1]) + '</li>');
        continue;
      }

      var olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        if (listType !== 'ol') {
          closeList();
          listType = 'ol';
          html.push('<ol>');
        }
        html.push('<li>' + renderInline(olMatch[1]) + '</li>');
        continue;
      }

      closeList();
      html.push('<p>' + renderInline(trimmed) + '</p>');
    }

    closeList();

    var tocHtml = '';
    if (toc.length > 1) {
      tocHtml = '<nav class="guide-toc" aria-label="Guide sections">' +
        toc.map(function (item) {
          return '<a href="#' + item.id + '" data-guide-jump="' + item.id + '">' + escapeHtml(item.title) + '</a>';
        }).join('') +
        '</nav>';
    }

    return tocHtml + '<article class="guide-article">' + html.join('\n') + '</article>';
  }

  function render(container, onToast) {
    if (cachedHtml) {
      container.innerHTML = cachedHtml;
      bindEvents(container, onToast);
      return;
    }

    container.innerHTML = '<div class="empty-card"><p>Loading guide…</p></div>';
    fetch('./README.md', { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('Could not load README.md');
        return res.text();
      })
      .then(function (md) {
        cachedHtml = markdownToHtml(md);
        container.innerHTML = cachedHtml;
        bindEvents(container, onToast);
      })
      .catch(function () {
        container.innerHTML = '<div class="empty-card"><h2>Guide unavailable offline</h2><p>Connect once to cache README.md for offline reading.</p></div>';
      });
  }

  function bindEvents(container, onToast) {
    container.querySelectorAll('[data-guide-jump]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var target = document.getElementById(link.getAttribute('data-guide-jump'));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    container.querySelectorAll('[data-copy-code]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var code = btn.parentElement.querySelector('code');
        if (!code || !navigator.clipboard) return;
        navigator.clipboard.writeText(code.textContent).then(function () {
          btn.textContent = 'Copied';
          if (onToast) onToast('Copied to clipboard');
          setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
        });
      });
    });
  }

  window.AppGuide = {
    render: render,
  };
})();
