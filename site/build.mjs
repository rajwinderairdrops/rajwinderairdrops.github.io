import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { config, categoryBySlug } from './config.mjs';
import { loadPosts, loadPages, authorFor, relatedPosts, tagIndex, searchIndex, ensureDir } from './lib/content.mjs';
import { renderMarkdown } from './lib/markdown.mjs';
import { escapeHtml as esc, isoDate, formatDate } from './lib/frontmatter.mjs';
import { layout, seoHead, articleTemplate, listingTemplate, postCard, breadcrumbs, gearBlock, gearLink, adUnit } from './lib/templates.mjs';
import { injectExtensionAdsDir } from './lib/extension-ads.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

const AFFILIATES = (() => {
  let base;
  try {
    base = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/affiliates.json'), 'utf8'));
  } catch {
    return { enabled: false, categories: {}, overrides: {} };
  }
  // data/affiliate-links.json lets a real tracked URL replace the generic
  // search link for one query, without touching any article source.
  try {
    const extra = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/affiliate-links.json'), 'utf8'));
    base.overrides = { ...(base.overrides || {}), ...(extra.overrides || {}) };
  } catch {
    base.overrides = base.overrides || {};
  }
  return base;
})();
// Real rating and review counts for the products that resolved to a listing.
// Shown next to the link so a reader has something to judge it by.
const PICKS = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'data/amazon-picks.json'), 'utf8'));
  } catch {
    return {};
  }
})();
AFFILIATES.ratings = Object.fromEntries(
  Object.entries(PICKS)
    .filter(([, v]) => v.status === 'picked' && v.rating)
    .map(([q, v]) => [q, { rating: v.rating, ratings: v.ratings || 0 }]),
);

const ADS = {
  top: adUnit(config, 'articleTop', 'article top, below the table of contents', 280),
  mid: adUnit(config, 'articleMid', 'article middle, after the second section', 280),
  end: adUnit(config, 'articleEnd', 'article end, before the FAQ', 280),
  listing: adUnit(config, 'listing', 'listing page, after the first row of cards', 250, { network: 'adsterra' }),
};
const DIST = path.join(ROOT, 'dist');
const NOW = new Date();
// ship.py compares this stamp against the live page: 200s alone do not prove the
// new build is being served, only that something is.
// A content hash, not a timestamp or a commit: the local build and the CI build
// that publishes it must produce the same stamp, or ship.py can never confirm
// that the page it is checking is the build it just made.
config.buildId =
  process.env.BUILD_ID ||
  (() => {
    const hash = crypto.createHash('sha256');
    const dir = path.join(ROOT, 'content/posts');
    for (const f of fs.readdirSync(dir).sort()) {
      hash.update(f);
      hash.update(fs.readFileSync(path.join(dir, f)));
    }
    hash.update(fs.readFileSync(path.join(ROOT, 'site/config.mjs')));
    return hash.digest('hex').slice(0, 12);
  })();
const warnings = [];

const posts = loadPosts();
const pages = loadPages();
const tags = tagIndex(posts);

fs.rmSync(DIST, { recursive: true, force: true });
ensureDir(DIST);

function write(relPath, contents) {
  const full = path.join(DIST, relPath);
  ensureDir(path.dirname(full));
  fs.writeFileSync(full, contents);
}

function page({ title, description, path: p, content, bodyClass = '', image, type, noindex, extraLd, showNewsletter = true, lang = '' }) {
  const head = seoHead({ config, title, description, path: p, image, type, noindex, extraLd });
  return layout({ config, head, content, bodyClass, currentPath: p, showNewsletter, affiliates: AFFILIATES, lang });
}

