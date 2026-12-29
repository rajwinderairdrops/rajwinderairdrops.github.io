import fs from 'node:fs';
import path from 'node:path';
import { adUnit } from './templates.mjs';

const STYLE = `<style>
.ad{margin:28px auto;max-width:728px;display:flex;flex-direction:column;align-items:center;gap:6px;overflow:hidden}
.ad__label{font:11px/1 ui-sans-serif,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0}
</style>`;

function beforeNth(html, needle, n) {
  let i = -1;
  for (let k = 0; k < n; k += 1) {
    i = html.indexOf(needle, i + 1);
    if (i === -1) return -1;
  }
  return i;
}

// The extensions hub is hand-written HTML in public/, so it never sees the article
// template's ad slots. Inject the same units here instead of duplicating markup in
// twelve files that would then drift apart.
export function injectExtensionAds(html, config) {
  if (html.includes('ad--articleTop')) return html;

  const top = adUnit(config, 'articleTop', 'extension top, below the title', 280, { network: 'adsterra' });
  const mid = adUnit(config, 'articleMid', 'extension middle, after the second section', 280, { network: 'adsterra' });
  const end = adUnit(config, 'articleEnd', 'extension end, before the footer', 280, { network: 'adsterra' });
  if (!top && !mid && !end) return html;

  let out = html.replace('</head>', `${STYLE}</head>`);

  const h1 = out.indexOf('</h1>');
  if (top && h1 !== -1) {
    const at = h1 + '</h1>'.length;
    out = out.slice(0, at) + `\n${top}` + out.slice(at);
  }

  const h2s = out.split('<h2').length - 1;
  const midAt = h2s >= 3 ? beforeNth(out, '<h2', Math.ceil(h2s / 2) + 1) : -1;
  if (mid && midAt !== -1) out = out.slice(0, midAt) + `${mid}\n` + out.slice(midAt);

  const foot = out.lastIndexOf('<footer');
  if (end && foot !== -1) out = out.slice(0, foot) + `${end}\n` + out.slice(foot);

  return out;
}

export function injectExtensionAdsDir(dir, config) {
  if (!fs.existsSync(dir)) return 0;
  let changed = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      changed += injectExtensionAdsDir(p, config);
      continue;
    }
    if (entry.name !== 'index.html') continue;
    const html = fs.readFileSync(p, 'utf8');
    const next = injectExtensionAds(html, config);
    if (next !== html) {
      fs.writeFileSync(p, next);
      changed += 1;
    }
  }
  return changed;
}
