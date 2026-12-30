import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import {
  DEFAULT_PLAN,
  FEATURES,
  FEATURE_IDS,
  FREE_FEATURES,
  isOpen,
  listTitles,
  resolvePlan,
  unlockState,
} from "../../public/media-studio/lib/plan.js";
import {
  PAGE_SIZES,
  PRESETS,
  VIDEO_PRESETS,
  bitrateForTarget,
  bytesToMb,
  capLongEdge,
  estimateVideoBytes,
  fitSize,
  mb,
  outputName,
  pickMimeType,
} from "../../public/media-studio/lib/ops.js";
import { buildPdf, pageBox, placeImage } from "../../public/media-studio/lib/pdf.js";
import {
  adjust,
  autoLevels,
  denoise,
  scanLook,
  sharpen,
  toGrayscale,
  whiteBalance,
} from "../../public/media-studio/lib/pixels.js";

let checks = 0;
function check(name, fn) {
  fn();
  checks += 1;
  console.log(`ok ${name}`);
}

const img = (width, height, fill) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    const rgb = typeof fill === "function" ? fill((i / 4) % width, Math.floor(i / 4 / width)) : fill;
    data[i] = rgb[0];
    data[i + 1] = rgb[1];
    data[i + 2] = rgb[2];
    data[i + 3] = 255;
  }
  return { width, height, data };
};

check("pro is off by default, so every section is open", () => {
  assert.equal(DEFAULT_PLAN.proEnabled, false);
  assert.equal(unlockState({}).unlocked, true);
  assert.equal(unlockState({}).reason, "pro_disabled");
  for (const id of Object.keys(FEATURES)) assert.equal(isOpen(id, {}), true, id);
});

check("switching pro on keeps only the two free sections open", () => {
  const state = { plan: { proEnabled: true } };
  assert.deepEqual(FREE_FEATURES, ["resize", "image-to-pdf"]);
  assert.equal(isOpen("resize", state), true);
  assert.equal(isOpen("image-to-pdf", state), true);
  assert.equal(isOpen("enhance", state), false);
  assert.equal(unlockState(state).reason, "free_plan");
});

check("a pro licence opens everything", () => {
  const state = { plan: { proEnabled: true }, licence: { entitlement: "pro" } };
  assert.equal(isOpen("reel-compress", state), true);
  assert.equal(unlockState(state).reason, "licence");
  assert.equal(isOpen("reel-compress", { plan: { proEnabled: true }, licence: { entitlement: "free" } }), false);
});

check("presets carry real sizes", () => {
  const story = PRESETS.find((p) => p.id === "ig-story");
  assert.equal(story.width, 1080);
  assert.equal(story.height, 1920);
  for (const preset of PRESETS) {
    assert.ok(preset.width > 0 && preset.height > 0, preset.id);
    assert.ok(preset.label.length > 3, preset.id);
  }
  assert.equal(PAGE_SIZES.a4.width, 595.28);
  assert.deepEqual(VIDEO_PRESETS.map((p) => p.id), ["reel", "shorts", "square", "landscape", "small"]);
});

check("cover crops, contain letterboxes, both centre", () => {
  const cover = fitSize(1000, 500, 500, 500, "cover");
  assert.equal(cover.width, 1000);
  assert.equal(cover.height, 500);
  assert.equal(cover.x, -250);
  assert.equal(cover.y, 0);
  const contain = fitSize(1000, 500, 500, 500, "contain");
  assert.equal(contain.width, 500);
  assert.equal(contain.height, 250);
  assert.equal(contain.y, 125);
  assert.equal(contain.x, 0);
});

check("a long edge cap keeps the aspect ratio", () => {
  assert.deepEqual(capLongEdge(3000, 2000, 1600), { width: 1600, height: 1067 });
  assert.deepEqual(capLongEdge(800, 600, 1600), { width: 800, height: 600 });
  assert.deepEqual(capLongEdge(100, 400, 200), { width: 50, height: 200 });
});

check("output names are safe and keep the extension contract", () => {
  assert.equal(outputName("My Photo (1).jpg", { suffix: "-1080", ext: "webp" }), "My-Photo-1-1080.webp");
  assert.equal(outputName("a/b/c.png", { ext: "jpg" }), "a-b-c.jpg");
  assert.equal(outputName("", { ext: "pdf" }), "image.pdf");
});

check("bitrate for a target size is sane", () => {
  const bits = bitrateForTarget(mb(8), 30);
  assert.equal(bits, 2058005);
  assert.equal(bitrateForTarget(mb(8), 0), 0);
  assert.equal(bitrateForTarget(0, 10), 80000);
  assert.equal(bytesToMb(1572864, 1), "1.5 MB");
});

