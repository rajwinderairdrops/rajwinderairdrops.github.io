import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Parse `---\nyaml\n---\nbody`. Returns { data, body }. */
export function parseFrontmatter(raw, file = '') {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!m) return { data: {}, body: raw.trim(), file };
  let data = {};
  try {
    data = yaml.load(m[1]) || {};
  } catch (err) {
    throw new Error(`Invalid YAML frontmatter in ${file}: ${err.message}`);
  }
  return { data, body: m[2].trim(), file };
}

export function readMarkdownDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const file = path.join(dir, f);
      const { data, body } = parseFrontmatter(fs.readFileSync(file, 'utf8'), file);
      return { ...data, body, file, filename: f };
    });
}

export function stringifyFrontmatter(data) {
  return `---\n${yaml.dump(data, { lineWidth: 100, noRefs: true, quotingType: '"' })}---\n`;
}

export function formatDate(date, opts = {}) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
    ...opts,
  });
}

export function isoDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}
