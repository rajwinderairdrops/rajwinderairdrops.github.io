/* Hone & Season — progressive enhancement only. The site works without JS. */
(() => {
  'use strict';
  const cfg = window.HS_CONFIG || {};

  /* ---------------------------------------------------------- theme */
  const root = document.documentElement;
  const stored = localStorage.getItem('hs-theme');
  if (stored === 'dark' || stored === 'light') root.dataset.theme = stored;
  else if (window.matchMedia('(prefers-color-scheme: dark)').matches) root.dataset.theme = 'dark';

  document.addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-theme-toggle]');
    if (!toggle) return;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    localStorage.setItem('hs-theme', next);
  });

  /* --------------------------------------------------------- search */
  let indexPromise = null;
  const loadIndex = () => {
    if (!indexPromise) {
      indexPromise = fetch('/search-index.json')
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);
    }
    return indexPromise;
  };

  const score = (doc, terms) => {
    const title = doc.t.toLowerCase();
    const desc = doc.d.toLowerCase();
    const body = doc.b.toLowerCase();
    let total = 0;
    for (const term of terms) {
      if (title.includes(term)) total += 12;
      if (desc.includes(term)) total += 5;
      if (body.includes(term)) total += 2;
      if (doc.g.join(' ').toLowerCase().includes(term)) total += 4;
      if (!title.includes(term) && !desc.includes(term) && !body.includes(term)) return 0;
    }
    return total;
  };

  const escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const renderResults = (container, docs, query) => {
    const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
    if (!terms.length) {
      container.innerHTML = '';
      return;
    }
    const hits = docs
      .map((d) => ({ d, s: score(d, terms) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8);

    container.innerHTML = hits.length
      ? hits
          .map(
            ({ d }) => `<a class="result" href="${escapeHtml(d.u)}">
        <span class="result__cat">${escapeHtml(d.c)}</span>
        <span class="result__title">${escapeHtml(d.t)}</span>
        <span class="result__desc">${escapeHtml(d.d)}</span>
      </a>`,
          )
          .join('')
      : `<p class="search__empty">No match for “${escapeHtml(query)}”. Try a broader word — “rust”, “seasoning”, “angle”.</p>`;
  };

  const debounce = (fn, ms = 120) => {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  };

  const dialog = document.getElementById('search-dialog');
  const dialogInput = document.getElementById('search-input');
  const dialogResults = document.getElementById('search-results');

  if (dialog && dialogInput) {
    const run = debounce(async () => {
      const docs = await loadIndex();
      renderResults(dialogResults, docs, dialogInput.value.trim());
    });
    dialogInput.addEventListener('input', run);

    document.querySelectorAll('[data-open-search]').forEach((btn) =>
      btn.addEventListener('click', () => {
        dialog.showModal();
        dialogInput.focus();
      }),
    );
    document.querySelectorAll('[data-close-search]').forEach((btn) =>
      btn.addEventListener('click', () => dialog.close()),
    );
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialogInput.value = '';
      dialogResults.innerHTML = '';
    });
  }

  const pageInput = document.getElementById('q');
  const pageResults = document.getElementById('search-page-results');
  if (pageInput && pageResults) {
    const params = new URLSearchParams(location.search);
    if (params.get('q')) pageInput.value = params.get('q');
    const run = debounce(async () => {
      const docs = await loadIndex();
      renderResults(pageResults, docs, pageInput.value.trim());
    }, 150);
    pageInput.addEventListener('input', run);
    if (pageInput.value) run();
  }

  /* ------------------------------------------------------ copy link */
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy-link]');
    if (!btn) return;
    try {
      await navigator.clipboard.writeText(location.href);
      const old = btn.textContent;
      btn.textContent = 'Copied';
      setTimeout(() => (btn.textContent = old), 1600);
    } catch {
      btn.textContent = 'Copy failed';
    }
  });

  /* ------------------------------------------------------- comments */
  const commentsEl = document.getElementById('comments');
  if (commentsEl && cfg.supabaseUrl && cfg.supabaseAnonKey) {
    const slug = commentsEl.dataset.post;
    const listEl = document.getElementById('comment-list');
    const form = document.getElementById('comment-form');
    const endpoint = `${cfg.supabaseUrl}/rest/v1/${cfg.table || 'comments'}`;
    const headers = {
      apikey: cfg.supabaseAnonKey,
      Authorization: `Bearer ${cfg.supabaseAnonKey}`,
      'Content-Type': 'application/json',
    };

    const render = (rows) => {
      listEl.innerHTML = rows.length
        ? rows
            .map(
              (c) => `<article class="comment">
          <p class="comment__meta"><strong>${escapeHtml(c.author_name)}</strong> · ${new Date(c.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
          <p class="comment__body">${escapeHtml(c.body)}</p>
        </article>`,
            )
            .join('')
        : '<p class="muted">No comments yet. Ask the first question.</p>';
    };

    fetch(`${endpoint}?post_slug=eq.${encodeURIComponent(slug)}&status=eq.approved&order=created_at.asc`, { headers })
      .then((r) => (r.ok ? r.json() : []))
      .then(render)
      .catch(() => (listEl.innerHTML = '<p class="muted">Comments are unavailable right now.</p>'));

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      if (data.website) return; // honeypot
      if (!data.author_name?.trim() || !data.body?.trim()) return;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          post_slug: slug,
          author_name: data.author_name.trim().slice(0, 60),
          body: data.body.trim().slice(0, 2000),
          status: 'pending',
        }),
      });
      if (res.ok) {
        form.reset();
        listEl.insertAdjacentHTML('afterbegin', '<p class="muted">Thanks — your comment is waiting for moderation.</p>');
      } else {
        listEl.insertAdjacentHTML('afterbegin', '<p class="muted">Could not post that comment. Please try again later.</p>');
      }
    });
  }
})();
