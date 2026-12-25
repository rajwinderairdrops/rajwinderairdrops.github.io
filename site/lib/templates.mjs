import { escapeHtml, formatDate, isoDate } from './frontmatter.mjs';

const esc = escapeHtml;

function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
}

function socialLinks(config) {
  const labels = { x: 'X', instagram: 'Instagram', pinterest: 'Pinterest', youtube: 'YouTube' };
  return Object.entries(config.social)
    .filter(([, url]) => url)
    .map(([k, url]) => `<a href="${esc(url)}" rel="me noopener" target="_blank">${labels[k] || k}</a>`)
    .join('');
}

export function seoHead({
  config,
  title,
  description,
  path,
  image,
  type = 'website',
  published,
  modified,
  author,
  section,
  tags = [],
  sources = [],
  faq = [],
  breadcrumbs = [],
  noindex = false,
  extraLd = [],
  wordCount,
  recipe,
}) {
  const url = `${config.url}${path}`;
  const img = image ? `${config.url}${image}` : `${config.url}/images/og-default.png`;
  const ld = [];

  ld.push({
    '@context': 'https://schema.org',
    '@type': type === 'article' ? 'BlogPosting' : 'WebPage',
    headline: title,
    description,
    image: [img],
    ...(published ? { datePublished: new Date(published).toISOString() } : {}),
    ...(modified ? { dateModified: new Date(modified).toISOString() } : {}),
    ...(author ? { author: { '@type': 'Organization', name: author } } : {}),
    publisher: {
      '@type': 'Organization',
      name: config.name,
      logo: { '@type': 'ImageObject', url: `${config.url}/images/logo.png` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    ...(section ? { articleSection: section } : {}),
    ...(tags.length ? { keywords: tags.join(', ') } : {}),
    ...(wordCount ? { wordCount } : {}),
    ...(sources.length
      ? { citation: sources.map((s) => ({ '@type': 'CreativeWork', name: s.title, url: s.url })) }
      : {}),
    isAccessibleForFree: true,
  });

  if (breadcrumbs.length) {
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((b, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: b.label,
        item: `${config.url}${b.href}`,
      })),
    });
  }

  if (faq.length) {
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }

  if (recipe) {
    // Plain text steps, not HowToStep objects. Google's validator demands an image or video on
    // every HowToStep, which would mean inventing a photo per step. A list of strings is valid
    // schema.org and asks for nothing that does not exist.
    const steps = recipe.steps || [];
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: recipe.name || title,
      description,
      url: `${config.url}${path}`.replace(/\/+$/, '') + '/',
      mainEntityOfPage: `${config.url}${path}`.replace(/\/+$/, '') + '/',
      image: [img.startsWith('http') ? img : `${config.url}${img}`],
      author: { '@type': 'Organization', name: author || config.name },
      datePublished: published ? new Date(published).toISOString() : undefined,
      recipeCategory: recipe.category || section,
      recipeCuisine: recipe.cuisine,
      keywords: (tags || []).join(', '),
      prepTime: recipe.prepTime,
      cookTime: recipe.cookTime,
      totalTime: recipe.totalTime,
      recipeYield: recipe.yield,
      suitableForDiet: recipe.diet,
      recipeIngredient: recipe.ingredients || [],
      recipeInstructions: steps.map((t) => String(t)),
    });
  }

  ld.push(...extraLd);

  const analytics = [];
  if (config.analytics.cloudflareToken) {
    analytics.push(
      `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(config.analytics.cloudflareToken)}"}'></script>`,
    );
  }
  if (config.analytics.ga4) {
    analytics.push(
      `<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(config.analytics.ga4)}"></script>`,
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${esc(config.analytics.ga4)}');</script>`,
    );
  }
  if (config.features.ads && config.adsense.client) {
    analytics.push(
      `<meta name="google-adsense-account" content="${esc(config.adsense.client)}">`,
      `<script async crossorigin="anonymous" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(config.adsense.client)}"></script>`,
    );
  }

  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large,max-snippet:-1'}">