check("video size estimate grows with resolution and quality", () => {
  const small = estimateVideoBytes({ width: 640, height: 360, fps: 30, quality: 0.4, seconds: 15 });
  const large = estimateVideoBytes({ width: 1080, height: 1920, fps: 30, quality: 0.7, seconds: 15 });
  assert.ok(large > small * 4, `${large} vs ${small}`);
  assert.equal(estimateVideoBytes({ width: 0, height: 0, seconds: 15 }), 0);
});

check("mime picking falls back in order", () => {
  const supported = new Set(["video/webm;codecs=vp9"]);
  assert.equal(
    pickMimeType(["video/mp4;codecs=avc1", "video/webm;codecs=vp9"], (t) => supported.has(t)),
    "video/webm;codecs=vp9",
  );
  assert.equal(pickMimeType(["video/mp4;codecs=avc1"], () => false), "");
});

check("greyscale uses luma, not an average", () => {
  const pure = toGrayscale(img(1, 1, [255, 0, 0]));
  assert.equal(pure.data[0], 54);
  assert.equal(pure.data[0], pure.data[1]);
  assert.equal(pure.data[0], pure.data[2]);
});

check("auto levels stretches a flat image to full range", () => {
  const flat = img(4, 1, (x) => [100 + x * 10, 100 + x * 10, 100 + x * 10]);
  const out = autoLevels(flat, 0);
  assert.equal(out.data[0], 0);
  assert.equal(out.data[12], 255);
});

check("brightness and contrast move pixels the expected way", () => {
  const grey = img(1, 1, [120, 120, 120]);
  assert.ok(adjust(grey, { brightness: 20 }).data[0] > 120);
  assert.ok(adjust(grey, { brightness: -20 }).data[0] < 120);
  const dark = img(1, 1, [60, 60, 60]);
  assert.ok(adjust(dark, { contrast: 40 }).data[0] < 60);
  const saturated = adjust(img(1, 1, [200, 100, 100]), { saturation: 60 });
  assert.ok(saturated.data[0] > 200 || saturated.data[0] === 255);
});

check("sharpening raises the contrast across an edge and leaves flat areas alone", () => {
  const edge = img(4, 3, (x) => (x < 2 ? [40, 40, 40] : [210, 210, 210]));
  const sharpened = sharpen(edge, 1);
  const flat = img(4, 3, [128, 128, 128]);
  assert.equal(sharpen(flat, 1).data[5], 128);
  assert.notDeepEqual(Array.from(sharpened.data.slice(0, 12)), Array.from(edge.data.slice(0, 12)));
});

check("denoise removes a single hot pixel", () => {
  const noisy = img(3, 3, [100, 100, 100]);
  noisy.data[(1 * 3 + 1) * 4] = 255;
  const clean = denoise(noisy, 1);
  assert.ok(clean.data[(1 * 3 + 1) * 4] < 200);
  assert.ok(clean.data[(1 * 3 + 1) * 4] > 50);
});

check("scan look binarises to black and white", () => {
  const sheet = img(4, 1, (x) => (x < 2 ? [230, 230, 230] : [40, 40, 40]));
  const scanned = scanLook(sheet, { level: 128 });
  for (let i = 0; i < scanned.data.length; i += 4) {
    assert.equal(scanned.data[i], scanned.data[i + 1]);
    assert.equal(scanned.data[i], scanned.data[i + 2]);
    assert.ok(scanned.data[i] === 0 || scanned.data[i] === 255);
  }
});

check("white balance scales each channel", () => {
  const out = whiteBalance(img(1, 1, [100, 100, 100]), { red: 1.2, blue: 0.8 });
  assert.equal(out.data[0], 120);
  assert.equal(out.data[1], 100);
  assert.equal(out.data[2], 80);
});

check("page boxes flip for landscape images", () => {
  assert.deepEqual(pageBox("a4", 800, 600, 20, "auto"), { width: 841.89, height: 595.28, margin: 20 });
  assert.deepEqual(pageBox("a4", 600, 800, 20, "auto"), { width: 595.28, height: 841.89, margin: 20 });
  assert.deepEqual(pageBox("letter", 600, 800, 10, "landscape"), { width: 792, height: 612, margin: 10 });
});

check("placed images stay inside the margins", () => {
  const box = { width: 595.28, height: 841.89, margin: 18 };
  const placed = placeImage(1000, 1000, box);
  assert.ok(placed.width <= box.width - 36 + 0.001);
  assert.ok(placed.height <= box.height - 36 + 0.001);
  assert.ok(placed.x >= 18 - 0.001);
  assert.ok(placed.y >= 18 - 0.001);
});

