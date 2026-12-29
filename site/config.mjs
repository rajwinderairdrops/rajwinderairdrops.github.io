/**
 * Site configuration. Every value here is read at build time.
 * Secrets never belong in this file - use environment variables.
 */
import fs from 'node:fs';
import path from 'node:path';

/**
 * Ad unit ids. They are public by design: every visitor can read them in the page source, so
 * they live in a committed file instead of CI secrets. Env vars win when present.
 */
function loadAds() {
  try {
    return JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/ads.json'), 'utf8'));
  } catch {
    return {};
  }
}

const ads = loadAds();

/** Optional operator overrides written by the admin settings page. */
function loadTheme() {
  try {
    return JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'theme.json'), 'utf8'));
  } catch {
    return {};
  }
}

const theme = loadTheme();

export const config = {
  name: 'Hone & Season',
  tagline: 'Sharper knives. Better pans. Cooking that lasts.',
  description:
    'Practical, source-backed guides to buying, seasoning, sharpening and maintaining kitchen knives and cookware — cast iron, carbon steel, and stainless steel.',
  // Set SITE_URL when you attach a custom domain.
  url: (process.env.SITE_URL || 'https://rajwinderairdrops.github.io').replace(/\/$/, ''),
  locale: 'en_US',
  lang: 'en',
  timezone: 'UTC',
  themeColor: '#b4431f',
  foundedYear: 2026,
  publisher: {
    name: 'Hone & Season',
    legalName: 'Hone & Season',
    email: 'tlatest58@gmail.com',
  },
  authors: [
    {
      slug: 'yojana-desk',
      name: 'सरकारी योजना डेस्क',
      role: 'Editorial desk',
      bio: 'यह डेस्क सरकारी योजनाओं की जानकारी सिर्फ आधिकारिक पोर्टल और विभागीय सूचनाओं से लेकर लिखती है। हर लेख में आधिकारिक स्रोत का लिंक दिया जाता है, और तारीख या राशि का दावा तब तक नहीं किया जाता जब तक सरकारी अधिसूचना में न हो।',
      expertise: ['सरकारी योजनाएं', 'दस्तावेज और आवेदन प्रक्रिया', 'किसान और स्वास्थ्य योजनाएं'],
      sameAs: [],
    },
    {
      slug: 'tech-desk',
      name: 'टेक डेस्क',
      role: 'Editorial desk',
      bio: 'यह डेस्क फोन, ऐप और इंटरनेट से जुड़ी जानकारी सिर्फ आधिकारिक पेज, कंपनी के दस्तावेज और सरकारी पोर्टल से लेकर लिखती है। जो बात जाँच में नहीं आती, वह लेख में नहीं आती।',
      expertise: ['स्मार्टफोन और ऐप', 'इंटरनेट और सुरक्षा', 'सरकारी डिजिटल सेवाएं'],
      sameAs: [],
    },
    {
      slug: 'finance-desk',
      name: 'पैसा डेस्क',
      role: 'Editorial desk',
      bio: 'यह डेस्क बैंक, बचत, कर्ज और टैक्स की बात आरबीआई, बैंकों के आधिकारिक पेज और सरकारी अधिसूचनाओं से लेकर लिखती है। ब्याज दर या शुल्क का दावा तब तक नहीं किया जाता जब तक आधिकारिक पेज पर न दिखे।',
      expertise: ['बैंक खाता और बचत', 'कर्ज और क्रेडिट स्कोर', 'टैक्स और बीमा'],
      sameAs: [],
    },
    {
      slug: 'editorial-team',
      name: 'The Hone & Season Test Kitchen',
      role: 'Editorial team',
      bio: 'Hone & Season is written by a small editorial team that researches cookware and cutlery from primary sources: manufacturer care instructions, metallurgy references, standards bodies, and named third-party testing. We do not claim hands-on testing we have not done.',
      expertise: ['Cookware materials', 'Edge geometry', 'Seasoning and polymerisation', 'Kitchen tool maintenance'],
      sameAs: [],
    },
  ],
  nav: [
    { label: 'Knives & Sharpening', href: '/category/knives/' },
    { label: 'Carbon Steel', href: '/category/carbon-steel/' },
    { label: 'Cast Iron', href: '/category/cast-iron/' },
    { label: 'Buying Guides', href: '/category/buying-guides/' },
    { label: 'Care & Repair', href: '/category/care-repair/' },
    { label: 'सरकारी योजना', href: '/category/yojana/' },
    { label: 'सोना-चांदी', href: '/sone-chandi/' },
    { label: 'टेक', href: '/category/tech/' },
    { label: 'पैसा', href: '/category/finance/' },
    { label: 'टेम्पलेट', href: '/templates/' },
  ],
  categories: [
    { slug: 'knives', name: 'Knives & Sharpening', description: 'Edge geometry, stones, rods, and keeping a knife that actually cuts.' },
    { slug: 'carbon-steel', name: 'Carbon Steel', description: 'Seasoning, cooking, and repairing carbon steel pans and woks.' },
    { slug: 'cast-iron', name: 'Cast Iron', description: 'Cast iron care, cooking, and knowing when a pan is beyond saving.' },
    { slug: 'stainless-steel', name: 'Stainless & Clad', description: 'Clad pans, sticking problems, and stainless care without myths.' },
    { slug: 'buying-guides', name: 'Buying Guides', description: 'Spec-based comparisons. No invented testing, no paid rankings.' },
    { slug: 'care-repair', name: 'Care & Repair', description: 'Rust, warping, loose handles, and bringing tools back to life.' },
    { slug: 'techniques', name: 'Techniques', description: 'Heat control, deglazing, and the moves that make a tool work.' },
    { slug: 'yojana', name: 'सरकारी योजना', description: 'सरकारी योजनाओं और स्कॉलरशिप की जानकारी, आधिकारिक पोर्टल के साथ।' },
    { slug: 'sone-chandi', name: 'सोना-चांदी', description: 'सोने-चांदी के भाव, हॉलमार्किंग, मेकिंग चार्ज और खरीदने से पहले की जाँच।' },
    { slug: 'tech', name: 'टेक', description: 'फोन, ऐप और इंटरनेट की जानकारी, आधिकारिक पेज और साफ कदमों के साथ।' },
    { slug: 'finance', name: 'पैसा', description: 'बैंक, बचत, कर्ज और टैक्स की साफ जानकारी, आधिकारिक नियमों के साथ।' },
  ],
  social: {
    // Leave empty to hide the link.
    x: '',
    instagram: '',
    pinterest: '',
    youtube: '',
  },
  features: {
    search: true,
    darkMode: true,
    comments: Boolean(process.env.SUPABASE_URL),
    newsletter: Boolean(process.env.NEWSLETTER_ENDPOINT),
    ads: Boolean(
      process.env.ADSENSE_CLIENT ||
        ads.adsterra?.bannerKey ||
        ads.monetag?.zone,
    ),
  },
  analytics: {
    // Cloudflare Web Analytics: free, cookieless. Paste the token from the dashboard.
    cloudflareToken: process.env.CF_WEB_ANALYTICS_TOKEN || '',
    ga4: process.env.GA4_ID || '',
    // Public by design: the value is visible in every page's source.
    searchConsoleVerification:
      process.env.GSC_VERIFICATION || 'Q5GH8q9tsP9yQVISvZ-5b46ODKvR2PVyrzs4H-ii78E',
    pinterestVerification:
      process.env.PINTEREST_VERIFICATION || '55ae91781042949c63adca78aed9ce6d',
  },
  adsense: {
    client: process.env.ADSENSE_CLIENT || ads.adsense?.client || '',
    // Ad unit ids from the AdSense dashboard. Empty means that slot is skipped.
    slots: {
      articleTop: process.env.ADSENSE_SLOT_TOP || ads.adsense?.slots?.articleTop || '',
      articleMid: process.env.ADSENSE_SLOT_MID || ads.adsense?.slots?.articleMid || '',
      articleEnd: process.env.ADSENSE_SLOT_END || ads.adsense?.slots?.articleEnd || '',
      listing: process.env.ADSENSE_SLOT_LISTING || ads.adsense?.slots?.listing || '',
    },
  },
  /**
   * Two networks run before AdSense exists: Adsterra banners and a Monetag zone. Each renders
   * once per page, in one named slot, because both vendors ship a global-scoped script that
   * misbehaves when it appears twice on the same page.
   */
  adsterra: {
    bannerKey: process.env.ADSTERRA_BANNER_KEY || ads.adsterra?.bannerKey || '',
    // Adsterra iframe banners are fixed size; 300x250 fits every phone.
    width: Number(ads.adsterra?.width) || 300,
    height: Number(ads.adsterra?.height) || 250,
    // One mount per page: the first slot in this list that exists on the page wins.
    slots: ads.adsterra?.slots || [ads.adsterra?.slot || 'articleTop', 'listing'],
    // Adsterra pays the publisher id back in ads.txt; empty means no line is written.
    publisher: process.env.ADSTERRA_PUBLISHER || ads.adsterra?.publisher || '',
  },
  monetag: {
    zone: process.env.MONETAG_ZONE || ads.monetag?.zone || '',
    slots: ads.monetag?.slots || [ads.monetag?.slot || 'articleEnd'],
    publisher: process.env.MONETAG_PUBLISHER || ads.monetag?.publisher || '',
  },
  adsPreview: process.env.ADS_PREVIEW === '1' || ads.preview === true,
  newsletter: {
    endpoint: process.env.NEWSLETTER_ENDPOINT || '',
    providerLabel: process.env.NEWSLETTER_PROVIDER || 'our newsletter',
  },
  comments: {
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
    table: 'comments',
  },
  affiliate: {
    disclosure: 'Some links on this page are affiliate links. If you buy through them we may earn a commission at no extra cost to you. We only link to products we would recommend on the evidence cited in the article.',
  },
  postsPerPage: 9,
};

// Operator overrides from site/theme.json (written by the admin settings page).
if (theme.siteName) config.name = theme.siteName;
if (theme.tagline) config.tagline = theme.tagline;
if (theme.description) config.description = theme.description;
if (Array.isArray(theme.nav) && theme.nav.length) config.nav = theme.nav;
if (theme.accent) config.themeColor = theme.accent;
config.theme = {
  accent: theme.accent || '',
  paper: theme.paper || '',
  ink: theme.ink || '',
  fontBody: theme.fontBody || '',
  fontHeading: theme.fontHeading || '',
  radius: theme.radius || '',
};

export const categoryBySlug = new Map(config.categories.map((c) => [c.slug, c]));
export const authorBySlug = new Map(config.authors.map((a) => [a.slug, a]));