<meta name="theme-color" content="${config.themeColor}">
<meta name="color-scheme" content="light dark">
${config.analytics.searchConsoleVerification ? `<meta name="google-site-verification" content="${esc(config.analytics.searchConsoleVerification)}">` : ''}
${config.analytics.pinterestVerification ? `<meta name="p:domain_verify" content="${esc(config.analytics.pinterestVerification)}">` : ''}
<meta name="cuelinks-verification" content="VERIFY-CL-FFTJKKXF">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/images/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="${esc(config.name)}" href="/rss.xml">
<link rel="preload" href="/assets/main.css" as="style">
<link rel="stylesheet" href="/assets/main.css">
${themeVars(config)}
<meta property="og:type" content="${type === 'article' ? 'article' : 'website'}">
<meta property="og:site_name" content="${esc(config.name)}">
<meta property="og:locale" content="${esc(config.locale)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:secure_url" content="${esc(img)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
${type === 'article' ? `<meta property="article:published_time" content="${published ? new Date(published).toISOString() : ''}">
<meta property="article:modified_time" content="${modified ? new Date(modified).toISOString() : ''}">
${section ? `<meta property="article:section" content="${esc(section)}">` : ''}
${(tags || []).slice(0, 6).map((t) => `<meta property="article:tag" content="${esc(t)}">`).join('\n')}` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="twitter:image:alt" content="${esc(title)}">
${author ? `<meta name="author" content="${esc(author)}">` : ''}
<meta name="format-detection" content="telephone=no">
<meta name="apple-mobile-web-app-title" content="${esc(config.name)}">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://www.googletagmanager.com" crossorigin>
<link rel="dns-prefetch" href="https://pagead2.googlesyndication.com">
${analytics.join('\n')}
${ld.map(jsonLd).join('\n')}`;
}


/** CSS custom-property overrides from site/theme.json, or nothing when unset. */
function themeVars(config) {
  const t = config.theme || {};
  const decl = [];
  if (t.accent) decl.push(`--accent:${t.accent}`, `--accent-ink:${t.accent}`);
  if (t.paper) decl.push(`--paper:${t.paper}`);
  if (t.ink) decl.push(`--ink:${t.ink}`);
  if (t.radius) decl.push(`--radius:${t.radius}`);
  if (t.fontBody) decl.push(`--font-body:${t.fontBody}`);
  if (t.fontHeading) decl.push(`--font-heading:${t.fontHeading}`);
  return decl.length ? `<style>:root{${decl.join(';')}}</style>` : '';
}

function footerStore(affiliates) {
  const links = affiliates?.store_links;
  if (!links) return '';
  const rows = Object.values(links)
    .filter((l) => l?.url)
    .map(
      (l) =>
        ` <a href="${esc(l.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(l.label)}</a>.`,
    );
  return rows.length ? ` We also earn from qualifying purchases at partner stores.${rows.join('')}` : '';
}

/**
 * One reserved ad box. The height is fixed in CSS so a late-loading ad cannot
 * push the article down; an empty slot is reserved space, not a gap.
 *
 * Adsterra and Monetag each mount once per page: their scripts claim globals, and a second copy
 * on the same page either does nothing or throws. AdSense fills whatever is left once a slot id
 * exists. Nothing renders until a real id does, so an unconfigured site ships no dead boxes.
 */
export function adUnit(config, slotKey, label, minHeight) {
  const parts = [];

  if (config?.adsterra?.bannerKey && config.adsterra.slots?.includes(slotKey)) {
    const { bannerKey, width, height } = config.adsterra;
    parts.push(`<script type="text/javascript">atOptions = {'key':'${esc(bannerKey)}','format':'iframe','height':${Number(height)},'width':${Number(width)},'params':{}};</script>
<script type="text/javascript" src="https://www.highperformanceformat.com/${esc(bannerKey)}/invoke.js"></script>`);
  }

  if (config?.monetag?.zone && config.monetag.slots?.includes(slotKey)) {
    const zone = config.monetag.zone;
    parts.push(`<script src="https://libtl.com/sdk.js" data-zone="${esc(zone)}" data-sdk="show_${esc(zone)}"></script>`);
  }

  const slot = config?.adsense?.slots?.[slotKey];
  if (config?.adsense?.client && slot) {
    parts.push(`<ins class="adsbygoogle" style="display:block" data-ad-client="${esc(config.adsense.client)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins>
    <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`);
  }

  if (!parts.length) {
    if (!config?.adsPreview) return '';
    parts.push(`<p class="ad__placeholder">Ad slot: ${esc(label)}</p>`);
  }

  // Only a banner unit fills the box. Monetag's in-page push renders its own floating element
  // elsewhere on the page, so reserving height here would leave a blank gap and a stranded label.
  const fillsBox = Boolean(
    (config?.adsterra?.bannerKey && config.adsterra.slots?.includes(slotKey)) ||
      (config?.adsense?.client && config.adsense.slots?.[slotKey]) ||
      config?.adsPreview,
  );
  const box = fillsBox
    ? ` style="min-height:${Number(minHeight)}px"\n    >\n    <p class="ad__label">Advertisement</p>`
    : '>';

  return `<aside class="ad ad--${esc(slotKey)}" aria-label="Advertisement"${box}
    ${parts.join('\n    ')}
  </aside>`;
}

