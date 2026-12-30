function siteFromUrl(url) {
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }
  if (host === "chatgpt.com" || host === "chat.openai.com") return "chatgpt";
  if (host === "claude.ai") return "claude";
  if (host === "gemini.google.com") return "gemini";
  return null;
}

const site = siteFromUrl(location.href);
let lastSend = { text: "", at: 0 };

function composerText() {
  const nodes = document.querySelectorAll('textarea, [contenteditable="true"]');
  let text = "";
  for (const node of nodes) {
    const value = node.tagName === "TEXTAREA" ? node.value : node.innerText;
    if (value && value.trim().length > text.length) text = value;
  }
  return text.trim();
}

async function send(type, payload = {}) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ type, ...payload }, (res) => resolve(res));
    } catch {
      resolve(null);
    }
  });
}

function levelClass(fraction) {
  if (fraction >= 1) return "over";
  if (fraction >= 0.8) return "warn";
  return "ok";
}

function mountWidget() {
  if (document.getElementById("ailg-widget")) return;
  const wrap = document.createElement("div");
  wrap.id = "ailg-widget";
  wrap.innerHTML = `
    <button id="ailg-pill" type="button" title="AI Limit Guard">
      <span id="ailg-text">AI …</span>
    </button>
    <div id="ailg-panel" hidden>
      <div class="ailg-row"><strong>Today</strong><span id="ailg-total">0 messages</span></div>
      <div id="ailg-lines"></div>
      <p class="ailg-note">Counted from what you typed in this browser. Estimate only.</p>
      <button id="ailg-compact" type="button">Copy compact-chat prompt</button>
      <p id="ailg-status" class="ailg-note"></p>
    </div>`;
  document.documentElement.appendChild(wrap);

  wrap.querySelector("#ailg-pill").addEventListener("click", () => {
    const panel = wrap.querySelector("#ailg-panel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden) refresh();
  });

  wrap.querySelector("#ailg-compact").addEventListener("click", async () => {
    const res = await send("state:get");
    const prompt = (res && res.compactPrompt) || "";
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("Prompt copied. Paste it in a new chat to save tokens.");
    } catch {
      setStatus("Copy blocked. Open the extension popup and copy from there.");
    }
  });
}

function setStatus(text) {
  const el = document.getElementById("ailg-status");
  if (el) el.textContent = text;
}

function render(state) {
  if (!state || !state.perSite) return;
  const bucket = state.perSite[site];
  if (!bucket) return;
  const pill = document.getElementById("ailg-pill");
  const text = document.getElementById("ailg-text");
  pill.className = levelClass(bucket.fraction);
  text.textContent = `${bucket.messages}/${bucket.limit}`;
  pill.title = `${bucket.messages} of ${bucket.limit} messages today on ${site}`;
  const total = document.getElementById("ailg-total");
  total.textContent = `${state.total.messages} today · ~${state.total.tokens} tokens`;
  const lines = document.getElementById("ailg-lines");
  lines.innerHTML = Object.entries(state.perSite)
    .map(([k, v]) => `<div class="ailg-row"><span>${k}</span><span>${v.messages}/${v.limit}</span></div>`)
    .join("");
}

async function refresh() {
  const state = await send("state:get");
  render(state);
  if (state && state.license) {
    const lic = state.license;
    const days = lic.daysLeft ? ` · ${lic.daysLeft}d` : "";
    setStatus(`Plan: ${lic.status}${days}`);
  }
}

async function countSend() {
  const text = composerText();
  const now = Date.now();
  if (lastSend.text === text && now - lastSend.at < 1500) return;
  lastSend = { text, at: now };
  const state = await send("usage:add", { site, text });
  render(state);
}

if (site) {
  mountWidget();
  refresh();
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
      const target = event.target;
      const inComposer =
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable);
      if (!inComposer) return;
      if (event.ctrlKey || event.metaKey) return;
      setTimeout(countSend, 0);
    },
    true,
  );

  document.addEventListener(
    "click",
    (event) => {
      const el = event.target instanceof Element ? event.target.closest("button, [role='button']") : null;
      if (!el) return;
      const label = `${el.getAttribute("aria-label") || ""} ${el.dataset.testid || ""} ${el.id || ""}`.toLowerCase();
      if (!label.includes("send")) return;
      setTimeout(countSend, 0);
    },
    true,
  );

  chrome.storage.onChanged.addListener(() => refresh());
}