check("the PDF writer produces a readable, self-consistent file", () => {
  const jpegA = new Uint8Array(400).fill(7);
  const jpegB = new Uint8Array(300).fill(9);
  const bytes = buildPdf({
    pages: [
      { jpeg: jpegA, width: 800, height: 600 },
      { jpeg: jpegB, width: 600, height: 800 },
    ],
    pageSize: "a4",
    title: "Shop bills 2026",
  });
  const text = Buffer.from(bytes).toString("latin1");
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
  assert.equal((text.match(/\/DCTDecode/g) || []).length, 2);
  assert.match(text, /\/Count 2/);
  assert.match(text, /\/Title \(Shop bills 2026\)/);

  const escaped = Buffer.from(buildPdf({ pages: [{ jpeg: jpegA, width: 10, height: 10 }], title: "Bill (Dec)" })).toString("latin1");
  assert.match(escaped, /\/Title \(Bill \\\(Dec\\\)\)/, "parentheses are escaped so the PDF stays readable");
  assert.match(text, /\/MediaBox \[0 0 841\.89 595\.28\]/, "first page is landscape");

  const startxref = Number(text.slice(text.lastIndexOf("startxref") + 10).trim().split("\n")[0]);
  assert.equal(text.slice(startxref, startxref + 4), "xref");

  const xrefBlock = text.slice(startxref).split("\n");
  const size = Number(xrefBlock[1].split(" ")[1]);
  assert.ok(size >= 10, String(size));
  for (let number = 1; number < size; number += 1) {
    const offset = Number(xrefBlock[2 + number].slice(0, 10));
    assert.equal(
      text.slice(offset, offset + `${number} 0 obj`.length),
      `${number} 0 obj`,
      `object ${number} offset is wrong`,
    );
  }
});

check("an empty PDF is refused instead of written broken", () => {
  assert.throws(() => buildPdf({ pages: [] }), /at least one page/);
});

check("config.json is the global switch and stays in step with the features", () => {
  const config = JSON.parse(readFileSync(path.join(import.meta.dirname, "../../public/media-studio/config.json"), "utf8"));
  assert.equal(typeof config.proEnabled, "boolean");
  assert.ok(Array.isArray(config.free));
  for (const id of config.free) assert.ok(FEATURE_IDS.includes(id), `${id} is not a tool`);

  const shipped = resolvePlan(DEFAULT_PLAN, config);
  assert.equal(shipped.proEnabled, config.proEnabled);
  for (const id of FEATURE_IDS) {
    const open = !config.proEnabled || config.free.includes(id);
    assert.equal(isOpen(id, { plan: shipped }), open, `${id} should be ${open ? "open" : "locked"}`);
  }
});

check("one lock closes everything, then single tools open again", () => {
  const locked = resolvePlan(DEFAULT_PLAN, { proEnabled: true, free: [] });
  for (const id of FEATURE_IDS) assert.equal(isOpen(id, { plan: locked }), false, id);
  assert.equal(unlockState({ plan: locked }).freeFeatures.length, 0);

  const onlyScan = resolvePlan(locked, { free: ["scan"] });
  assert.equal(isOpen("scan", { plan: onlyScan }), true);
  assert.equal(isOpen("resize", { plan: onlyScan }), false);
  assert.equal(isOpen("enhance", { plan: onlyScan }), false);

  const twoFree = resolvePlan(locked, { free: ["resize", "image-to-pdf"] });
  assert.deepEqual(unlockState({ plan: twoFree }).freeFeatures, ["resize", "image-to-pdf"]);
  assert.equal(isOpen("convert", { plan: twoFree }), false);
});

check("a broken config can never half-lock the studio", () => {
  const typo = resolvePlan(DEFAULT_PLAN, { proEnabled: "yes", free: ["resize", "resise"] });
  assert.equal(typo.proEnabled, false, "a non-boolean is ignored");
  assert.deepEqual(typo.free, ["resize"], "unknown tool ids are dropped");
  assert.equal(isOpen("enhance", { plan: typo }), true);

  const nothing = resolvePlan(DEFAULT_PLAN, null, undefined, "junk", 42);
  assert.deepEqual(nothing, DEFAULT_PLAN);
});

check("the banner names the free tools in plain English", () => {
  assert.equal(listTitles(["resize"]), "Resize images");
  assert.equal(listTitles(["resize", "image-to-pdf"]), "Resize images and Image to PDF");
  assert.equal(listTitles(["resize", "scan", "enhance"]), "Resize images, Scan document and Enhance photo");
  assert.equal(listTitles([]), "");
});

check("the studio page ships without remote scripts or eval", () => {
  const html = readFileSync(path.join(import.meta.dirname, "../../public/media-studio/index.html"), "utf8");
  const app = readFileSync(path.join(import.meta.dirname, "../../public/media-studio/app.js"), "utf8");
  for (const [name, text] of [["index.html", html], ["app.js", app]]) {
    assert.equal(/\beval\s*\(/.test(text), false, `${name} uses eval`);
    assert.equal(/new Function\s*\(/.test(text), false, `${name} builds functions from strings`);
    assert.equal(/<script[^>]+src="https?:\/\//.test(text), false, `${name} loads a remote script`);
  }
});

console.log(`\n${checks} checks passed`);