export function layout({
  config,
  head,
  bodyClass = '',
  content,
  currentPath = '',
  showNewsletter = true,
  affiliates = null,
  lang = '',
}) {
  const year = new Date().getFullYear();
  const siteLd = jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${config.url}/#organization`,
        name: config.name,
        url: config.url,
        logo: { '@type': 'ImageObject', url: `${config.url}/images/logo.png`, width: 512, height: 512 },
        description: config.description,
        sameAs: Object.values(config.social || {}).filter(Boolean),
      },
      {
        '@type': 'WebSite',
        '@id': `${config.url}/#website`,
        url: config.url,
        name: config.name,
        description: config.description,
        publisher: { '@id': `${config.url}/#organization` },
        inLanguage: 'en',
      },
    ],
  });
  const nav = config.nav
    .map((n) => {
      const active = currentPath.startsWith(n.href) ? ' aria-current="page"' : '';
      return `<li><a href="${esc(n.href)}"${active}>${esc(n.label)}</a></li>`;
    })
    .join('');

  const newsletter =
    showNewsletter && config.features.newsletter
      ? `<section class="newsletter" aria-labelledby="nl-title">
  <div class="wrap newsletter__inner">
    <div>
      <h2 id="nl-title">One useful email, twice a month</h2>
      <p>Sharpening angles, seasoning fixes, and the gear worth the money. No filler.</p>
    </div>
    <form class="newsletter__form" action="${esc(config.newsletter.endpoint)}" method="post">
      <label class="sr-only" for="nl-email">Email address</label>
      <input id="nl-email" type="email" name="email" placeholder="you@example.com" required autocomplete="email">
      <button type="submit">Subscribe</button>
    </form>
  </div>
</section>`
      : '';

  return `<!doctype html>
<html lang="${lang || config.lang}">
<head>
<meta name="build-id" content="${config.buildId || ''}">
${head}\n${siteLd}
</head>
<body class="${esc(bodyClass)}">
<a class="skip" href="#main">Skip to content</a>
<header class="masthead">
  <div class="wrap masthead__inner">
    <a class="brand" href="/" aria-label="${esc(config.name)} home">
      <svg class="brand__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><rect width="40" height="40" rx="10" fill="currentColor"/><path d="M11 29 L24 16" stroke="var(--paper)" stroke-width="3.6" stroke-linecap="round"/><circle cx="28" cy="12" r="3.1" fill="var(--accent)"/></svg>
      <span class="brand__name">Hone <span class="amp">&amp;</span> Season</span>
    </a>
    <nav class="nav" aria-label="Primary">
      <ul>${nav}</ul>
    </nav>
    <div class="tools">
      ${config.features.search ? '<button class="icon-btn" data-open-search type="button" aria-label="Search articles"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16.5 16.5 4 4" stroke="currentColor" stroke-width="2"/></svg></button>' : ''}
      ${config.features.darkMode ? '<button class="icon-btn" data-theme-toggle type="button" aria-label="Toggle dark mode"><svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" stroke="currentColor" stroke-width="1.8"/></svg><svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="currentColor"/></svg></button>' : ''}
    </div>
  </div>
</header>
<main id="main">
${content}
</main>
${newsletter}
<footer class="footer">
  <div class="wrap footer__grid">
    <div class="footer__brand">
      <p class="footer__name">Hone &amp; Season</p>
      <p class="footer__tag">${esc(config.tagline)}</p>
      <p class="footer__note">Independent, source-backed kitchen craft. We cite our sources and we do not invent testing.</p>
    </div>
    <div>
      <h2 class="footer__h">Topics</h2>
      <ul class="footer__list">
        ${config.categories.map((c) => `<li><a href="/category/${c.slug}/">${esc(c.name)}</a></li>`).join('')}
      </ul>
    </div>
    <div>
      <h2 class="footer__h">About</h2>
      <ul class="footer__list">
        <li><a href="/about/">About us</a></li>
        <li><a href="/editorial-policy/">Editorial policy</a></li>
        <li><a href="/authors/editorial-team/">Who writes this</a></li>
        <li><a href="/contact/">Contact</a></li>
        <li><a href="/rss.xml">RSS feed</a></li>
      </ul>
    </div>
    <div>
      <h2 class="footer__h">Legal</h2>
      <ul class="footer__list">
        <li><a href="/affiliate-disclosure/">Affiliate disclosure</a></li>
        <li><a href="/privacy/">Privacy policy</a></li>
        <li><a href="/terms/">Terms of use</a></li>
      </ul>
      ${socialLinks(config) ? `<div class="footer__social">${socialLinks(config)}</div>` : ''}
    </div>
  </div>
  <div class="wrap footer__legal">
    <p>&copy; ${year} ${esc(config.publisher.legalName)}. All rights reserved.</p>
    <p>As an Amazon Associate we earn from qualifying purchases.${footerStore(affiliates)}</p>
  </div>
</footer>
${config.features.search ? searchOverlay() : ''}
<script>window.HS_CONFIG=${JSON.stringify({
    supabaseUrl: config.comments.supabaseUrl,
    supabaseAnonKey: config.comments.supabaseAnonKey,
    table: config.comments.table,
  }).replace(/</g, '\\u003c')};</script>
<script src="/assets/app.js" defer></script>
</body>
</html>`;
}

