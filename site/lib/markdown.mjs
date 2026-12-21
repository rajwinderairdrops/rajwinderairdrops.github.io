import { marked } from 'marked';
import { escapeHtml, slugify } from './frontmatter.mjs';

marked.setOptions({ gfm: true, breaks: false, headerIds: false, mangle: false });

/** Add id attributes to h2/h3 and collect a table of contents. */
function withHeadingIds(html) {
  const toc = [];
  const used = new Map();
  const out = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (match, level, inner) => {
    const text = inner.replace(/<[^>]+>/g, '').trim();
    let id = slugify(text) || `section-${toc.length + 1}`;
    const n = used.get(id) || 0;
    used.set(id, n + 1);
    if (n > 0) id = `${id}-${n + 1}`;
    toc.push({ level: Number(level), text, id });
    return `<h${level} id="${escapeHtml(id)}">${inner}</h${level}>`;
  });
  return { html: out, toc };
}

/**
 * Link the first plain-text mention of other published article titles.
 * Conservative: skips headings, existing links, code, and only links once per target.
 */
function autoInternalLinks(html, posts, currentSlug, limit = 3) {
  if (!posts.length || limit <= 0) return html;
  const candidates = posts
    .filter((p) => p.slug !== currentSlug && p.title && p.title.length >= 18)
    .slice(0, 60)
    .map((p) => ({ title: p.title.replace(/\s*[|:—-]\s*.*$/, '').trim(), slug: p.slug }))
    .filter((p) => p.title.length >= 18)
    .sort((a, b) => b.title.length - a.title.length);

  const protectedRanges = [];
  const re = /<(h[1-6]|a|code|pre|blockquote|figure|table)\b[\s\S]*?<\/\1>/gi;
  let m;
  while ((m = re.exec(html))) protectedRanges.push([m.index, m.index + m[0].length]);
  // Gear markers are expanded after this pass and their query becomes a URL, so
  // linking a phrase inside one writes an anchor into the affiliate href.
  const marker = /\{\{[\s\S]*?\}\}/g;
  while ((m = marker.exec(html))) protectedRanges.push([m.index, m.index + m[0].length]);
  const overlaps = (s, e) => protectedRanges.some(([a, b]) => s < b && e > a);

  let linked = 0;
  for (const c of candidates) {
    if (linked >= limit) break;
    const escaped = c.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const needle = new RegExp(`(?<![\\w>])${escaped}(?![\\w<])`, 'i');
    const hit = needle.exec(html);
    if (!hit) continue;
    if (overlaps(hit.index, hit.index + hit[0].length)) continue;
    const anchor = `<a href="/${c.slug}/">${hit[0]}</a>`;
    html = html.slice(0, hit.index) + anchor + html.slice(hit.index + hit[0].length);
    linked += 1;
  }
  return html;
}

export function renderMarkdown(body, { posts = [], currentSlug = '', autoLinks = 3 } = {}) {
  const raw = marked.parse(body || '');
  const { html, toc } = withHeadingIds(raw);
  return { html: autoInternalLinks(html, posts, currentSlug, autoLinks), toc };
}

export function readingTime(body) {
  const words = (body || '').replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 225));
}

export function countWords(body) {
  return (body || '').replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
}
