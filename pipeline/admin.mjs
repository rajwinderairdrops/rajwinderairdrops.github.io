#!/usr/bin/env node
/**
 * Hone & Season admin. Local CMS + dashboard. No dependencies.
 *
 *   ADMIN_TOKEN=... node pipeline/admin.mjs      # http://localhost:12000
 *
 * Security posture:
 *   - Every route except /login requires a signed-in cookie.
 *   - Token comparison is constant-time.
 *   - HTML is escaped; the editor only writes inside content/posts.
 *   - No secrets are rendered; nothing is sent anywhere.
 * This is a local authoring tool. It is not deployed to the public site.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POSTS = path.join(ROOT, 'content/posts');
const DIST = path.join(ROOT, 'dist');
const DATA = path.join(ROOT, 'data');
const PORT = Number(process.env.ADMIN_PORT || 12000);
const TOKEN = process.env.ADMIN_TOKEN || crypto.randomBytes(18).toString('base64url');
const COOKIE = 'hs_admin';

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function safeEqual(a = '', b = '') {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
  } catch {
    return fallback;
  }
}

function run(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd: ROOT, timeout: 240000 }, (err, stdout, stderr) =>
      resolve({ ok: !err, out: `${stdout || ''}${stderr || ''}`.trim() }),
    );
  });
}

function cookies(req) {
  const raw = req.headers.cookie || '';
  return Object.fromEntries(
    raw
      .split(';')
      .map((c) => c.trim().split('='))
      .filter((p) => p.length === 2),
  );
}

function authed(req) {
  const c = cookies(req);
  return c[COOKIE] && safeEqual(c[COOKIE], TOKEN);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 2e6) reject(new Error('too large'));
    });
    req.on('end', () => resolve(body));
  });
}

/* ------------------------------------------------------------------ views */