function searchOverlay() {
  return `<dialog class="search" id="search-dialog" aria-labelledby="search-title">
  <form class="search__form" role="search" onsubmit="return false">
    <label id="search-title" class="sr-only" for="search-input">Search articles</label>
    <input id="search-input" type="search" placeholder="Search: seasoning, angle, rust…" autocomplete="off">
    <button type="button" class="search__close" data-close-search aria-label="Close search">&times;</button>
  </form>
  <div class="search__results" id="search-results" role="listbox" aria-live="polite"></div>
  <p class="search__hint">Tip: try a problem, not a keyword — “pan rusted overnight”.</p>
</dialog>`;
}

export function breadcrumbs(items) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items
    .map((b, i) =>
      i === items.length - 1
        ? `<li aria-current="page">${esc(b.label)}</li>`
        : `<li><a href="${esc(b.href)}">${esc(b.label)}</a></li>`,
    )
    .join('')}</ol></nav>`;
}

export function postCard(post, { featured = false } = {}) {
  const media = post.image
    ? `<img src="${esc(post.image)}" ${post.imageSmall ? `srcset="${esc(post.imageSmall)} 640w, ${esc(post.image)} 1200w" sizes="(max-width: 720px) 100vw, 400px"` : ''} width="1200" height="630" alt="" loading="lazy" decoding="async">`
    : '';
  return `<article class="card${featured ? ' card--featured' : ''} card--${esc(post.categorySlug)}">
  <a class="card__media" href="/${esc(post.slug)}/" tabindex="-1" aria-hidden="true">${media}</a>
  <div class="card__body">
    <p class="eyebrow"><a class="chip" href="/category/${esc(post.categorySlug)}/">${esc(post.categoryName)}</a></p>
    <h3 class="card__title"><a href="/${esc(post.slug)}/">${esc(post.title)}</a></h3>
    <p class="card__desc">${esc(post.description)}</p>
    <p class="card__meta"><time datetime="${isoDate(post.published)}">${formatDate(post.published)}</time><span aria-hidden="true">·</span>${post.readingTime} min read</p>
  </div>
