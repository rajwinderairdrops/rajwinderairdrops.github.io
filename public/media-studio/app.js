import { DEFAULT_PLAN, FEATURES, FEATURE_IDS, isOpen, listTitles, resolvePlan, unlockState } from "./lib/plan.js";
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
} from "./lib/ops.js";
import { buildPdf } from "./lib/pdf.js";
import {
  adjust,
  autoLevels,
  denoise,
  scanLook,
  sharpen,
  toGrayscale,
  whiteBalance,
} from "./lib/pixels.js";

const STORAGE_KEY = "media-studio-override";
const LEGACY_KEY = "media-studio-plan";
const LICENCE_KEY = "media-studio-licence";
const CONFIG_URL = "config.json";

const isAdmin = new URLSearchParams(location.search).get("admin") === "1";

const state = {
  plan: resolvePlan(DEFAULT_PLAN),
  global: {},
  licence: readJson(LICENCE_KEY),
};

/**
 * config.json ships with the site, so it decides what every visitor sees. If the
 * file is missing or the network blocks it, the built-in defaults take over and
 * the studio simply stays free.
 */
async function loadGlobalPlan() {
  try {
    const response = await fetch(`${CONFIG_URL}?v=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return {};
    return await response.json();
  } catch {
    return {};
  }
}

/** The owner previews a plan with ?admin=1; visitors never read an override. */
function planOverride() {
  if (!isAdmin) return {};
  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* nothing to clean */
  }
  return readJson(STORAGE_KEY);
}

const $ = (selector, root = document) => root.querySelector(selector);

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") || {};
  } catch {
    return {};
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: the plan simply does not persist */
  }
}

const planState = () => ({ plan: state.plan, licence: state.licence });

/* ---------------------------------------------------------------- helpers */

function humanBytes(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setStatus(node, message, kind = "") {
  node.textContent = message;
  node.className = `status ${kind}`.trim();
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function pickFiles({ accept = "image/*", multiple = true } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.multiple = multiple;
    input.addEventListener("change", () => resolve([...input.files]));
    input.click();
  });
}

function dropZone(onFiles, { accept = "image/*", multiple = true, label = "Click to choose files, or drop them here" } = {}) {
  const zone = document.createElement("div");
  zone.className = "drop";
  zone.textContent = label;
  zone.addEventListener("click", async () => {
    const files = await pickFiles({ accept, multiple });
    if (files.length) onFiles(files);
  });
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    zone.classList.add("hot");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("hot"));
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    zone.classList.remove("hot");
    const files = [...event.dataTransfer.files].filter((file) => !accept || accept === "*" || file.type.startsWith(accept.replace("/*", "/")) || file.type === accept || accept.includes("image") && file.type.startsWith("image/") || accept.includes("pdf") && file.type === "application/pdf" || accept.includes("video") && file.type.startsWith("video/"));
    if (files.length) onFiles(files);
  });
  return zone;
}

async function loadImage(file) {
  if ("createImageBitmap" in window) {
    try {
      const bitmap = await createImageBitmap(file);
      return bitmap;
    } catch {
      /* fall through to the <img> path for formats the decoder rejects */
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not read ${file.name}`));
    img.src = URL.createObjectURL(file);
  });
}

function toCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Draw a source image into a target box using cover (crop) or contain (pad). */
function renderInto(source, targetWidth, targetHeight, mode = "cover", background = "#ffffff") {
  const canvas = toCanvas(targetWidth, targetHeight);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  if (mode === "stretch") {
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }
  const scale = mode === "cover"
    ? Math.max(canvas.width / source.width, canvas.height / source.height)
    : Math.min(canvas.width / source.width, canvas.height / source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  if (mode === "contain") {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(source, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  return canvas;
}

function canvasToBlob(canvas, type = "image/png", quality = 0.9) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}

function pixelsToImageData(pixels) {
  return new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
}

function canvasPixels(canvas) {
  return canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
}

/* ------------------------------------------------------------ grid + plan */

function renderGrid() {
  const grid = $("#grid");
  grid.replaceChildren();
  const { unlocked, freeFeatures } = unlockState(planState());
  for (const [id, meta] of Object.entries(FEATURES)) {
    const open = unlocked || freeFeatures.includes(id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tool";
    button.innerHTML = `<h3>${meta.title}</h3><p>${TOOL_BLURB[id] || ""}</p>
      <span class="tag ${open ? "free" : "locked"}">${open ? (planState().plan.proEnabled ? "Free" : "Open") : "Pro"}</span>`;
    button.addEventListener("click", () => openTool(id));
    grid.append(button);
  }
  const banner = $("#planText");
  const plan = planState().plan;
  if (!plan.proEnabled) {
    banner.innerHTML = "<b>All tools are free right now.</b> Pro will lock the paid ones once the traffic arrives.";
  } else if (unlocked) {
    banner.innerHTML = "<b>Pro is active</b>. Every tool is open.";
  } else if (freeFeatures.length === 0) {
    banner.innerHTML = "<b>Pro plan</b> — every tool needs a key.";
  } else {
    banner.innerHTML = `<b>Free plan</b> — ${listTitles(freeFeatures)} ${freeFeatures.length === 1 ? "is" : "are"} open, the rest need Pro.`;
  }
}

function openTool(id) {
  const panel = $("#panel");
  const meta = FEATURES[id];
  if (!isOpen(id, planState())) {
    showPro(meta.title);
    return;
  }
  panel.hidden = false;
  panel.replaceChildren();
  panel.className = "panel";
  const name = state.plan.productId;
  TOOLS[id](panel, { title: meta.title, productId: name });
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function panelHead(panel, title, hint) {
  const h2 = document.createElement("h2");
  h2.textContent = title;
  const p = document.createElement("p");
  p.className = "hint";
  p.textContent = hint;
  panel.append(h2, p);
}

function field(label, control) {
  const wrap = document.createElement("label");
  wrap.className = "field";
  wrap.append(document.createTextNode(label), control);
  return wrap;
}

function button(label, onClick, className = "") {
  const node = document.createElement("button");
  node.type = "button";
  node.textContent = label;
  if (className) node.className = className;
  node.addEventListener("click", onClick);
  return node;
}

function select(options, value) {
  const node = document.createElement("select");
  for (const option of options) {
    const item = document.createElement("option");
    item.value = option.value;
    item.textContent = option.label;
    node.append(item);
  }
  if (value) node.value = value;
  return node;
}

function slider(min, max, value, step = 1) {
  const node = document.createElement("input");
  node.type = "range";
  node.min = String(min);
  node.max = String(max);
  node.step = String(step);
  node.value = String(value);
  return node;
}

function numberInput(value, min, max) {
  const node = document.createElement("input");
  node.type = "number";
  node.value = String(value ?? "");
  if (min !== undefined) node.min = String(min);
  if (max !== undefined) node.max = String(max);
  return node;
}

function fileRow(name, detail, onRemove) {
  const row = document.createElement("div");
  row.className = "file";
  const text = document.createElement("span");
  text.textContent = `${name}${detail ? ` · ${detail}` : ""}`;
  row.append(text);
  if (onRemove) row.append(button("Remove", onRemove, "ghost"));
  return row;
}

/* --------------------------------------------------------------- pro gate */

function showPro(title) {
  const dialog = $("#proDialog");
  $("#proWhy").textContent = `${title} is a Pro tool. Turn on Pro and one key opens every section.`;
  const card = $("#proCard");
  card.innerHTML = "";
  const keys = document.createElement("input");
  keys.type = "text";
  keys.placeholder = "XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX";
  keys.id = "proKey";
  const msg = document.createElement("p");
  msg.className = "status";
  const wire = button("Activate key", async () => {
    setStatus(msg, "Checking with Gumroad…");
    const res = await activateKey(keys.value.trim());
    setStatus(msg, res.ok ? "Pro activated on this browser." : res.message, res.ok ? "ok" : "bad");
    if (res.ok) {
      dialog.close();
      renderGrid();
    }
  });
  card.append(
    field("Already bought? Paste your key", keys),
    wire,
    msg,
    Object.assign(document.createElement("p"), {
      className: "status",
      textContent: state.plan.buyUrl ? "" : "Buy link is not set up yet. The studio stays free until it is.",
    }),
  );
  $("#proBuy").disabled = !state.plan.buyUrl;
  $("#proBuy").onclick = () => {
    if (state.plan.buyUrl) window.open(state.plan.buyUrl, "_blank", "noopener");
  };
  dialog.showModal();
}

async function activateKey(key) {
  if (!/^[A-Za-z0-9]{8}-[A-Za-z0-9]{8}-[A-Za-z0-9]{8}-[A-Za-z0-9]{8}$/.test(key)) {
    return { ok: false, message: "That does not look like a licence key." };
  }
  try {
    const body = new URLSearchParams({
      product_id: state.plan.productId,
      license_key: key,
      increment_uses_count: "false",
    });
    const response = await fetch("https://api.gumroad.com/v2/licenses/verify", { method: "POST", body });
    const data = await response.json();
    if (!data.success) return { ok: false, message: data.message || "Gumroad rejected that key." };
    state.licence = {
      entitlement: data.purchase && (data.purchase.subscription_cancelled_at || data.purchase.subscription_ended_at) ? "free" : "pro",
      checkedAt: new Date().toISOString(),
      key,
    };
    writeJson(LICENCE_KEY, state.licence);
    return { ok: true, message: "Activated." };
  } catch {
    return { ok: false, message: "Could not reach Gumroad. Try again when you are online." };
  }
}

$("#proClose").addEventListener("click", () => $("#proDialog").close());

/* ------------------------------------------------------------ owner panel */

const WORKFLOW_URL =
  "https://github.com/rajwinderairdrops/rajwinderairdrops.github.io/actions/workflows/studio-plan.yml";

function saveOverride() {
  writeJson(STORAGE_KEY, { proEnabled: state.plan.proEnabled, free: state.plan.free });
  renderGrid();
  renderAdmin();
}

/** One button: lock every section and switch the paid plan on. */
function lockEverything() {
  state.plan = resolvePlan(state.plan, { proEnabled: true, free: [] });
  saveOverride();
}

function openEverything() {
  state.plan = resolvePlan(state.plan, { proEnabled: false, free: [...FEATURE_IDS] });
  saveOverride();
}

function resetPreview() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode */
  }
  state.plan = resolvePlan(DEFAULT_PLAN, state.global);
  renderGrid();
  renderAdmin();
}

function renderAdmin() {
  const bar = $("#adminBar");
  if (!bar) return;
  if (!isAdmin) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  bar.replaceChildren();

  const head = document.createElement("div");
  head.className = "admin-head";
  head.innerHTML = '<strong>Owner switch</strong> <span class="status">preview only, changes what this browser shows</span>';
  bar.append(head);

  const actions = document.createElement("div");
  actions.className = "row";
  actions.style.margin = "10px 0 0";
  actions.append(
    button(state.plan.proEnabled ? "Pro is on — lock everything again" : "Lock everything and turn Pro on", lockEverything),
    button("Open everything (Pro off)", openEverything, "ghost"),
    button("Reset preview", resetPreview, "ghost"),
  );
  bar.append(actions);

  const chipsLabel = document.createElement("p");
  chipsLabel.className = "status";
  chipsLabel.style.margin = "14px 0 6px";
  chipsLabel.textContent = state.plan.proEnabled
    ? "Tick the tools that stay free. They unlock instantly for this preview; visitors see what config.json says."
    : "Pro is off, so every tool is already open. Tick the ones to keep free once you lock the rest.";
  bar.append(chipsLabel);

  const chips = document.createElement("div");
  chips.className = "admin-chips";
  for (const id of FEATURE_IDS) {
    const label = document.createElement("label");
    label.className = state.plan.free.includes(id) ? "chip on" : "chip";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = state.plan.free.includes(id);
    box.addEventListener("change", () => {
      const keeping = new Set(state.plan.free);
      if (box.checked) keeping.add(id);
      else keeping.delete(id);
      state.plan = resolvePlan(state.plan, { free: FEATURE_IDS.filter((feature) => keeping.has(feature)) });
      saveOverride();
    });
    label.append(box, document.createTextNode(FEATURES[id].title));
    chips.append(label);
  }
  bar.append(chips);

  const target = `{
  "proEnabled": ${state.plan.proEnabled},
  "free": ${JSON.stringify(state.plan.free)}
}`;
  const publish = document.createElement("div");
  publish.className = "admin-publish";
  const text = document.createElement("p");
  text.className = "status";
  text.innerHTML =
    "To make this live for everyone, run the <b>Studio plan</b> workflow once with the same values, or ask me to flip it. " +
    "The workflow rewrites <code>config.json</code> and the site deploys itself.";
  const pre = document.createElement("pre");
  pre.textContent = target;
  const row = document.createElement("div");
  row.className = "row";
  const copied = document.createElement("span");
  copied.className = "status";
  const copy = button("Copy config.json", async () => {
    try {
      await navigator.clipboard.writeText(target);
      setStatus(copied, "Copied", "ok");
    } catch {
      setStatus(copied, "Select the block and copy it by hand", "bad");
    }
  }, "ghost");
  const link = document.createElement("a");
  link.className = "ghost-link";
  link.href = WORKFLOW_URL;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Open the one-click workflow";
  const command = document.createElement("code");
  command.textContent = `gh workflow run studio-plan.yml -f pro=${state.plan.proEnabled ? "on" : "off"} -f free="${state.plan.free.join(",")}"`;
  row.append(copy, link, copied);
  publish.append(text, pre, row, command);
  bar.append(publish);
}

/* ------------------------------------------------------------------ tools */

const TOOL_BLURB = {
  resize: "Instagram, YouTube, WhatsApp sizes or your own numbers, in one batch.",
  "image-to-pdf": "Turn photos or scans into one clean A4 PDF.",
  convert: "PNG, JPG and WebP, one file or a whole folder.",
  compress: "Smaller file, same picture, quality slider in your hand.",
  "pdf-to-image": "Pull pages out of a PDF as PNG or JPG.",
  scan: "Photograph a paper, get a flat, high-contrast scan and a PDF.",
  enhance: "Dull, blurry or old photo: sharpen, denoise, fix the light.",
  "video-convert": "Re-encode a clip to WebM or MP4 without an upload.",
  "reel-compress": "Shrink a Reel or Short to a size that uploads fast.",
  watermark: "Put your shop name on photos before they go out.",
  "icon-pack": "One square image in, the whole favicon and app icon set out.",
};

const TOOLS = {};

const FORMATS = [
  { value: "image/jpeg", label: "JPG", ext: "jpg" },
  { value: "image/png", label: "PNG", ext: "png" },
  { value: "image/webp", label: "WebP", ext: "webp" },
];

/** Shared image picker + list, so every image tool behaves the same way. */
function imageQueue(panel, { multiple = true, accept = "image/*", onChange } = {}) {
  const entries = [];
  const list = document.createElement("div");
  list.className = "files";
  const status = document.createElement("p");
  status.className = "status";
  const zone = dropZone(async (files) => {
    for (const file of files) {
      try {
        const image = await loadImage(file);
        entries.push({ file, image, width: image.width, height: image.height });
      } catch (error) {
        setStatus(status, error.message, "bad");
      }
    }
    paint();
    onChange && onChange();
  }, { accept, multiple, label: multiple ? "Choose images, or drop a batch here" : "Choose an image, or drop it here" });
  panel.append(zone, list, status);

  function paint() {
    list.replaceChildren();
    entries.forEach((entry, index) => {
      list.append(
        fileRow(entry.file.name, `${entry.width} x ${entry.height} · ${humanBytes(entry.file.size)}`, () => {
          entries.splice(index, 1);
          paint();
          onChange && onChange();
        }),
      );
    });
  }

  return { entries, status, repaint: paint };
}

TOOLS.resize = (panel) => {
  panelHead(panel, "Resize images", "Pick a preset or type your own size. Cover crops to fill, contain adds white space.");

  const preset = select(
    [{ value: "custom", label: "Custom size" }, ...PRESETS.map((p) => ({ value: p.id, label: `${p.label} — ${p.width}x${p.height}` }))],
    "ig-post",
  );
  const width = numberInput(1080, 16, 10000);
  const height = numberInput(1080, 16, 10000);
  const mode = select(
    [{ value: "cover", label: "Cover (crop to fill)" }, { value: "contain", label: "Contain (add background)" }, { value: "stretch", label: "Stretch" }],
    "cover",
  );
  const format = select(FORMATS, "image/jpeg");
  const quality = slider(50, 100, 88);
  const qualityLabel = document.createElement("span");
  qualityLabel.className = "status";
  qualityLabel.textContent = "88%";

  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Preset", preset), field("Width", width), field("Height", height), field("Fit", mode), field("Format", format), field("Quality", quality), qualityLabel);
  panel.append(controls);

  const queue = imageQueue(panel);

  preset.addEventListener("change", () => {
    const hit = PRESETS.find((p) => p.id === preset.value);
    if (hit) {
      width.value = String(hit.width);
      height.value = String(hit.height);
    }
  });
  quality.addEventListener("input", () => {
    qualityLabel.textContent = `${quality.value}%`;
  });

  const run = button("Resize and download", async () => {
    if (!queue.entries.length) return setStatus(queue.status, "Add at least one image first.", "bad");
    const targetW = Number(width.value);
    const targetH = Number(height.value);
    if (!targetW || !targetH) return setStatus(queue.status, "Width and height must be numbers.", "bad");
    for (const entry of queue.entries) {
      const canvas = renderInto(entry.image, targetW, targetH, mode.value, "#ffffff");
      const blob = await canvasToBlob(canvas, format.value, Number(quality.value) / 100);
      const ext = FORMATS.find((f) => f.value === format.value).ext;
      download(blob, outputName(entry.file.name, { suffix: `-${targetW}x${targetH}`, ext }));
    }
    setStatus(queue.status, `${queue.entries.length} image${queue.entries.length === 1 ? "" : "s"} at ${targetW}x${targetH}.`, "ok");
  });
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

TOOLS["image-to-pdf"] = (panel) => {
  panelHead(panel, "Image to PDF", "Photos, scans or screenshots become one PDF, one page each, in the order below.");

  const pageSize = select(Object.entries(PAGE_SIZES).map(([value, size]) => ({ value, label: size.label })), "a4");
  const margin = numberInput(18, 0, 90);
  const orientation = select(
    [{ value: "auto", label: "Auto" }, { value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }],
    "auto",
  );
  const title = document.createElement("input");
  title.type = "text";
  title.placeholder = "Shop bills — December";
  title.value = "Document";

  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Page size", pageSize), field("Margin (points)", margin), field("Orientation", orientation), field("PDF title", title));
  panel.append(controls);

  const queue = imageQueue(panel);
  const run = button("Build PDF", async () => {
    if (!queue.entries.length) return setStatus(queue.status, "Add at least one image.", "bad");
    setStatus(queue.status, "Encoding pages…");
    const pages = [];
    for (const entry of queue.entries) {
      const canvas = renderInto(entry.image, entry.width, entry.height, "stretch");
      const blob = await canvasToBlob(canvas, "image/jpeg", 0.87);
      const jpeg = new Uint8Array(await blob.arrayBuffer());
      pages.push({ jpeg, width: canvas.width, height: canvas.height });
    }
    const bytes = buildPdf({
      pages,
      pageSize: pageSize.value,
      margin: Number(margin.value) || 0,
      orientation: orientation.value,
      title: title.value || "Document",
    });
    download(new Blob([bytes], { type: "application/pdf" }), `${outputName(title.value || "document", { ext: "pdf" })}`);
    setStatus(queue.status, `PDF ready: ${pages.length} page${pages.length === 1 ? "" : "s"}, ${humanBytes(bytes.length)}.`, "ok");
  });
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

TOOLS.convert = (panel) => {
  panelHead(panel, "Convert image format", "PNG to JPG, JPG to WebP, WebP to PNG. Transparency is kept only in PNG and WebP.");
  const format = select(FORMATS, "image/webp");
  const quality = slider(50, 100, 85);
  const qualityLabel = document.createElement("span");
  qualityLabel.className = "status";
  qualityLabel.textContent = "85%";
  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Output format", format), field("Quality", quality), qualityLabel);
  panel.append(controls);
  quality.addEventListener("input", () => {
    qualityLabel.textContent = `${quality.value}%`;
  });

  const queue = imageQueue(panel);
  const run = button("Convert and download", async () => {
    if (!queue.entries.length) return setStatus(queue.status, "Add an image first.", "bad");
    const ext = FORMATS.find((f) => f.value === format.value).ext;
    let saved = 0;
    for (const entry of queue.entries) {
      const canvas = renderInto(entry.image, entry.width, entry.height, "stretch", "#ffffff");
      if (format.value === "image/jpeg") {
        /* JPEG has no alpha: paint white first so transparent PNGs do not go black */
        const flat = toCanvas(canvas.width, canvas.height);
        const ctx = flat.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, flat.width, flat.height);
        ctx.drawImage(canvas, 0, 0);
        const blob = await canvasToBlob(flat, format.value, Number(quality.value) / 100);
        download(blob, outputName(entry.file.name, { ext }));
        saved += entry.file.size - blob.size;
      } else {
        const blob = await canvasToBlob(canvas, format.value, Number(quality.value) / 100);
        download(blob, outputName(entry.file.name, { ext }));
        saved += entry.file.size - blob.size;
      }
    }
    setStatus(queue.status, `Converted ${queue.entries.length} file(s). ${saved > 0 ? `${humanBytes(saved)} smaller` : ""}`.trim(), "ok");
  });
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

TOOLS.compress = (panel) => {
  panelHead(panel, "Compress image", "Two levers: quality and the longest edge. Both cut file size, and you see the before and after.");
  const quality = slider(30, 95, 72);
  const qualityLabel = document.createElement("span");
  qualityLabel.className = "status";
  qualityLabel.textContent = "72%";
  const maxEdge = select(
    [{ value: "0", label: "Keep original size" }, { value: "1920", label: "Longest edge 1920" }, { value: "1600", label: "1600" }, { value: "1280", label: "1280" }, { value: "800", label: "800" }],
    "1920",
  );
  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Quality", quality), qualityLabel, field("Size limit", maxEdge));
  panel.append(controls);
  quality.addEventListener("input", () => {
    qualityLabel.textContent = `${quality.value}%`;
  });

  const queue = imageQueue(panel);
  const run = button("Compress and download", async () => {
    if (!queue.entries.length) return setStatus(queue.status, "Add an image first.", "bad");
    let before = 0;
    let after = 0;
    for (const entry of queue.entries) {
      const cap = capLongEdge(entry.width, entry.height, Number(maxEdge.value) || 0);
      const canvas = renderInto(entry.image, cap.width, cap.height, "stretch");
      const blob = await canvasToBlob(canvas, "image/jpeg", Number(quality.value) / 100);
      download(blob, outputName(entry.file.name, { suffix: "-small", ext: "jpg" }));
      before += entry.file.size;
      after += blob.size;
    }
    const saved = Math.max(0, Math.round((1 - after / before) * 100));
    setStatus(queue.status, `${humanBytes(before)} → ${humanBytes(after)} (${saved}% smaller)`, "ok");
  });
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

TOOLS.watermark = (panel) => {
  panelHead(panel, "Watermark", "Type your shop name, choose a corner, set how strong it is. Applied to every image in the list.");
  const text = document.createElement("input");
  text.type = "text";
  text.value = "RAJU369";
  const position = select(
    [
      { value: "bottom-right", label: "Bottom right" },
      { value: "bottom-left", label: "Bottom left" },
      { value: "top-right", label: "Top right" },
      { value: "top-left", label: "Top left" },
      { value: "center", label: "Centre" },
    ],
    "bottom-right",
  );
  const opacity = slider(10, 100, 55);
  const size = slider(2, 12, 5);
  const color = document.createElement("input");
  color.type = "color";
  color.value = "#ffffff";

  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Text", text), field("Position", position), field("Opacity", opacity), field("Text size", size), field("Colour", color));
  panel.append(controls);

  const queue = imageQueue(panel);
  const run = button("Watermark and download", async () => {
    if (!queue.entries.length) return setStatus(queue.status, "Add an image first.", "bad");
    const label = text.value.trim() || "RAJU369";
    for (const entry of queue.entries) {
      const canvas = renderInto(entry.image, entry.width, entry.height, "stretch");
      const ctx = canvas.getContext("2d");
      const fontSize = Math.max(10, Math.round((canvas.width * Number(size.value)) / 100));
      ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
      ctx.globalAlpha = Number(opacity.value) / 100;
      ctx.fillStyle = color.value;
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = Math.round(fontSize / 4);
      const metrics = ctx.measureText(label);
      const pad = Math.round(fontSize * 0.6);
      const spots = {
        "bottom-right": [canvas.width - metrics.width - pad, canvas.height - pad],
        "bottom-left": [pad, canvas.height - pad],
        "top-right": [canvas.width - metrics.width - pad, pad + fontSize],
        "top-left": [pad, pad + fontSize],
        center: [(canvas.width - metrics.width) / 2, (canvas.height + fontSize) / 2],
      };
      const [x, y] = spots[position.value];
      ctx.fillText(label, x, y);
      const blob = await canvasToBlob(canvas, "image/jpeg", 0.9);
      download(blob, outputName(entry.file.name, { suffix: "-wm", ext: "jpg" }));
    }
    setStatus(queue.status, `Watermarked ${queue.entries.length} image(s).`, "ok");
  });
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

TOOLS["icon-pack"] = (panel) => {
  panelHead(panel, "Icon pack", "One square image becomes favicon.ico sizes and app icons for Android, iOS and the web.");
  const queue = imageQueue(panel, { multiple: false, label: "Choose a square image, or drop it here" });
  const note = document.createElement("p");
  note.className = "status";
  note.textContent = "Files: favicon 16, 32, 48; web 64, 128; Android 192, 512; iOS 180 and 192.";
  panel.append(note);

  const sizes = [16, 32, 48, 64, 128, 180, 192, 256, 512];
  const run = button("Generate icon pack", async () => {
    const entry = queue.entries[0];
    if (!entry) return setStatus(queue.status, "Add one square image first.", "bad");
    for (const size of sizes) {
      const canvas = renderInto(entry.image, size, size, "cover");
      const blob = await canvasToBlob(canvas, "image/png");
      download(blob, `icon-${size}.png`);
    }
    setStatus(queue.status, `${sizes.length} PNG icons downloaded. Rename icon-32 to favicon.ico only if your host needs an ICO.`, "ok");
  });
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

/* ------------------------------------------------------- scan and enhance */

function previewCanvas(source, maxEdge = 1000) {
  const cap = capLongEdge(source.width, source.height, maxEdge);
  return renderInto(source, cap.width, cap.height, "stretch");
}

function applyPipeline(canvas, steps) {
  const ctx = canvas.getContext("2d");
  let pixels = canvasPixels(canvas);
  for (const step of steps) pixels = step(pixels);
  ctx.putImageData(pixelsToImageData(pixels), 0, 0);
  return canvas;
}

TOOLS.scan = (panel) => {
  panelHead(
    panel,
    "Scan a document",
    "Photograph the paper from above, crop the edges with your phone first, then let the studio flatten the light and boost the contrast.",
  );

  const level = slider(90, 220, 160);
  const levelLabel = document.createElement("span");
  levelLabel.className = "status";
  levelLabel.textContent = "160";
  const keepColour = document.createElement("input");
  keepColour.type = "checkbox";
  const strength = select(
    [{ value: "clean", label: "Clean black and white" }, { value: "soft", label: "Soft grey scan" }, { value: "colour", label: "Colour scan" }],
    "clean",
  );

  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Threshold", level), levelLabel, field("Style", strength), field("Keep colour", keepColour));
  panel.append(controls);

  const queue = imageQueue(panel, { multiple: false, label: "Choose the photo of your paper, or drop it here" });
  const preview = document.createElement("canvas");
  preview.className = "preview";
  preview.style.marginTop = "14px";
  preview.hidden = true;
  panel.append(preview);

  function steps() {
    if (strength.value === "clean") return [(pixels) => scanLook(pixels, { level: Number(level.value) })];
    if (strength.value === "colour") return [(pixels) => scanLook(pixels, { level: Number(level.value), keepColour: keepColour.checked || true })];
    return [
      (pixels) => autoLevels(toGrayscale(pixels), 0.4),
      (pixels) => sharpen(pixels, 0.4),
      (pixels) => adjust(pixels, { contrast: 12 }),
    ];
  }

  function redraw() {
    const entry = queue.entries[0];
    if (!entry) return;
    const canvas = applyPipeline(previewCanvas(entry.image, 900), steps());
    preview.width = canvas.width;
    preview.height = canvas.height;
    preview.hidden = false;
    preview.getContext("2d").drawImage(canvas, 0, 0);
  }

  level.addEventListener("input", () => {
    levelLabel.textContent = level.value;
    redraw();
  });
  [strength, keepColour].forEach((node) => node.addEventListener("change", redraw));

  const actions = document.createElement("div");
  actions.className = "row";
  actions.style.marginTop = "14px";
  actions.append(
    button("Preview", redraw, "ghost"),
    button("Download JPG", async () => {
      const entry = queue.entries[0];
      if (!entry) return setStatus(queue.status, "Add a photo first.", "bad");
      const canvas = applyPipeline(renderInto(entry.image, entry.width, entry.height, "stretch"), steps());
      download(await canvasToBlob(canvas, "image/jpeg", 0.92), outputName(entry.file.name, { suffix: "-scan", ext: "jpg" }));
      setStatus(queue.status, "Scan saved as JPG.", "ok");
    }),
    button("Download PDF", async () => {
      const entry = queue.entries[0];
      if (!entry) return setStatus(queue.status, "Add a photo first.", "bad");
      const canvas = applyPipeline(renderInto(entry.image, entry.width, entry.height, "stretch"), steps());
      const blob = await canvasToBlob(canvas, "image/jpeg", 0.9);
      const bytes = buildPdf({
        pages: [{ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height }],
        pageSize: "a4",
        margin: 24,
        title: outputName(entry.file.name, {}),
      });
      download(new Blob([bytes], { type: "application/pdf" }), outputName(entry.file.name, { suffix: "-scan", ext: "pdf" }));
      setStatus(queue.status, `PDF ready, ${humanBytes(bytes.length)}.`, "ok");
    }),
  );
  panel.append(actions);
};

const ENHANCE_PRESETS = {
  old: { label: "Old family photo", sharpen: 55, denoise: 1, brightness: 8, contrast: 22, saturation: 18, warmth: 12 },
  blurry: { label: "Blurry phone photo", sharpen: 85, denoise: 0, brightness: 2, contrast: 12, saturation: 6, warmth: 0 },
  dark: { label: "Dark indoor shot", sharpen: 40, denoise: 1, brightness: 26, contrast: 10, saturation: 10, warmth: 8 },
  washed: { label: "Washed out, flat", sharpen: 35, denoise: 0, brightness: -4, contrast: 28, saturation: 16, warmth: -6 },
};

TOOLS.enhance = (panel) => {
  panelHead(
    panel,
    "Enhance a photo",
    "Sharpen what is soft, clean the noise, then fix the light. Works on old, dull and blurry pictures; it cannot invent detail that was never in the file.",
  );

  const presetSelect = select(
    [{ value: "", label: "Manual" }, ...Object.entries(ENHANCE_PRESETS).map(([value, p]) => ({ value, label: p.label }))],
    "old",
  );
  const sharpenAmount = slider(0, 100, 55);
  const denoiseAmount = slider(0, 2, 1);
  const brightness = slider(-50, 50, 8);
  const contrast = slider(-50, 50, 22);
  const saturation = slider(-50, 60, 18);
  const warmth = slider(-30, 30, 12);

  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(
    field("Preset", presetSelect),
    field("Sharpen", sharpenAmount),
    field("Denoise", denoiseAmount),
    field("Brightness", brightness),
    field("Contrast", contrast),
    field("Saturation", saturation),
    field("Warmth", warmth),
  );
  panel.append(controls);

  const queue = imageQueue(panel, { multiple: false, label: "Choose the photo, or drop it here" });
  const preview = document.createElement("canvas");
  preview.className = "preview";
  preview.style.marginTop = "14px";
  preview.hidden = true;
  panel.append(preview);

  const pipeline = () => [
    (pixels) => (Number(denoiseAmount.value) > 0 ? denoise(pixels, Number(denoiseAmount.value)) : pixels),
    (pixels) => sharpen(pixels, Number(sharpenAmount.value) / 100),
    (pixels) => whiteBalance(pixels, { red: 1 + Number(warmth.value) / 100, blue: 1 - Number(warmth.value) / 100 }),
    (pixels) =>
      adjust(pixels, {
        brightness: Number(brightness.value),
        contrast: Number(contrast.value),
        saturation: Number(saturation.value),
      }),
  ];

  function redraw() {
    const entry = queue.entries[0];
    if (!entry) return;
    const canvas = applyPipeline(previewCanvas(entry.image, 900), pipeline());
    preview.width = canvas.width;
    preview.height = canvas.height;
    preview.hidden = false;
    preview.getContext("2d").drawImage(canvas, 0, 0);
  }

  presetSelect.addEventListener("change", () => {
    const preset = ENHANCE_PRESETS[presetSelect.value];
    if (!preset) return;
    sharpenAmount.value = String(preset.sharpen);
    denoiseAmount.value = String(preset.denoise);
    brightness.value = String(preset.brightness);
    contrast.value = String(preset.contrast);
    saturation.value = String(preset.saturation);
    warmth.value = String(preset.warmth);
    redraw();
  });
  [sharpenAmount, denoiseAmount, brightness, contrast, saturation, warmth].forEach((node) => {
    node.addEventListener("input", () => {
      presetSelect.value = "";
      redraw();
    });
  });

  const actions = document.createElement("div");
  actions.className = "row";
  actions.style.marginTop = "14px";
  actions.append(
    button("Preview", redraw, "ghost"),
    button("Download enhanced JPG", async () => {
      const entry = queue.entries[0];
      if (!entry) return setStatus(queue.status, "Add a photo first.", "bad");
      setStatus(queue.status, "Working at full resolution…");
      const canvas = applyPipeline(renderInto(entry.image, entry.width, entry.height, "stretch"), pipeline());
      download(await canvasToBlob(canvas, "image/jpeg", 0.94), outputName(entry.file.name, { suffix: "-enhanced", ext: "jpg" }));
      setStatus(queue.status, `Enhanced ${entry.width}x${entry.height} saved.`, "ok");
    }),
  );
  panel.append(actions);
};

/* ------------------------------------------------------------- PDF pages */

const PDFJS_VERSION = "4.0.379";

async function loadPdfJs() {
  if (globalThis.pdfjsLib) return globalThis.pdfjsLib;
  const base = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build`;
  const lib = await import(`${base}/pdf.min.mjs`);
  lib.GlobalWorkerOptions.workerSrc = `${base}/pdf.worker.min.mjs`;
  globalThis.pdfjsLib = lib;
  return lib;
}

TOOLS["pdf-to-image"] = (panel) => {
  panelHead(panel, "PDF to image", "Every page becomes a picture you can paste into WhatsApp, a slide or a listing.");

  const range = select(
    [{ value: "all", label: "All pages" }, { value: "first", label: "First page only" }, { value: "range", label: "Page range" }],
    "all",
  );
  const from = numberInput(1, 1, 9999);
  const to = numberInput(3, 1, 9999);
  const scale = select([{ value: "1", label: "1x" }, { value: "2", label: "2x sharper" }, { value: "3", label: "3x print" }], "2");
  const format = select(
    [{ value: "image/png", label: "PNG" }, { value: "image/jpeg", label: "JPG" }],
    "image/png",
  );

  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Pages", range), field("From", from), field("To", to), field("Resolution", scale), field("Format", format));
  panel.append(controls);

  const status = document.createElement("p");
  status.className = "status";
  const zone = dropZone(async (files) => {
    run.disabled = false;
    pending = files[0];
    setStatus(status, `${files[0].name} selected.`);
  }, { accept: "application/pdf", multiple: false, label: "Choose a PDF, or drop it here" });
  panel.append(zone, status);
  let pending = null;

  const run = button("Export pages", async () => {
    if (!pending) return setStatus(status, "Choose a PDF first.", "bad");
    setStatus(status, "Loading the PDF engine…");
    try {
      const pdfjs = await loadPdfJs();
      const data = new Uint8Array(await pending.arrayBuffer());
      const doc = await pdfjs.getDocument({ data }).promise;
      const pages = [];
      if (range.value === "first") pages.push(1);
      else if (range.value === "range") {
        const start = Math.max(1, Number(from.value) || 1);
        const end = Math.min(doc.numPages, Number(to.value) || start);
        for (let page = start; page <= end; page += 1) pages.push(page);
      } else {
        for (let page = 1; page <= doc.numPages; page += 1) pages.push(page);
      }
      const ext = format.value === "image/png" ? "png" : "jpg";
      for (const pageNumber of pages) {
        setStatus(status, `Rendering page ${pageNumber} of ${doc.numPages}…`);
        const page = await doc.getPage(pageNumber);
        const viewport = page.getViewport({ scale: Number(scale.value) });
        const canvas = toCanvas(viewport.width, viewport.height);
        await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
        const blob = await canvasToBlob(canvas, format.value, 0.92);
        download(blob, outputName(pending.name, { suffix: `-p${pageNumber}`, ext }));
      }
      setStatus(status, `${pages.length} page(s) exported.`, "ok");
    } catch (error) {
      setStatus(status, `Could not read that PDF: ${error.message}. This tool needs an internet connection the first time.`, "bad");
    }
  });
  run.disabled = true;
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

/* ---------------------------------------------------------------- video */

const VIDEO_CONTAINERS = [
  { value: "video/webm;codecs=vp9,opus", label: "WebM (VP9)", ext: "webm" },
  { value: "video/webm;codecs=vp8,opus", label: "WebM (VP8, faster)", ext: "webm" },
  { value: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", label: "MP4 (H.264)", ext: "mp4" },
];

function supportedContainers() {
  const canRecord = typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function";
  if (!canRecord) return [];
  return VIDEO_CONTAINERS.filter((item) => MediaRecorder.isTypeSupported(item.value));
}

function readVideo(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.playsInline = true;
    video.onloadedmetadata = () => resolve(video);
    video.onerror = () => reject(new Error("That video cannot be read by this browser."));
    video.src = URL.createObjectURL(file);
  });
}

/**
 * Re-encode with the browser's own encoder: draw each frame into a canvas,
 * record the canvas stream, and keep the original audio track when the browser
 * exposes one.
 */
async function encodeVideo(video, file, { width, height, fps, mime, bitrate, onProgress }) {
  const canvas = toCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const stream = canvas.captureStream(fps);
  try {
    const audio = video.captureStream ? video.captureStream() : video.mozCaptureStream ? video.mozCaptureStream() : null;
    if (audio) for (const track of audio.getAudioTracks()) stream.addTrack(track);
  } catch {
    /* video only: the browser refused to expose the audio track */
  }

  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: bitrate,
    audioBitsPerSecond: 128000,
  });
  const chunks = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size) chunks.push(event.data);
  };
  const finished = new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime.split(";")[0] }));
  });

  video.currentTime = 0;
  recorder.start(500);
  try {
    await video.play();
  } catch {
    video.muted = true;
    await video.play();
  }

  let running = true;
  const draw = () => {
    if (!running) return;
    const placed = fitSize(video.videoWidth, video.videoHeight, canvas.width, canvas.height, "cover");
    ctx.drawImage(video, placed.x, placed.y, placed.width, placed.height);
    onProgress && onProgress(video.currentTime / (video.duration || 1));
    requestAnimationFrame(draw);
  };
  draw();

  await new Promise((resolve) => {
    video.onended = resolve;
  });
  running = false;
  recorder.stop();
  const blob = await finished;
  URL.revokeObjectURL(video.src);
  return blob;
}

function videoProgressBar(panel) {
  const bar = document.createElement("progress");
  bar.max = 100;
  bar.value = 0;
  bar.style.width = "100%";
  bar.hidden = true;
  panel.append(bar);
  return bar;
}

TOOLS["video-convert"] = (panel) => {
  const containers = supportedContainers();
  panelHead(
    panel,
    "Convert video",
    containers.length
      ? "The browser re-encodes the clip, so a one-minute video takes about a minute. Keep the tab open."
      : "This browser cannot record video. Chrome, Edge, Firefox or Safari 16 and newer can.",
  );
  if (!containers.length) return;

  const container = select(containers.map((c) => ({ value: c.value, label: c.label })), containers[0].value);
  const resolution = select(
    [
      { value: "keep", label: "Keep the original size" },
      { value: "720", label: "720p" },
      { value: "1080", label: "1080p" },
      { value: "square", label: "Square 1080" },
      { value: "vertical", label: "Vertical 1080x1920" },
    ],
    "720",
  );
  const quality = slider(30, 90, 55);
  const qualityLabel = document.createElement("span");
  qualityLabel.className = "status";
  qualityLabel.textContent = "55";

  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Output", container), field("Size", resolution), field("Quality", quality), qualityLabel);
  panel.append(controls);
  quality.addEventListener("input", () => {
    qualityLabel.textContent = quality.value;
  });

  const status = document.createElement("p");
  status.className = "status";
  let picked = null;
  let meta = null;
  const zone = dropZone(async (files) => {
    picked = files[0];
    try {
      meta = await readVideo(picked);
      setStatus(
        status,
        `${picked.name} · ${meta.videoWidth}x${meta.videoHeight} · ${Math.round(meta.duration)}s · ${humanBytes(picked.size)}`,
      );
    } catch (error) {
      setStatus(status, error.message, "bad");
    }
  }, { accept: "video/*", multiple: false, label: "Choose a video, or drop it here" });
  panel.append(zone, status);
  const bar = videoProgressBar(panel);

  const run = button("Convert and download", async () => {
    if (!picked || !meta) return setStatus(status, "Choose a video first.", "bad");
    if (meta.duration > 300) return setStatus(status, "Keep clips under 5 minutes on this page, or split them first.", "bad");
    const target = resolutionFor(resolution.value, meta.videoWidth, meta.videoHeight);
    const chosen = containers.find((c) => c.value === container.value);
    const bitrate = Math.round(estimateVideoBytes({ width: target.width, height: target.height, fps: 30, quality: Number(quality.value) / 100, seconds: meta.duration }) * 8 / meta.duration);
    setStatus(status, `Encoding at ${Math.round(bitrate / 1000)} kbps. Keep this tab in front.`);
    bar.hidden = false;
    try {
      const blob = await encodeVideo(meta, picked, {
        width: target.width,
        height: target.height,
        fps: 30,
        mime: chosen.value,
        bitrate,
        onProgress: (ratio) => {
          bar.value = Math.min(100, Math.round(ratio * 100));
        },
      });
      bar.value = 100;
      download(blob, outputName(picked.name, { suffix: `-${target.width}x${target.height}`, ext: chosen.ext }));
      setStatus(
        status,
        `Done: ${humanBytes(picked.size)} → ${humanBytes(blob.size)} (${target.width}x${target.height}, ${chosen.label}).`,
        "ok",
      );
    } catch (error) {
      setStatus(status, `Encoding failed: ${error.message}`, "bad");
    }
  });
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

function resolutionFor(choice, width, height) {
  if (choice === "keep") {
    const cap = capLongEdge(width, height, 1920);
    return { width: even(cap.width), height: even(cap.height) };
  }
  if (choice === "square") return { width: 1080, height: 1080 };
  if (choice === "vertical") return { width: 1080, height: 1920 };
  const target = fitSize(width, height, Number(choice) === 720 ? 1280 : 1920, Number(choice) === 720 ? 720 : 1080, "contain");
  return { width: even(target.width), height: even(target.height) };
}

/** H.264 and VP9 both want even dimensions. */
function even(value) {
  const rounded = Math.round(value);
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

TOOLS["reel-compress"] = (panel) => {
  const containers = supportedContainers();
  panelHead(
    panel,
    "Reel and Shorts compressor",
    containers.length
      ? "Set the size you can upload in one go. The studio works out the bitrate from the clip length and shrinks the picture to fit."
      : "This browser cannot record video, so this tool stays closed. Try Chrome or Edge.",
  );
  if (!containers.length) return;

  const presetSelect = select(VIDEO_PRESETS.map((p) => ({ value: p.id, label: p.label })), "reel");
  const targetSize = numberInput(8, 1, 200);
  const status = document.createElement("p");
  status.className = "status";

  const controls = document.createElement("div");
  controls.className = "row";
  controls.style.margin = "14px 0 0";
  controls.append(field("Frame", presetSelect), field("Target size (MB)", targetSize));
  panel.append(controls);

  let picked = null;
  let meta = null;
  const zone = dropZone(async (files) => {
    picked = files[0];
    try {
      meta = await readVideo(picked);
      const preset = VIDEO_PRESETS.find((p) => p.id === presetSelect.value);
      const bitrate = bitrateForTarget(mb(Number(targetSize.value)), meta.duration);
      setStatus(
        status,
        `${picked.name} · ${Math.round(meta.duration)}s · ${humanBytes(picked.size)}. About ${Math.round(
          bitrate / 1000,
        )} kbps for ${targetSize.value} MB.`,
      );
    } catch (error) {
      setStatus(status, error.message, "bad");
    }
  }, { accept: "video/*", multiple: false, label: "Choose the Reel or Short, or drop it here" });
  panel.append(zone, status);
  const bar = videoProgressBar(panel);

  presetSelect.addEventListener("change", () => {
    if (meta) setStatus(status, `Frame: ${VIDEO_PRESETS.find((p) => p.id === presetSelect.value).label}.`);
  });

  const run = button("Compress to target size", async () => {
    if (!picked || !meta) return setStatus(status, "Choose a video first.", "bad");
    if (meta.duration > 300) return setStatus(status, "Keep clips under 5 minutes here.", "bad");
    const preset = VIDEO_PRESETS.find((p) => p.id === presetSelect.value);
    const bitrate = bitrateForTarget(mb(Number(targetSize.value)), meta.duration);
    const chosen = containers[0];
    setStatus(status, `Encoding ${preset.width}x${preset.height} at ${Math.round(bitrate / 1000)} kbps.`);
    bar.hidden = false;
    try {
      const blob = await encodeVideo(meta, picked, {
        width: preset.width,
        height: preset.height,
        fps: preset.fps,
        mime: chosen.value,
        bitrate,
        onProgress: (ratio) => {
          bar.value = Math.min(100, Math.round(ratio * 100));
        },
      });
      bar.value = 100;
      download(blob, outputName(picked.name, { suffix: `-${preset.width}x${preset.height}`, ext: chosen.ext }));
      const under = blob.size <= mb(Number(targetSize.value));
      setStatus(
        status,
        `${humanBytes(picked.size)} → ${humanBytes(blob.size)}${under ? " — inside your target." : " — still over target, try a smaller size or a shorter clip."}`,
        under ? "ok" : "bad",
      );
    } catch (error) {
      setStatus(status, `Encoding failed: ${error.message}`, "bad");
    }
  });
  const row = document.createElement("div");
  row.className = "row";
  row.style.marginTop = "14px";
  row.append(run);
  panel.append(row);
};

/* -------------------------------------------------------------- bootstrap */

async function boot() {
  state.global = await loadGlobalPlan();
  state.plan = resolvePlan(DEFAULT_PLAN, state.global, planOverride());
  renderGrid();
  renderAdmin();
  const deepLink = new URLSearchParams(location.search).get("tool") || location.hash.replace("#", "");
  if (deepLink && FEATURES[deepLink]) openTool(deepLink);
}

boot();
