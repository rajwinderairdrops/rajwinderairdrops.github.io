/**
 * Which sections are free and which need Pro.
 *
 * While Pro is switched off the whole studio is free, so the tool can collect
 * traffic first. Turning Pro on locks everything except FREE_FEATURES and lets a
 * Gumroad licence unlock the rest.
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

export const FREE_FEATURES = Object.keys(FEATURES).filter((id) => FEATURES[id].tier === "free");

export const DEFAULT_PLAN = {
  proEnabled: false,
  productId: "9CwobcXMdblXuphqnht0Lw==",
  buyUrl: "",
  price: "₹149 / month",
};

/**
 * @param {{proEnabled:boolean, licence?:{entitlement?:string}|null}} state
 * @returns {{unlocked:boolean, reason:string, freeFeatures:string[]}}
 */
export function unlockState(state = {}) {
  const plan = { ...DEFAULT_PLAN, ...(state.plan || {}) };
  if (!plan.proEnabled) return { unlocked: true, reason: "pro_disabled", freeFeatures: Object.keys(FEATURES) };
  if (state.licence && state.licence.entitlement === "pro") {
    return { unlocked: true, reason: "licence", freeFeatures: Object.keys(FEATURES) };
  }
  return { unlocked: false, reason: "free_plan", freeFeatures: FREE_FEATURES };
}

export function isOpen(featureId, state = {}) {
  const { unlocked, freeFeatures } = unlockState(state);
  return unlocked || freeFeatures.includes(featureId);
}
