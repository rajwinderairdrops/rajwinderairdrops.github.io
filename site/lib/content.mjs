import fs from 'node:fs';
import path from 'node:path';
import { config, categoryBySlug, authorBySlug } from '../config.mjs';
import { readMarkdownDir, slugify, isoDate } from './frontmatter.mjs';
import { countWords, readingTime } from './markdown.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const POSTS_DIR = path.join(ROOT, 'content/posts');
const PAGES_DIR = path.join(ROOT, 'content/pages');

export function loadPosts({ includeFuture = false, now = new Date() } = {}) {
  const rows = readMarkdownDir(POSTS_DIR);
  const seen = new Set();
  const posts = [];

  for (const row of rows) {
    const slug = row.slug || path.basename(row.filename, '.md');
    if (seen.has(slug)) throw new Error(`Duplicate post slug: ${slug} (${row.filename})`);
    seen.add(slug);

    const status = row.status || 'draft';
    const published = row.published ? new Date(row.published) : null;
    if (status === 'published' && (!published || Number.isNaN(published.getTime()))) {
      throw new Error(`Post ${slug} is published but has no valid 'published' date`);
    }
    if (!includeFuture && published && published > now) continue;
    if (status !== 'published') continue;

    const cat = categoryBySlug.get(row.category);
    if (!cat) throw new Error(`Post ${slug} has unknown category '${row.category}'`);

    posts.push({
      ...row,
      slug,
      status,
      categorySlug: cat.slug,
      categoryName: cat.name,
      published,
      updated: row.updated ? new Date(row.updated) : published,
      readingTime: readingTime(row.body),
      wordCount: countWords(row.body),
      tags: Array.isArray(row.tags) ? row.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      image: row.image || `/images/posts/${slug}.png`,
      imageSmall: `/images/posts/${slug}-640.png`,
      ogImage: row.og_image || `/images/og/${slug}.png`,
      imageAlt: row.image_alt || row.title,
      authorSlug: row.author || config.authors[0].slug,
    });
  }

  return posts.sort((a, b) => b.published - a.published || a.title.localeCompare(b.title));
}

export function loadPages() {
  return readMarkdownDir(PAGES_DIR).map((p) => ({
    ...p,
    slug: p.slug || path.basename(p.filename, '.md'),
  }));
}

export function authorFor(post) {
  return authorBySlug.get(post.authorSlug) || config.authors[0];
}

export function relatedPosts(post, all, limit = 3) {
  const scored = all
    .filter((p) => p.slug !== post.slug)
    .map((p) => {
      let score = 0;
      if (p.categorySlug === post.categorySlug) score += 3;
      const shared = p.tags.filter((t) => post.tags.includes(t));
      score += shared.length * 2;
      const days = Math.abs(p.published - post.published) / 86400000;
      score += Math.max(0, 2 - days / 120);
      return { p, score };
    })
    .sort((a, b) => b.score - a.score || b.p.published - a.p.published);
  return scored.slice(0, limit).map((s) => s.p);
}

export function tagIndex(posts) {
  const map = new Map();
  for (const p of posts) {
    for (const t of p.tags) {
      const slug = slugify(t);
      if (!map.has(slug)) map.set(slug, { slug, name: t, posts: [] });
      map.get(slug).posts.push(p);
    }
  }
  return [...map.values()].sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name));
}

export function searchIndex(posts) {
  return posts.map((p) => ({
    t: p.title,
    d: p.description,
    u: `/${p.slug}/`,
    c: p.categoryName,
    g: p.tags,
    b: p.body.replace(/[#*_>`\[\]()]/g, ' ').replace(/\s+/g, ' ').slice(0, 1200),
    w: p.wordCount,
    p: isoDate(p.published),
  }));
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}
