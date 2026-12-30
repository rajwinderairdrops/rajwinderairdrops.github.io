/**
 * Sizes, presets and naming rules. Pure maths so the numbers can be tested.
 */

export const PRESETS = [
  { id: "ig-post", label: "Instagram post", width: 1080, height: 1080 },
  { id: "ig-portrait", label: "Instagram portrait", width: 1080, height: 1350 },
  { id: "ig-story", label: "Story / Reel cover", width: 1080, height: 1920 },
  { id: "yt-thumb", label: "YouTube thumbnail", width: 1280, height: 720 },
  { id: "yt-shorts", label: "Shorts cover", width: 1080, height: 1920 },
  { id: "wa-dp", label: "WhatsApp DP", width: 500, height: 500 },
  { id: "fb-cover", label: "Facebook cover", width: 851, height: 315 },
  { id: "li-banner", label: "LinkedIn banner", width: 1584, height: 396 },
  { id: "a4-300", label: "A4 at 300 dpi", width: 2480, height: 3508 },
  { id: "passport", label: "Passport photo 35x45 mm", width: 413, height: 531 },
];

export const PAGE_SIZES = {
  a4: { width: 595.28, height: 841.89, label: "A4" },
  letter: { width: 612, height: 792, label: "Letter" },
  legal: { width: 612, height: 1008, label: "Legal" },
};

export const VIDEO_PRESETS = [
  { id: "reel", label: "Reel 1080x1920", width: 1080, height: 1920, fps: 30, quality: 0.55 },
  { id: "shorts", label: "Shorts 1080x1920", width: 1080, height: 1920, fps: 30, quality: 0.5 },
  { id: "square", label: "Square 1080x1080", width: 1080, height: 1080, fps: 30, quality: 0.55 },
  { id: "landscape", label: "Landscape 1280x720", width: 1280, height: 720, fps: 30, quality: 0.6 },
  { id: "small", label: "WhatsApp friendly 720p", width: 1280, height: 720, fps: 24, quality: 0.45 },
];

/** Contain (letterbox) or cover (crop) a source rectangle inside a box. */
export function fitSize(srcWidth, srcHeight, boxWidth, boxHeight, mode = "cover") {
  if (!srcWidth || !srcHeight || !boxWidth || !boxHeight) return { width: 0, height: 0, x: 0, y: 0 };
  const scale =
    mode === "cover"
      ? Math.max(boxWidth / srcWidth, boxHeight / srcHeight)
      : Math.min(boxWidth / srcWidth, boxHeight / srcHeight);
  const width = Math.round(srcWidth * scale);
  const height = Math.round(srcHeight * scale);
  return { width, height, x: Math.round((boxWidth - width) / 2), y: Math.round((boxHeight - height) / 2) };
}

/** Longest edge cap: 3000x2000 with max 1600 becomes 1600x1067. */
export function capLongEdge(width, height, maxEdge) {
  if (!maxEdge || Math.max(width, height) <= maxEdge) return { width, height };
  const scale = maxEdge / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function outputName(originalName, { suffix = "", ext = "png" } = {}) {
  const base = String(originalName || "image")
    .replace(/\.[^.]+$/, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base}${suffix}.${ext}`;
}

export function bytesToMb(bytes, digits = 1) {
  return `${(bytes / (1024 * 1024)).toFixed(digits)} MB`;
}

/** Bits per second for a target file size, minus a small safety margin. */
export function bitrateForTarget(bytes, seconds, safety = 0.92) {
  if (!seconds || seconds <= 0) return 0;
  return Math.max(80000, Math.round((bytes * 8 * safety) / seconds));
}

/** Size estimate for the encoder settings, used by the UI before it encodes. */
export function estimateVideoBytes({ width, height, fps = 30, quality = 0.5, seconds }) {
  if (!width || !height || !seconds) return 0;
  const bitsPerPixel = 0.045 + quality * 0.075;
  const bits = width * height * fps * seconds * bitsPerPixel * 0.16;
  return Math.round(bits / 8);
}

export function mb(megabytes) {
  return Math.round(megabytes * 1024 * 1024);
}

export function pickMimeType(candidates, isSupported) {
  for (const type of candidates) {
    if (isSupported(type)) return type;
  }
  return "";
}