/* ----------------------------------------------------------------- ads.txt */
if (config.adsense.client) {
  const pub = config.adsense.client.replace(/^ca-/, '');
  write('/ads.txt', `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
}

/* ------------------------------------------------------------------ home */

const featured = posts.find((p) => p.featured) || posts[0];
const latest = posts.filter((p) => p !== featured).slice(0, 6);
const startHere = ['/how-to-season-a-carbon-steel-pan/', '/knife-sharpening-angle/', '/how-to-fix-a-rusty-cast-iron-pan/']
  .map((u) => posts.find((p) => `/${p.slug}/` === u))
  .filter(Boolean);

const hero = `<section class="hero">
  <div class="wrap hero__grid">
    <div class="hero__copy">
      <p class="eyebrow">Source-backed kitchen craft</p>
      <h1 class="hero__title">Sharper knives.<br>Better pans.<br><em>Cooking that lasts.</em></h1>
      <p class="hero__lede">Every guide here answers one real problem — a flaking seasoning, a dull edge, a pan that sticks — and cites the metallurgy, standards, or manufacturer data behind the answer.</p>
      <div class="hero__actions">
        <a class="btn btn--primary" href="/start-here/">Start here</a>
        <a class="btn btn--ghost" href="/category/knives/">Knives &amp; sharpening</a>
      </div>
    </div>
    <div class="hero__feature">
      ${featured ? postCard(featured, { featured: true }) : ''}
    </div>
  </div>
</section>`;

const startHereBlock = startHere.length
  ? `<section class="wrap section">
  <div class="section__head"><h2 class="section__title">Start with these</h2><p class="section__sub">The three questions readers ask most.</p></div>
  <ol class="paths">${startHere
    .map(
      (p, i) => `<li class="path">
      <span class="path__num">0${i + 1}</span>
      <a class="path__link" href="/${esc(p.slug)}/">
        <span class="path__title">${esc(p.title)}</span>
        <span class="path__desc">${esc(p.description)}</span>
      </a>
      <span class="path__time">${p.readingTime} min</span>
    </li>`,
    )
    .join('')}</ol>
</section>`
  : '';

const latestBlock = `<section class="wrap section">
  <div class="section__head">
    <h2 class="section__title">Latest</h2>
    <a class="section__more" href="/articles/">All articles &rarr;</a>
  </div>
  <div class="grid grid--3">${latest.map((p) => postCard(p)).join('')}</div>
</section>`;

const categoryBlock = `<section class="wrap section">
  <div class="section__head"><h2 class="section__title">Browse by topic</h2></div>
  <div class="cats">${config.categories
    .map((c) => {
      const count = posts.filter((p) => p.categorySlug === c.slug).length;
      return `<a class="cat" href="/category/${c.slug}/">
      <span class="cat__name">${esc(c.name)}</span>
      <span class="cat__desc">${esc(c.description)}</span>
      <span class="cat__count">${count} ${count === 1 ? 'article' : 'articles'}</span>
    </a>`;
    })
    .join('')}</div>
</section>`;

const trustBlock = `<section class="trust">
  <div class="wrap trust__inner">
    <h2 class="trust__title">How this site is written</h2>
    <div class="trust__cols">
      <div><h3>Research first</h3><p>Every article starts from manufacturer care instructions, standards bodies, or named third-party testing. Claims we cannot source do not go in.</p></div>
      <div><h3>No invented testing</h3><p>We do not claim to have tested a product we have not tested. Buying guides are spec-based comparisons, and they say so.</p></div>
      <div><h3>Corrections in public</h3><p>When we get something wrong we fix it and note the update date. Email us and you will get a reply.</p></div>
    </div>
    <p class="trust__link"><a href="/editorial-policy/">Read the full editorial policy</a></p>
  </div>
</section>`;

const homeContent = `${hero}${startHereBlock}${latestBlock}${ADS.listing}${categoryBlock}${trustBlock}`;
const homeExtraLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: config.name,
    url: config.url,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${config.url}/search/?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: config.name,
    url: config.url,
    logo: `${config.url}/images/logo.png`,
    email: config.publisher.email,
    foundingDate: String(config.foundedYear),
  },
];

write(
  'index.html',
  page({
    title: `${config.name} — ${config.tagline}`,
    description: config.description,
    path: '/',
    content: homeContent,
    bodyClass: 'home',
    extraLd: homeExtraLd,
  }),
);

/* --------------------------------------------------------- pagination */

function paginate(items, per) {
  const pages = [];
  for (let i = 0; i < items.length; i += per) pages.push(items.slice(i, i + per));
  return pages.length ? pages : [[]];
}

const allPages = paginate(posts, config.postsPerPage);
allPages.forEach((chunk, i) => {
  const n = i + 1;
  if (n === 1) return;
  const content = `<div class="wrap">
${breadcrumbs([{ label: 'Home', href: '/' }, { label: 'Articles', href: '/articles/' }, { label: `Page ${n}` }])}
<header class="section__header"><h1 class="section__title">All articles</h1><p class="section__intro">Page ${n} of ${allPages.length}</p></header>
<div class="grid grid--3">${chunk.map((p) => postCard(p)).join('')}</div>
${pager(n, allPages.length, (x) => (x === 1 ? '/articles/' : `/articles/page/${x}/`))}
</div>`;
  write(
    `articles/page/${n}/index.html`,
    page({
      title: `All articles — page ${n} | ${config.name}`,
      description: `Browse page ${n} of kitchen knife and cookware guides from ${config.name}.`,
      path: `/articles/page/${n}/`,
      content,
      noindex: true,
    }),
  );
});

write(
  'articles/index.html',
  page({
    title: `All articles | ${config.name}`,
    description: `Every guide on ${config.name}: knives, sharpening, cast iron, carbon steel, stainless, and cookware buying.`,
    path: '/articles/',
    content: `<div class="wrap">
${breadcrumbs([{ label: 'Home', href: '/' }, { label: 'Articles' }])}
<header class="section__header"><h1 class="section__title">All articles</h1><p class="section__intro">${posts.length} guides, newest first.</p></header>
<div class="grid grid--3">${allPages[0].map((p) => postCard(p)).join('')}</div>
${ADS.listing}
${pager(1, allPages.length, (x) => (x === 1 ? '/articles/' : `/articles/page/${x}/`))}
</div>`,
  }),
);

function pager(current, total, hrefFor) {
  if (total <= 1) return '';
  const items = [];
  for (let i = 1; i <= total; i += 1) {
    items.push(
      i === current
        ? `<li><span aria-current="page">${i}</span></li>`
        : `<li><a href="${hrefFor(i)}">${i}</a></li>`,
    );
  }
  return `<nav class="pagination" aria-label="Pagination"><ul>${items.join('')}</ul></nav>`;
}

/* ------------------------------------------------------------- posts */

posts.forEach((post, idx) => {
  const { html, toc } = renderMarkdown(post.body, { posts, currentSlug: post.slug });
  const author = authorFor(post);
  const crumbs = breadcrumbs([
    { label: 'Home', href: '/' },
    { label: post.categoryName, href: `/category/${post.categorySlug}/` },
    { label: post.title },
  ]);
  const newer = posts[idx - 1];
  const older = posts[idx + 1];
  const related = relatedPosts(post, posts, 3);
  let htmlWithGear = html.replace(/\{\{gear:([^|]+)\|([^}]+)\}\}/g, (_, q, label) =>
    gearLink(q.trim(), label.trim(), AFFILIATES, post.slug),
  );
  if (ADS.mid) {
    // Placed on a section boundary so an ad never splits a paragraph.
    const sections = htmlWithGear.split(/(?=<h2 )/);
    if (sections.length > 2) {
      sections.splice(2, 0, ADS.mid);
      htmlWithGear = sections.join('');
    }
  }
  const content = articleTemplate({ config, post, html: htmlWithGear, toc, related, prev: newer, next: older, crumbs, author, gear: AFFILIATES, ads: ADS });
  const head = seoHead({
    config,
    title: post.seo_title || `${post.title} | ${config.name}`,
    description: post.description,
    path: `/${post.slug}/`,
    image: post.ogImage,
    type: 'article',
    published: post.published,
    modified: post.updated,
    author: author.name,
    section: post.categoryName,
    tags: post.tags,
    sources: post.sources || [],
    faq: post.faq || [],
    wordCount: post.wordCount,
    recipe: post.recipe,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: post.categoryName, href: `/category/${post.categorySlug}/` },
      { label: post.title, href: `/${post.slug}/` },
    ],
  });
  write(`/${post.slug}/index.html`, layout({ config, head, content, bodyClass: 'article', currentPath: `/${post.slug}/`, affiliates: AFFILIATES, lang: post.lang || '' }));
});

/* ------------------------------------------------- Hindi desk hubs (hi) */

const DESKS = [
  {
    category: 'yojana',
    path: '/yojana/',
    eyebrow: 'सरकारी योजना डेस्क',
    title: 'सरकारी योजना: किस्त, कार्ड और आवेदन की जानकारी',
    description:
      'सरकारी योजनाओं की पूरी जानकारी हिंदी में: किस्त चेक करना, कार्ड बनवाना, दस्तावेज, आवेदन और गलती सुधारने का तरीका। आधिकारिक पोर्टल के लिंक के साथ।',
    intro: [
      'योजना का नाम सबको पता होता है, प्रक्रिया किसी को नहीं। यहाँ हर लेख आधिकारिक पोर्टल से बनाया जाता है: कहाँ आवेदन होता है, कौन से कागज लगते हैं, किस स्टेप पर काम अटकता है और गलती कैसे सुधरती है। तारीख या राशि का दावा तभी किया जाता है जब सरकारी सूचना में हो।',
      'सवाल एक जैसे हैं: पैसा कब आएगा, कार्ड कहाँ बनेगा, नाम क्यों कटा। इसलिए लेख भी उसी क्रम में लिखे जाते हैं, पहले जाँच, फिर दस्तावेज, फिर आवेदन।',
    ],
  },
  {
    category: 'sone-chandi',
    path: '/sone-chandi/',
    eyebrow: 'सोना-चांदी डेस्क',
    title: 'सोना-चांदी: भाव, हॉलमार्किंग और खरीदने से पहले की जाँच',
    description:
      'सोने और चांदी के भाव कैसे तय होते हैं, 22 और 24 कैरेट में अंतर, हॉलमार्किंग, मेकिंग चार्ज और गिरवी रखने से पहले की पूरी जाँच, हिंदी में।',
    intro: [
      'सोना खरीदना आसान है, समझदारी से खरीदना मुश्किल। भाव दिन में बदलता है, मेकिंग चार्ज अलग जुड़ता है, और बेचते समय वही चार्ज पूरा वापस नहीं मिलता। यहाँ हर लेख भाव की गणना, हॉलमार्किंग और असली-नकली की जाँच पर केंद्रित है।',
      'कोई भी लेख आज का भाव गढ़कर नहीं लिखता। भाव के लिए आधिकारिक स्रोत का लिंक दिया जाता है, और दाम से जुड़ी हर बात में तारीख और स्रोत साफ रहता है।',
    ],
  },
];

for (const desk of DESKS) {
  const deskPosts = posts.filter((p) => p.categorySlug === desk.category);
  if (!deskPosts.length) continue;
  const cards = deskPosts.slice(0, 24).map((p) => postCard(p)).join('');
  const intro = `<section class="wrap section">
  <p class="eyebrow">${desk.eyebrow}</p>
  <h1>${desk.title}</h1>
  ${desk.intro.map((t) => `<p class="lede">${t}</p>`).join('\n  ')}
</section>`;
  const dir = `<section class="wrap section"><div class="grid grid--3">${cards}</div></section>`;
  write(
    `${desk.path}index.html`,
    page({
      title: `${desk.title} | ${config.name}`,
      description: desk.description,
      path: desk.path,
      lang: 'hi',
      content: intro + dir,
      showNewsletter: false,
    }),
  );
}

/* ------------------------------------------------------ templates shop */

const catalogue = JSON.parse(fs.readFileSync(new URL('../data/templates.json', import.meta.url), 'utf8'));
const packCards = catalogue.packs
  .map((pack) => {
    const items = pack.includes.map((i) => `<li>${i}</li>`).join('');
    const cta = pack.buy_url
      ? `<a class="btn" href="${pack.buy_url}" rel="sponsored nofollow noopener">खरीदें · ₹${pack.price_inr}</a>`
      : `<span class="chip">जल्द उपलब्ध</span>`;
    const sample = pack.sample
      ? `<a class="card__sample" href="${pack.sample}" aria-label="${pack.name_hi} का नमूना">
    <img src="${pack.sample}" alt="${pack.name_hi} का नमूना पेज" loading="lazy" width="600" height="849">
  </a>`
      : '';
    return `<article class="card">
  ${sample}
  <div class="card__body">
    <p class="eyebrow"><span class="chip">Canva टेम्पलेट</span></p>
    <h3 class="card__title">${pack.name_hi}</h3>
    <p class="card__desc">${pack.name_en} — ${pack.audience}.</p>
    <ul>${items}</ul>
    ${cta}
  </div>
</article>`;
  })
  .join('');

write(
  'templates/index.html',
  page({
    title: `कैनवा टेम्पलेट पैक | ${config.name}`,
    description:
      'कैनवा में खोलकर बदलने वाले टेम्पलेट पैक: शादी का कार्ड, रिज़्यूमे, दुकान की रेट लिस्ट, ट्यूशन पोस्टर। एक बार खरीदें, जितनी बार चाहें इस्तेमाल करें।',
    path: '/templates/',
    lang: 'hi',
    content: `<section class="wrap section">
  <p class="eyebrow">टेम्पलेट दुकान</p>
  <h1>कैनवा टेम्पलेट पैक</h1>
  <p class="lede">हर पैक में कैनवा का लिंक होता है। खोलिए, अपना नाम और फोटो लगाइए, PDF या PNG डाउनलोड कीजिए। डिज़ाइन सीखने की जरूरत नहीं, सिर्फ मोबाइल चाहिए।</p>
  <p class="lede">भुगतान और डाउनलोड हमारे साझेदार स्टोर से होता है, इसलिए फाइल खरीदते ही मिल जाती है। जो पैक अभी तैयार नहीं हैं, उन पर "जल्द उपलब्ध" लिखा है — पहले से पैसा नहीं लिया जाता।</p>
</section>
<section class="wrap section"><div class="grid grid--3">${packCards}</div></section>`,
    showNewsletter: false,
  }),
);

/* ---------------------------------------------------------- categories */

for (const cat of config.categories) {
  const catPosts = posts.filter((p) => p.categorySlug === cat.slug);
  const chunks = paginate(catPosts, config.postsPerPage);
  chunks.forEach((chunk, i) => {
    const n = i + 1;
    const p = n === 1 ? `/category/${cat.slug}/` : `/category/${cat.slug}/page/${n}/`;
    const content = `<div class="wrap">
${breadcrumbs([{ label: 'Home', href: '/' }, { label: cat.name, ...(n === 1 ? {} : { href: `/category/${cat.slug}/` }) }])}
<header class="section__header">
  <p class="eyebrow">Topic</p>
  <h1 class="section__title">${esc(cat.name)}</h1>
  <p class="section__intro">${esc(cat.description)}</p>
</header>
<div class="grid grid--3">${chunk.map((x) => postCard(x)).join('')}</div>
${ADS.listing}
${pager(n, chunks.length, (x) => (x === 1 ? `/category/${cat.slug}/` : `/category/${cat.slug}/page/${x}/`))}
</div>`;
    write(
      `${p.slice(1)}index.html`,
      page({
        title: n === 1 ? `${cat.name} guides | ${config.name}` : `${cat.name} — page ${n} | ${config.name}`,
        description: cat.description,
        path: p,
        content,
        noindex: n > 1,
        extraLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: cat.name,
            description: cat.description,
            url: `${config.url}${p}`,
            hasPart: chunk.map((x) => ({ '@type': 'Article', headline: x.title, url: `${config.url}/${x.slug}/` })),
          },
        ],
      }),
    );
  });
}

/* -------------------------------------------------------------- tags */

for (const tag of tags) {
  const content = `<div class="wrap">
${breadcrumbs([{ label: 'Home', href: '/' }, { label: 'Tags' }, { label: tag.name }])}
<header class="section__header">
  <p class="eyebrow">Tag</p>
  <h1 class="section__title">${esc(tag.name)}</h1>
  <p class="section__intro">${tag.posts.length} ${tag.posts.length === 1 ? 'article' : 'articles'} tagged “${esc(tag.name)}”.</p>
</header>
<div class="grid grid--3">${tag.posts.map((p) => postCard(p)).join('')}</div>
${tag.posts.length >= 3 ? ADS.listing : ''}
</div>`;
  write(
    `tag/${tag.slug}/index.html`,
    page({
      title: `${tag.name} articles | ${config.name}`,
      description: `Every ${config.name} guide tagged “${tag.name}” — practical, source-backed kitchen craft for knives, pans, and cookware care.`,
      path: `/tag/${tag.slug}/`,
      content,
      noindex: tag.posts.length < 3,
    }),
  );
}

/* ----------------------------------------------------------- authors */

for (const author of config.authors) {
  const authored = posts.filter((p) => p.authorSlug === author.slug);
  const content = `<div class="wrap">
${breadcrumbs([{ label: 'Home', href: '/' }, { label: 'Authors' }, { label: author.name }])}
<header class="author-header">
  <div class="author-box__avatar author-box__avatar--lg" aria-hidden="true">H&amp;S</div>
  <div>
    <h1 class="section__title">${esc(author.name)}</h1>
    <p class="section__intro">${esc(author.bio)}</p>
    <ul class="chips">${author.expertise.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
  </div>
</header>
<div class="grid grid--3">${authored.map((p) => postCard(p)).join('')}</div>
</div>`;
  write(
    `authors/${author.slug}/index.html`,
    page({
      title: `${author.name} | ${config.name}`,
      description: author.bio.slice(0, 155),
      path: `/authors/${author.slug}/`,
      content,
      extraLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: author.name,
          description: author.bio,
          url: `${config.url}/authors/${author.slug}/`,
        },
      ],
    }),
  );
}

/* ------------------------------------------------------ static pages */

for (const p of pages) {
  const { html, toc } = renderMarkdown(p.body, { posts, currentSlug: p.slug });
  const content = `<div class="wrap wrap--narrow">
${breadcrumbs([{ label: 'Home', href: '/' }, { label: p.title }])}
<article class="post post--page">
  <header class="post__header"><h1 class="post__title">${esc(p.title)}</h1>${p.description ? `<p class="post__standfirst">${esc(p.description)}</p>` : ''}</header>
  ${toc.length >= 3 ? tocBlockLocal(toc) : ''}
  <div class="prose">${html}</div>
</article>
</div>`;
  write(
    `${p.slug}/index.html`,
    page({
      title: p.seo_title || `${p.title} | ${config.name}`,
      description: p.description || config.description,
      path: `/${p.slug}/`,
      content,
      noindex: p.noindex === true,
    }),
  );
}

function tocBlockLocal(toc) {
  return `<nav class="toc" aria-labelledby="toc-title"><h2 id="toc-title" class="toc__title">On this page</h2><ol>${toc
    .filter((t) => t.level === 2)
    .map((t) => `<li><a href="#${esc(t.id)}">${esc(t.text)}</a></li>`)
    .join('')}</ol></nav>`;
}

/* ------------------------------------------------------------- search */

write(
  'search/index.html',
  page({
    title: `Search | ${config.name}`,
    description: `Search every guide on ${config.name}.`,
    path: '/search/',
    noindex: true,
    content: `<div class="wrap wrap--narrow">
${breadcrumbs([{ label: 'Home', href: '/' }, { label: 'Search' }])}
<header class="section__header"><h1 class="section__title">Search</h1><p class="section__intro">Type a problem, not a keyword.</p></header>
<form class="search__page-form" role="search" onsubmit="return false">
  <label class="sr-only" for="q">Search articles</label>
  <input id="q" type="search" placeholder="pan rusted overnight" autocomplete="off" autofocus>
</form>
<div id="search-page-results" class="search__results search__results--page" aria-live="polite"></div>
</div>`,
  }),
);

write(
  '404.html',
  page({
    title: `Page not found | ${config.name}`,
    description: 'That page does not exist. Try the article index or search.',
    path: '/404.html',
    noindex: true,
    content: `<div class="wrap wrap--narrow notfound">
<h1 class="section__title">404 — this pan is empty</h1>
<p class="section__intro">The page you wanted is gone or never existed. Search is the fastest way out.</p>
<p><a class="btn btn--primary" href="/articles/">Browse all articles</a> <a class="btn btn--ghost" href="/">Go home</a></p>
</div>`,
  }),
);

/* ------------------------------------------------- sitemap / rss / etc */

const extraUrlsPath = path.join(ROOT, 'data', 'extra-urls.json');
const extraUrls = fs.existsSync(extraUrlsPath)
  ? JSON.parse(fs.readFileSync(extraUrlsPath, 'utf8'))
  : [];

const urls = [
  { loc: '/', lastmod: isoDate(posts[0]?.updated || NOW), priority: '1.0', changefreq: 'daily' },
  { loc: '/articles/', lastmod: isoDate(posts[0]?.updated || NOW), priority: '0.9', changefreq: 'daily' },
  ...posts.map((p) => ({
    loc: `/${p.slug}/`,
    lastmod: isoDate(p.updated),
    priority: '0.8',
    changefreq: 'monthly',
  })),
  ...config.categories.map((c) => ({
    loc: `/category/${c.slug}/`,
    lastmod: isoDate(posts.filter((p) => p.categorySlug === c.slug)[0]?.updated || NOW),
    priority: '0.6',
    changefreq: 'weekly',
  })),
  // Tag pages under three articles are noindex, so listing them here would only
  // hand Google a contradiction: submitted, then told to stay out of the index.
  ...tags
    .filter((tag) => tag.posts.length >= 3)
    .map((tag) => ({
      loc: `/tag/${tag.slug}/`,
      lastmod: isoDate(tag.posts[0]?.updated || NOW),
      priority: '0.4',
      changefreq: 'weekly',
    })),
  ...pages.map((p) => ({ loc: `/${p.slug}/`, lastmod: isoDate(NOW), priority: '0.3', changefreq: 'yearly' })),
  ...DESKS.filter((d) => posts.some((p) => p.categorySlug === d.category)).map((d) => ({
    loc: d.path,
    lastmod: isoDate(NOW),
    priority: '0.7',
    changefreq: 'weekly',
  })),
  { loc: '/templates/', lastmod: isoDate(NOW), priority: '0.6', changefreq: 'weekly' },
  // Static sections shipped in public/ (the extensions hub) keep their own sitemap.
  ...extraUrls,
];

write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url><loc>${config.url}${u.loc}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`,
  )
  .join('\n')}
</urlset>
`,
);

write(
  'robots.txt',
  `# ${config.name}
User-agent: *
Allow: /
Disallow: /admin/
Disallow: /search/
Disallow: /*?q=

# AI crawlers: content is human-reviewed and original; crawling is welcome.
User-agent: GPTBot
Allow: /

Sitemap: ${config.url}/sitemap.xml
Sitemap: ${config.url}/sitemap_index.xml
`,
);

// ads.txt exists only when a publisher id does. A file with nothing but comments is not a
// declaration, and networks treat a malformed ads.txt as worse than a missing one.
const adsLines = [];
if (config.adsense.client) {
  adsLines.push(`google.com, ${config.adsense.client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0`);
}
if (config.adsterra.publisher) adsLines.push(`adsterra.com, ${config.adsterra.publisher}, DIRECT`);
if (adsLines.length) {
  write('ads.txt', `# ${config.name}\n${adsLines.join('\n')}\n`);
}

const feedPosts = posts.slice(0, 20);
write(
  'rss.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${esc(config.name)}</title>
  <link>${config.url}/</link>
  <description>${esc(config.description)}</description>
  <language>en-us</language>
  <lastBuildDate>${(posts[0]?.updated || NOW).toUTCString()}</lastBuildDate>
  <atom:link href="${config.url}/rss.xml" rel="self" type="application/rss+xml"/>
${feedPosts
  .map(
    (p) => `  <item>
    <title>${esc(p.title)}</title>
    <link>${config.url}/${p.slug}/</link>
    <guid isPermaLink="true">${config.url}/${p.slug}/</guid>
    <pubDate>${p.published.toUTCString()}</pubDate>
    <category>${esc(p.categoryName)}</category>
    <description>${esc(p.description)}</description>
  </item>`,
  )
  .join('\n')}
</channel>
</rss>
`,
);

write('search-index.json', JSON.stringify(searchIndex(posts)));

/* -------------------------------------------------------------- assets */

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else {
      ensureDir(path.dirname(d));
      fs.copyFileSync(s, d);
    }
  }
}