</article>`;
}

const UI = {
  en: { toc: 'In this article', faq: 'Frequently asked' },
  hi: { toc: 'इस लेख में', faq: 'अक्सर पूछे जाने वाले सवाल' },
};

export function tocBlock(toc, lang = 'en') {
  if (toc.length < 3) return '';
  const t = UI[lang] || UI.en;
  return `<nav class="toc" aria-labelledby="toc-title">
  <h2 id="toc-title" class="toc__title">${t.toc}</h2>
  <ol>${toc
    .filter((t) => t.level === 2)
    .map((t) => `<li><a href="#${esc(t.id)}">${esc(t.text)}</a></li>`)
    .join('')}</ol>
</nav>`;
}



export function gearLink(query, label, gear, subtag = '') {
  const prog = gear?.programs?.[gear?.active_program] || {};
  const dest = `https://www.amazon.in/s?k=${encodeURIComponent(query)}`;
  const override = gear?.overrides?.[query] || gear?.overrides?.[label];
  let href = override || dest;
  if (override) {
    href = override;
  } else if (prog.base === 'https://linksredirect.com' && prog.cid) {
    href = `${prog.base}/?cid=${encodeURIComponent(prog.cid)}&source=${encodeURIComponent(prog.source || 'linkkit')}&url=${encodeURIComponent(dest)}`;
  } else if (prog.tag) {
    // ascsubtag shows which article drove the click in the Associates report.
    href = `${dest}&tag=${encodeURIComponent(prog.tag)}${subtag ? `&ascsubtag=${encodeURIComponent(subtag)}` : ''}`;
  }
  return `<a class="inline-gear" href="${esc(href)}" rel="sponsored nofollow noopener" target="_blank">${esc(label)}</a>`;
}

export function gearBlock(post, gear) {
  if (!gear || !gear.enabled || post.gear === false) return '';
  const items = post.products?.length
    ? post.products
    : gear.categories?.[post.category] || gear.categories?.['buying-guides'] || [];
  if (!items.length) return '';

  const prog = gear.programs?.[gear.active_program] || {};
  const merchant = (item) => {
    const base = 'https://www.amazon.in/s';
    return `${base}?k=${encodeURIComponent(item.query || item.name)}`;
  };
  const link = (item) => {
    const dest = merchant(item);
    const override = gear?.overrides?.[item.query] || gear?.overrides?.[item.name];
    if (override) return override;
    if (prog.base === 'https://linksredirect.com' && prog.cid) {
      return `${prog.base}/?cid=${encodeURIComponent(prog.cid)}&source=${encodeURIComponent(prog.source || 'linkkit')}&url=${encodeURIComponent(dest)}`;
    }
    if (!prog.tag) return dest;
    return `${dest}&tag=${encodeURIComponent(prog.tag)}&ascsubtag=${encodeURIComponent(post.slug)}`;
  };

  const fk = gear.programs?.earnkaro_flipkart;
  const fkQuery = items[0]?.query || items[0]?.name || post.primary_keyword || '';
  const altLinks = [];
  if (fk?.affid && fkQuery) {
    const href = `${fk.base}?q=${encodeURIComponent(fkQuery)}&affid=${encodeURIComponent(fk.affid)}&affExtParam2=${encodeURIComponent(fk.earnkaro_id || '')}`;
    altLinks.push(`<a href="${esc(href)}" rel="sponsored nofollow noopener" target="_blank">Search ${esc(fkQuery)} on Flipkart</a>`);
  }
  for (const store of Object.values(gear.store_links || {})) {
    if (store?.url) {
      altLinks.push(`<a href="${esc(store.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(store.label)}</a>`);
    }
  }
  const alternativeRow = altLinks.length
    ? `<p class="gear__alt">Also sold at: ${altLinks.join(' <span aria-hidden="true">·</span> ')}.</p>`
    : '';

  return `<section class="gear" aria-labelledby="gear-title">
  <h2 id="gear-title" class="gear__title">Gear for this job</h2>
  <p class="gear__note">${esc(gear.disclosure)} Ratings are as Amazon showed them when this page was last updated. <a href="/affiliate-disclosure/">Full disclosure</a>.</p>
  <ul class="gear__list">
    ${items
      .map((i) => {
        const r = (gear.ratings || {})[i.query];
        const meta = r
          ? `<span class="gear__meta">${r.rating.toFixed(1)} out of 5, ${r.ratings.toLocaleString('en-IN')} ratings</span>`
          : '';
        return `<li class="gear__item">
      <a class="gear__link" href="${esc(link(i))}" rel="sponsored nofollow noopener" target="_blank">${esc(i.name)}</a>
      ${meta}
      <span class="gear__why">${esc(i.why)}</span>
    </li>`;
      })
      .join('\n    ')}
  </ul>
  ${alternativeRow}
</section>`;
}

