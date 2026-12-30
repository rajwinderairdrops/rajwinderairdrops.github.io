/**
 * Which sections are free and which need Pro.
 *
 * `config.json` next to the page is the global truth: it ships with the site, so
 * flipping it locks or opens the studio for every visitor at once.
 * A browser-local override (only written from ?admin=1) wins over it, which lets
 * the owner preview a plan instantly without a deploy.
 */

export const FEATURES = {
  resize: { title: "Resize images", tier: "free" },
  "image-to-pdf": { title: "Image to PDF", tier: "free" },
  convert: { title: "Convert format", tier: "pro" },
  compress: { title: "Compress image", tier: "pro" },
  "pdf-to-image": { title: "PDF to image", tier: "pro" },
  scan: { title: "Scan document", tier: "pro" },
  enhance: { title: "Enhance photo", tier: "pro" },
  "video-convert": { title: "Video convert", tier: "pro" },
  "reel-compress": { title: "Reel and Shorts compressor", tier: "pro" },
  watermark: { title: "Watermark", tier: "pro" },
  "icon-pack": { title: "Icon pack", tier: "pro" },
};

export const FEATURE_IDS = Object.keys(FEATURES);

/** The two that carry the traffic stay free when Pro is switched on. */
export const FREE_FEATURES = FEATURE_IDS.filter((id) => FEATURES[id].tier === "free");

export const DEFAULT_PLAN = {
  proEnabled: false,
  free: [...FREE_FEATURES],
  productId: "9CwobcXMdblXuphqnht0Lw==",
  buyUrl: "",
  price: "₹149 / month",
};

/**
 * Merge plan sources left to right, ignoring anything malformed, so a typo in
 * config.json can never leave the studio in a half-locked state.
 */
export function resolvePlan(...sources) {
  const plan = { ...DEFAULT_PLAN, free: [...DEFAULT_PLAN.free] };
  for (const source of sources) {
    if (!source || typeof source !== "object") continue;
    if (typeof source.proEnabled === "boolean") plan.proEnabled = source.proEnabled;
    if (Array.isArray(source.free)) plan.free = source.free.filter((id) => FEATURE_IDS.includes(id));
    for (const key of ["productId", "buyUrl", "price"]) {
      if (typeof source[key] === "string") plan[key] = source[key];
    }
  }
  return plan;
}

/**
 * @param {{plan?:object, licence?:{entitlement?:string}|null}} state
 * @returns {{unlocked:boolean, reason:string, freeFeatures:string[], plan:object}}
 */
export function unlockState(state = {}) {
  const plan = resolvePlan(state.plan);
  if (!plan.proEnabled) return { unlocked: true, reason: "pro_disabled", freeFeatures: [...FEATURE_IDS], plan };
  if (state.licence && state.licence.entitlement === "pro") {
    return { unlocked: true, reason: "licence", freeFeatures: [...FEATURE_IDS], plan };
  }
  return { unlocked: false, reason: "free_plan", freeFeatures: plan.free, plan };
}

export function isOpen(featureId, state = {}) {
  const { unlocked, freeFeatures } = unlockState(state);
  return unlocked || freeFeatures.includes(featureId);
}

/** "a, b and c" — used for the banner and the Pro dialog. */
export function listTitles(ids) {
  const titles = ids.map((id) => FEATURES[id] && FEATURES[id].title).filter(Boolean);
  if (titles.length <= 1) return titles[0] || "";
  return `${titles.slice(0, -1).join(", ")} and ${titles.at(-1)}`;
}