function page(title, body, { nav = true } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Hone & Season admin</title>
<style>
:root{--bg:#fbf8f3;--panel:#fff;--ink:#17130f;--muted:#6d6259;--rule:#e3dacd;--accent:#b4431f;--ok:#2f6b47;--warn:#a06a12;--bad:#a02020}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--accent)}header.top{display:flex;align-items:center;gap:1.5rem;padding:.85rem 1.5rem;border-bottom:1px solid var(--rule);background:var(--panel);position:sticky;top:0;z-index:5}
header.top strong{font-family:Georgia,serif;font-size:1.05rem}header.top nav{display:flex;gap:1rem;font-size:.9rem}
header.top nav a{text-decoration:none;color:var(--muted)}header.top nav a:hover{color:var(--ink)}
main{max-width:1180px;margin:0 auto;padding:1.75rem 1.5rem 4rem}
h1{font-family:Georgia,serif;font-size:1.7rem;margin:0 0 1.25rem}
h2{font-family:Georgia,serif;font-size:1.15rem;margin:2rem 0 .75rem}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:1px;background:var(--rule);border:1px solid var(--rule);margin-bottom:1.5rem}
.stat{background:var(--panel);padding:1rem 1.1rem}.stat b{display:block;font-family:Georgia,serif;font-size:1.7rem;line-height:1.1}
.stat span{font-size:.72rem;text-transform:uppercase;letter-spacing:.1em;color:var(--muted)}
table{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--rule);font-size:.88rem}
th,td{padding:.55rem .7rem;border-bottom:1px solid var(--rule);text-align:left;vertical-align:top}
th{background:#f7f2ea;font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.pill{display:inline-block;padding:.12rem .5rem;border-radius:999px;font-size:.72rem;border:1px solid var(--rule)}
.pill.pub{color:var(--ok);border-color:#bcd8c7;background:#eef7f1}.pill.sch{color:var(--warn);border-color:#e8d6a8;background:#fdf6e6}
.pill.dr{color:var(--muted)}.grade{font-weight:600}
textarea{width:100%;min-height:60vh;font:13px/1.5 ui-monospace,Menlo,Consolas,monospace;padding:.9rem;border:1px solid var(--rule);border-radius:6px;background:#fff}
input[type=text],input[type=password]{padding:.55rem .7rem;border:1px solid var(--rule);border-radius:6px;width:100%;max-width:22rem;background:#fff}
button{padding:.5rem 1rem;border:1px solid var(--ink);background:var(--ink);color:#fff;border-radius:6px;cursor:pointer;font-size:.88rem}
button.ghost{background:#fff;color:var(--ink);border-color:var(--rule)}
pre{background:#fff;border:1px solid var(--rule);padding:.8rem;border-radius:6px;overflow:auto;font-size:.8rem;max-height:22rem}
.muted{color:var(--muted)}.note{background:#fff;border-left:3px solid var(--accent);padding:.7rem .9rem;font-size:.86rem;margin:1rem 0}
.row{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap}
.media{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:1rem}
.media figure{margin:0;background:#fff;border:1px solid var(--rule);border-radius:6px;overflow:hidden}
.media img{width:100%;display:block}.media figcaption{font-size:.72rem;padding:.4rem .5rem;color:var(--muted);word-break:break-all}
</style></head><body>
${nav ? `<header class="top"><strong>Hone &amp; Season</strong><nav>
<a href="/">Dashboard</a><a href="/posts">Posts</a><a href="/new">New post</a><a href="/media">Media</a><a href="/taxonomy">Taxonomy</a><a href="/settings">Settings</a>
<a href="/preview/" target="_blank">Preview site</a><a href="/logout">Sign out</a></nav></header>` : ''}
<main>${body}</main></body></html>`;
}

function dashboardView() {
  const d = readJson('dashboard.json', null);
  if (!d) return page('Dashboard', '<p>No dashboard data yet. Run <code>python3 pipeline/dashboard_data.py</code>.</p>');
  const stat = (label, value) => `<div class="stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
  const rows = d.posts
    .slice(0, 40)
    .map(
      (p) => `<tr>
    <td><a href="/edit?slug=${encodeURIComponent(p.slug)}">${esc(p.title)}</a><div class="muted">${esc(p.slug)}</div></td>
    <td><span class="pill ${p.status === 'published' ? 'pub' : p.status === 'scheduled' ? 'sch' : 'dr'}">${esc(p.status)}</span></td>
    <td>${esc(p.category)}</td><td>${p.words}</td>
    <td class="grade">${p.score ?? '—'} <span class="muted">${esc(p.grade)}</span></td>
    <td class="muted">${esc(p.humanizer)}</td></tr>`,
    )
    .join('');

  const below = d.quality.below_threshold?.length
    ? d.quality.below_threshold.map((b) => `<li><strong>${esc(b.slug)}</strong> (${b.score}) — ${esc(b.issues.slice(0, 2).join('; '))}</li>`).join('')
    : '<li>None.</li>';

  return page(
    'Dashboard',
    `<h1>Dashboard</h1>
<p class="muted">Generated ${esc(d.generated)} · site ${esc(d.site.url)}</p>
<div class="grid">
  ${stat('Articles', d.content.total)}${stat('Published', d.content.published)}${stat('Scheduled', d.content.scheduled)}
  ${stat('Drafts', d.content.draft)}${stat('Words', d.content.total_words.toLocaleString())}
  ${stat('SEO average', d.quality.seo_average)}${stat('Calendar done', `${d.calendar.published}/${d.calendar.total}`)}
</div>
<h2>Quality gate</h2>
<p>Threshold ${d.quality.threshold} · status <strong>${d.quality.gate_passed ? 'PASS' : 'BLOCKED'}</strong></p>
<ul>${below}</ul>
<h2>Links</h2>
<p>${d.links.internal_total} internal · ${d.links.external_total} external ·
<strong>${d.links.broken_internal.length}</strong> broken internal ·
<strong>${d.links.external_problems.length}</strong> external problems</p>
<h2>Human-touch workflow</h2>
<p class="muted">${Object.entries(d.humanizer.counts).map(([k, v]) => `${esc(k)}: ${v}`).join(' · ') || 'no data'}</p>
<div class="note">A humanizer status of <code>not_run</code> means exactly that. Nothing is marked complete unless it actually ran.</div>
<h2>Search &amp; analytics</h2>
<p>Search Console: <strong>${esc(d.search_console.status)}</strong> · Analytics: <strong>${esc(d.analytics.status)}</strong></p>
<p class="muted">${esc(d.search_console.note)}</p>
<h2>Monetisation readiness</h2>
<ul>${d.monetization.readiness.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
<h2>Posts</h2>
<div class="row" style="margin-bottom:.75rem">
  <button onclick="act('/api/build')">Rebuild site</button>
  <button class="ghost" onclick="act('/api/publish')">Publish due</button>
  <button class="ghost" onclick="act('/api/refresh')">Refresh dashboard</button>
</div>
<pre id="out" hidden></pre>
<table><thead><tr><th>Title</th><th>Status</th><th>Category</th><th>Words</th><th>SEO</th><th>Humanizer</th></tr></thead>
<tbody>${rows}</tbody></table>
<script>
async function act(url){const o=document.getElementById('out');o.hidden=false;o.textContent='Running…';
 const r=await fetch(url,{method:'POST'});const t=await r.text();o.textContent=t;
 setTimeout(()=>location.reload(),1200);}
</script>`,
  );
}

function postsView() {
  const d = readJson('dashboard.json', null);
  const rows = (d?.posts || [])
    .map(
      (p) => `<tr><td><a href="/edit?slug=${encodeURIComponent(p.slug)}">${esc(p.title)}</a></td>
    <td>${esc(p.status)}</td><td>${p.words}</td><td>${p.score ?? '—'}</td><td>${esc(p.published)}</td></tr>`,
    )
    .join('');
  return page('Posts', `<h1>Posts</h1><p><a href="/new">+ New post</a></p>
<table><thead><tr><th>Title</th><th>Status</th><th>Words</th><th>SEO</th><th>Date</th></tr></thead><tbody>${rows}</tbody></table>`);
}

function editorView(slug) {
  const file = path.join(POSTS, `${slug}.md`);
  if (!file.startsWith(POSTS) || !fs.existsSync(file)) return page('Not found', '<p>That post does not exist.</p>');
  const text = fs.readFileSync(file, 'utf8');
  return page(
    `Edit ${slug}`,
    `<h1>Edit: ${esc(slug)}</h1>
<form method="POST" action="/save">
  <input type="hidden" name="slug" value="${esc(slug)}">
  <textarea name="content" spellcheck="false">${esc(text)}</textarea>
  <div class="row" style="margin-top:.75rem">
    <button type="submit">Save</button>
    <a class="muted" href="/preview/${esc(slug)}/" target="_blank">Preview</a>
  </div>
</form>`,
  );
}

function newView() {
  const today = new Date().toISOString().slice(0, 10);
  const template = `---
title: ""
description: ""
slug: ""
primary_keyword: ""
category: "knives"
tags: []
author: "editorial-team"
published: ${today}
updated: ${today}
status: "draft"
featured: false
affiliate: false
image_alt: ""
sources: []
faq: []
---

## 

`;
  return page(
    'New post',
    `<h1>New post</h1>
<form method="POST" action="/create">
  <label>Slug <input type="text" name="slug" required placeholder="how-to-do-the-thing"></label>
  <p><textarea name="content" spellcheck="false">${esc(template)}</textarea></p>
  <button type="submit">Create draft</button>
</form>`,
  );
}

function mediaView() {
  const dir = path.join(ROOT, 'public/images');
  const files = [];
  const walk = (d, prefix = '') => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(d, e.name), `${prefix}${e.name}/`);
      else if (/\.(png|jpe?g|svg|webp)$/i.test(e.name)) files.push(`images/${prefix}${e.name}`);
    }
  };
  walk(dir);
  const cards = files
    .map((f) => `<figure><img src="/preview/${f}" alt=""><figcaption>${esc(f)}</figcaption></figure>`)
    .join('');
  return page('Media', `<h1>Media library</h1><p class="muted">${files.length} files in public/images</p><div class="media">${cards}</div>`);
}


const THEME_FILE = path.join(ROOT, 'site/theme.json');

function readTheme() {
  try {
    return JSON.parse(fs.readFileSync(THEME_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function taxonomyView() {
  const posts = fs
    .readdirSync(POSTS)
    .filter((f) => f.endsWith('.md'))
    .map((f) => fs.readFileSync(path.join(POSTS, f), 'utf8'));

  const cats = new Map();
  const tags = new Map();
  for (const raw of posts) {
    const fm = raw.slice(0, raw.indexOf('\n---', 3));
    const cat = (fm.match(/^category:\s*"?([^"\n]+)"?/m) || [])[1];
    if (cat) cats.set(cat, (cats.get(cat) || 0) + 1);
    const tagLine = (fm.match(/^tags:\s*\[(.*?)\]/m) || [])[1] || '';
    for (const t of tagLine.split(',').map((x) => x.trim().replace(/^"|"$/g, '')).filter(Boolean)) {
      tags.set(t, (tags.get(t) || 0) + 1);
    }
  }

  const rows = (m) =>
    [...m.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`)
      .join('');

  return page(
    'Taxonomy',
    `<h1>Categories and tags</h1>
<p class="muted">Counts are read from the frontmatter of ${posts.length} posts. Edit them in the post editor.</p>
<h2>Categories</h2>
<table><thead><tr><th>Category</th><th>Posts</th></tr></thead><tbody>${rows(cats)}</tbody></table>
<h2>Tags</h2>
<table><thead><tr><th>Tag</th><th>Posts</th></tr></thead><tbody>${rows(tags)}</tbody></table>`,
  );
}

function settingsView(saved = false) {
  const t = readTheme();
  const navText = Array.isArray(t.nav) ? t.nav.map((n) => `${n.label} | ${n.href}`).join('\n') : '';
  return page(
    'Settings',
    `<h1>Site settings</h1>
${saved ? '<p style="color:#1a7f4b">Saved. Run a build to apply.</p>' : ''}
<p class="muted">These override <code>site/config.mjs</code> at build time and are stored in <code>site/theme.json</code>.</p>
<form method="POST" action="/settings">
  <label>Site name<br><input type="text" name="siteName" value="${esc(t.siteName || '')}"></label>
  <label>Tagline<br><input type="text" name="tagline" value="${esc(t.tagline || '')}"></label>
  <label>Meta description<br><input type="text" name="description" value="${esc(t.description || '')}"></label>
  <label>Accent colour (hex)<br><input type="text" name="accent" value="${esc(t.accent || '')}" placeholder="#b4431f"></label>
  <label>Page background (hex)<br><input type="text" name="paper" value="${esc(t.paper || '')}" placeholder="#fbf8f3"></label>
  <label>Text colour (hex)<br><input type="text" name="ink" value="${esc(t.ink || '')}" placeholder="#17130f"></label>
  <label>Body font stack<br><input type="text" name="fontBody" value="${esc(t.fontBody || '')}" placeholder="system-ui, sans-serif"></label>
  <label>Heading font stack<br><input type="text" name="fontHeading" value="${esc(t.fontHeading || '')}" placeholder="Georgia, serif"></label>
  <label>Corner radius<br><input type="text" name="radius" value="${esc(t.radius || '')}" placeholder="10px"></label>
  <label>Navigation (one per line, <code>Label | /href</code>)<br>
    <textarea name="nav" rows="6" style="width:100%;max-width:32rem;font-family:ui-monospace,monospace">${esc(navText)}</textarea>
  </label>
  <p><button type="submit">Save settings</button></p>
</form>
<p class="muted">Leave a field blank to fall back to the default in <code>site/config.mjs</code>.</p>`,
  );
}

function writeTheme(data) {
  const clean = {};
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'string' && v.trim()) clean[k] = v.trim();
    else if (Array.isArray(v) && v.length) clean[k] = v;
  }
  fs.writeFileSync(THEME_FILE, JSON.stringify(clean, null, 2) + '\n');
}

function exportBackup(res) {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const name = `hone-and-season-backup-${stamp}.tar.gz`;
  const tmp = path.join(ROOT, `.backup-${stamp}.tar.gz`);
  const targets = ['content', 'data', 'site/config.mjs', 'site/theme.json', 'public/images'].filter((t) =>
    fs.existsSync(path.join(ROOT, t)),
  );
  execFile(
    'tar',
    ['-czf', tmp, ...targets],
    { cwd: ROOT },
    (err) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        return res.end('Backup failed: ' + err.message);
      }
      const buf = fs.readFileSync(tmp);
      fs.unlinkSync(tmp);
      res.writeHead(200, {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Content-Length': buf.length,
      });
      res.end(buf);
    },
  );
}

function loginView(error = '') {
  return page(
    'Sign in',
    `<h1>Sign in</h1>
${error ? `<p style="color:#a02020">${esc(error)}</p>` : ''}
<form method="POST" action="/login">
  <label>Admin token<br><input type="password" name="token" autofocus></label>
  <p><button type="submit">Sign in</button></p>
</form>
<p class="muted">The token is printed in the terminal where the admin started, or set via ADMIN_TOKEN.</p>`,
    { nav: false },
  );
}

/* ------------------------------------------------------------------ server */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const send = (code, body, headers = {}) => {
    res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
    res.end(body);
  };
  const json = (code, obj) => {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(obj));
  };

  if (url.pathname === '/login' && req.method === 'POST') {
    const body = await readBody(req);
    const token = new URLSearchParams(body).get('token') || '';
    if (safeEqual(token, TOKEN)) {
      res.writeHead(303, {
        Location: '/',
        'Set-Cookie': `${COOKIE}=${TOKEN}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`,
      });
      return res.end();
    }
    return send(401, loginView('That token is not right.'));
  }
  if (url.pathname === '/login') return send(200, loginView());
  if (url.pathname === '/logout') {
    res.writeHead(303, { Location: '/login', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0` });
    return res.end();
  }
  if (!authed(req)) return send(401, loginView());

  // preview of built site + media
  if (url.pathname.startsWith('/preview/')) {
    const rel = decodeURIComponent(url.pathname.replace('/preview/', ''));
    const base = rel.startsWith('images/') ? path.join(ROOT, 'public') : DIST;
    const target = path.join(base, rel);
    if (!target.startsWith(base)) return send(403, 'forbidden');
    const file = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
    if (!fs.existsSync(file)) return send(404, 'not found');
    const ext = path.extname(file);
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.xml': 'application/xml' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    return res.end(fs.readFileSync(file));
  }

  if (url.pathname === '/api/build' && req.method === 'POST') {
    const a = await run('python3', ['pipeline/make_images.py']);
    const b = await run('node', ['site/build.mjs']);
    return json(200, { ok: a.ok && b.ok, out: `${a.out}\n${b.out}` });
  }
  if (url.pathname === '/api/publish' && req.method === 'POST') {
    const a = await run('python3', ['pipeline/publish.py']);
    return json(200, { ok: a.ok, out: a.out });
  }
  if (url.pathname === '/api/refresh' && req.method === 'POST') {
    await run('python3', ['pipeline/seo_check.py']);
    await run('python3', ['pipeline/quality_gate.py']);
    await run('python3', ['pipeline/check_links.py', '--internal']);
    const d = await run('python3', ['pipeline/dashboard_data.py']);
    return json(200, { ok: d.ok, out: d.out });
  }

  if (url.pathname === '/save' && req.method === 'POST') {
    const body = new URLSearchParams(await readBody(req));
    const slug = (body.get('slug') || '').replace(/[^a-z0-9-]/gi, '');
    const content = body.get('content') || '';
    const file = path.join(POSTS, `${slug}.md`);
    if (!slug || !file.startsWith(POSTS)) return send(400, 'bad slug');
    fs.writeFileSync(file, content);
    return send(303, '', { Location: `/edit?slug=${encodeURIComponent(slug)}` });
  }

  if (url.pathname === '/create' && req.method === 'POST') {
    const body = new URLSearchParams(await readBody(req));
    const slug = (body.get('slug') || '').toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
    if (!slug) return send(400, 'bad slug');
    const file = path.join(POSTS, `${slug}.md`);
    if (fs.existsSync(file)) return send(409, 'exists');
    fs.writeFileSync(file, (body.get('content') || '').replace('slug: ""', `slug: "${slug}"`));
    return send(303, '', { Location: `/edit?slug=${encodeURIComponent(slug)}` });
  }

  if (url.pathname === '/taxonomy') return send(200, taxonomyView());
  if (url.pathname === '/settings' && req.method === 'POST') {
    const body = await readBody(req);
    const form = new URLSearchParams(body);
    const nav = (form.get('nav') || '')
      .split('\n')
      .map((line) => line.split('|').map((x) => x.trim()))
      .filter((parts) => parts[0] && parts[1])
      .map(([label, href]) => ({ label, href }));
    writeTheme({
      siteName: form.get('siteName') || '',
      tagline: form.get('tagline') || '',
      description: form.get('description') || '',
      accent: form.get('accent') || '',
      paper: form.get('paper') || '',
      ink: form.get('ink') || '',
      fontBody: form.get('fontBody') || '',
      fontHeading: form.get('fontHeading') || '',
      radius: form.get('radius') || '',
      ...(nav.length ? { nav } : {}),
    });
    return send(200, settingsView(true));
  }
  if (url.pathname === '/settings') return send(200, settingsView());
  if (url.pathname === '/export') return exportBackup(res);
  if (url.pathname === '/') return send(200, dashboardView());
  if (url.pathname === '/posts') return send(200, postsView());
  if (url.pathname === '/new') return send(200, newView());
  if (url.pathname === '/media') return send(200, mediaView());
  if (url.pathname === '/edit') return send(200, editorView(url.searchParams.get('slug') || ''));
  if (url.pathname === '/preview') return send(302, '', { Location: '/preview/' });

  send(404, page('Not found', '<p>No such page.</p>'));
});

server.listen(PORT, () => {
  console.log(`\nHone & Season admin  ->  http://localhost:${PORT}`);
  console.log(`Admin token: ${TOKEN}`);
  console.log('(set ADMIN_TOKEN to choose your own; this is a local tool, do not expose it publicly)\n');
});