/**
 * Every article carries one small pointer to the tools this project ships, so a reader who
 * arrived for a pan guide can find the rest of the work. Kept out of the prose on purpose:
 * a link that pretends to be editorial is the kind of thing that destroys trust.
 */
export function toolkitBlock() {
  // One product only: the free extension that shares 10% of sponsor revenue. The paid pack is a
  // different business and is never mixed into an article, where a reader would feel sold to.
  return `<aside class="toolkit" aria-labelledby="toolkit-title">
  <p class="toolkit__eyebrow">Free browser extension</p>
  <h2 id="toolkit-title">Get 10% of what the sponsor pays, just for browsing</h2>
  <p class="toolkit__body">One small card sits in your browser side panel while you work. When a
  sponsor pays for that card, 10% of the money goes to you: ad-free days, Pro licences, or cash at
  10 USD. No sign-up, no email, nothing to install twice.</p>
  <p class="toolkit__cta"><a class="toolkit__btn" href="/aithinking/">See how the 10% works</a>
  <a class="toolkit__btn toolkit__btn--ghost" href="https://microsoftedge.microsoft.com/addons/detail/pdbcmnpnbiapgeilhafbpcahgnfcdmeg" target="_blank" rel="noopener">Add to Edge</a></p>
  <p class="toolkit__fine">Adsterra and Monetag revenue is never shared &mdash; their contracts forbid
  paying viewers. The 10% comes from sponsor cards only, and the maths is public.</p>
</aside>`;
}

export function articleTemplate({ config, post, html, toc, related, prev, next, crumbs, author, gear, ads = {} }) {
  // The disclosure has to follow the links, not a frontmatter flag. A gear block
  // renders on every article regardless of that flag, so deriving it from the
  // flag alone left 45 articles showing affiliate links with no disclosure.
  const gearHtml = gearBlock(post, gear);
  const hasAffiliate =
    Boolean(post.affiliate) ||
    Boolean(gearHtml.trim()) ||
    html.includes('rel="sponsored');
  const shareUrl = encodeURIComponent(`${config.url}
/${post.slug}/`);
  const shareTitle = encodeURIComponent(post.title);
  const faqHtml = post.faq?.length
    ? `<section class="faq" aria-labelledby="faq-title">
  <h2 id="faq-title">${(UI[post.lang] || UI.en).faq}</h2>
  ${post.faq
    .map(
      (f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`,
    )
    .join('\n')}
</section>`
    : '';
  const sourcesHtml = post.sources?.length
    ? `<section class="sources" aria-labelledby="sources-title">
  <h2 id="sources-title">Sources and further reading</h2>
  <ol>${post.sources
    .map(
      (s) =>
        `<li><a href="${esc(s.url)}" rel="noopener nofollow" target="_blank">${esc(s.title)}</a>${s.note ? ` — ${esc(s.note)}` : ''}</li>`,
    )
    .join('')}</ol>
</section>`
    : '';

  return `<div class="wrap">
${crumbs}
<article class="post post--${esc(post.categorySlug)}">
  <header class="post__header">
    <p class="eyebrow"><a class="chip" href="/category/${esc(post.categorySlug)}/">${esc(post.categoryName)}</a></p>
    <h1 class="post__title">${esc(post.title)}</h1>
    <p class="post__standfirst">${esc(post.description)}</p>
    <div class="post__meta">
      <span>By <a href="/authors/${esc(author.slug)}/">${esc(author.name)}</a></span>
      <span aria-hidden="true">·</span>
      <span>Published <time datetime="${isoDate(post.published)}">${formatDate(post.published)}</time></span>
      ${post.updated && isoDate(post.updated) !== isoDate(post.published) ? `<span aria-hidden="true">·</span><span>Updated <time datetime="${isoDate(post.updated)}">${formatDate(post.updated)}</time></span>` : ''}
      <span aria-hidden="true">·</span>
      <span>${post.readingTime} min read</span>
    </div>
  </header>
  ${post.image ? `<figure class="post__figure"><img src="${esc(post.image)}" alt="${esc(post.imageAlt || post.title)}" width="1200" height="630" fetchpriority="high" decoding="async"></figure>` : ''}
  ${hasAffiliate ? `<p class="disclosure">${esc(config.affiliate.disclosure)}</p>` : ''}
  ${tocBlock(toc, post.lang)}
  ${ads.top || ''}
  <div class="prose">