copyDir(path.join(ROOT, 'site/src/assets'), path.join(DIST, 'assets'));
copyDir(path.join(ROOT, 'public'), DIST);
const adsInjected = injectExtensionAdsDir(path.join(DIST, 'extensions'), config);

const css = fs.readFileSync(path.join(ROOT, 'site/src/styles/main.css'), 'utf8');
const minCss = css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{}:;,>])\s*/g, '$1')
  .trim();
ensureDir(path.join(DIST, 'assets'));
fs.writeFileSync(path.join(DIST, 'assets/main.css'), minCss);

/* -------------------------------------------------------------- report */

const manifest = {
  builtAt: NOW.toISOString(),
  siteUrl: config.url,
  publishedPosts: posts.length,
  pages: pages.length,
  categories: config.categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    count: posts.filter((p) => p.categorySlug === c.slug).length,
  })),
  tags: tags.length,
  warnings,
  posts: posts.map((p) => ({
    slug: p.slug,
    title: p.title,
    published: isoDate(p.published),
    updated: isoDate(p.updated),
    words: p.wordCount,
    category: p.categorySlug,
    hasImage: fs.existsSync(path.join(ROOT, 'public', p.image.replace(/^\//, ''))),
    hasSources: Boolean(p.sources?.length),
  })),
};
ensureDir(path.join(ROOT, 'data'));
fs.writeFileSync(path.join(ROOT, 'data/build.json'), JSON.stringify(manifest, null, 2));

console.log(`Built ${posts.length} posts, ${tags.length} tags, ${pages.length} pages -> dist/`);
const missingImages = manifest.posts.filter((p) => !p.hasImage).length;
if (missingImages) console.warn(`WARNING: ${missingImages} posts reference a missing image`);