${html}
  </div>
  ${ads.end || ''}
  ${faqHtml}
  ${sourcesHtml}
  <div class="post__share">
    <p>Found this useful? Send it to someone whose pan needs it.</p>
    <div class="share">
      <a href="https://twitter.com/intent/tweet?text=${shareTitle}&url=${shareUrl}" rel="noopener nofollow" target="_blank">Share on X</a>
      <a href="https://www.facebook.com/sharer/sharer.php?u=${shareUrl}" rel="noopener nofollow" target="_blank">Share on Facebook</a>
      <a href="https://www.reddit.com/submit?url=${shareUrl}&title=${shareTitle}" rel="noopener nofollow" target="_blank">Submit to Reddit</a>
      <button type="button" data-copy-link>Copy link</button>
    </div>
  </div>
  <footer class="post__footer">
    <div class="author-box">
      <div class="author-box__avatar" aria-hidden="true">H&amp;S</div>
      <div>
        <p class="author-box__name"><a href="/authors/${esc(author.slug)}/">${esc(author.name)}</a></p>
        <p class="author-box__bio">${esc(author.bio)}</p>
        <p class="author-box__link"><a href="/editorial-policy/">How we research and review articles</a></p>
      </div>
    </div>
  </footer>
  ${commentsBlock(config, post)}
  ${toolkitBlock()}
  ${gearHtml}
  <nav class="post__pager" aria-label="More articles">
    ${prev ? `<a class="pager__item" href="/${esc(prev.slug)}/"><span>Previous</span>${esc(prev.title)}</a>` : '<span></span>'}
    ${next ? `<a class="pager__item pager__item--next" href="/${esc(next.slug)}/"><span>Next</span>${esc(next.title)}</a>` : '<span></span>'}
  </nav>
</article>
${related.length ? `<section class="related" aria-labelledby="related-title">
  <h2 id="related-title" class="section__title">Keep reading</h2>
  <div class="grid grid--3">${related.map((p) => postCard(p)).join('')}</div>
</section>` : ''}
</div>`;
}

function commentsBlock(config, post) {
  if (!config.features.comments) {
    return `<section class="comments" aria-labelledby="comments-title">
  <h2 id="comments-title">Comments</h2>
  <p class="muted">Comments are closed for now. Email corrections to <a href="mailto:${esc(config.publisher.email)}">${esc(config.publisher.email)}</a> — we fix errors fast.</p>
</section>`;
  }
  return `<section class="comments" id="comments" data-post="${esc(post.slug)}" aria-labelledby="comments-title">
  <h2 id="comments-title">Comments</h2>
  <div id="comment-list" class="comments__list"><p class="muted">Loading comments…</p></div>
  <form id="comment-form" class="comments__form">
    <label>Name <input name="author_name" required maxlength="60" autocomplete="name"></label>
    <label>Comment <textarea name="body" required maxlength="2000" rows="4"></textarea></label>
    <label class="hp" aria-hidden="true">Leave blank <input name="website" tabindex="-1" autocomplete="off"></label>
    <button type="submit">Post comment</button>
    <p class="comments__note">Comments are moderated. Be useful; be kind.</p>
  </form>
</section>`;
}

export function listingTemplate({ config, title, description, path, posts, crumbs, intro = '', extraLd = [], ads = null }) {
  return `<div class="wrap">
${crumbs}
<header class="section__header">
  <h1 class="section__title">${esc(title)}</h1>
  ${intro ? `<p class="section__intro">${esc(intro)}</p>` : ''}
</header>
${posts.length ? `<div class="grid grid--3">${posts.map((p) => postCard(p)).join('')}</div>` : '<p class="muted">Nothing here yet.</p>'}
${ads?.listing || ''}
</div>`;
}
