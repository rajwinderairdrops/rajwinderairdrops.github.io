const $ = (id) => document.getElementById(id);
const SITES = ["chatgpt", "claude", "gemini"];

function send(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, ...payload }, (res) => resolve(res));
  });
}

function fill(state) {
  if (!state || !state.settings) return;
  for (const site of SITES) {
    $(`plan-${site}`).value = state.settings.plans[site] || "free";
    const custom = state.settings.customLimits[site];
    $(`limit-${site}`).value = Number.isFinite(custom) ? String(custom) : "";
  }
  $("product").value = state.settings.productId || "";
  const lic = state.license;
  $("lic-status").textContent = `${lic.status} · ${lic.entitlement}${lic.daysLeft ? ` · ${lic.daysLeft}d` : ""}`;
  $("pro-hint").style.display = lic.features.customLimits ? "none" : "inline";
}

async function boot() {
  fill(await send("state:get"));
}

$("save").addEventListener("click", async () => {
  const request = await send("state:get");
  const pro = request.license.features.customLimits;
  const plans = {};
  const customLimits = {};
  for (const site of SITES) {
    plans[site] = $(`plan-${site}`).value;
    const raw = $(`limit-${site}`).value.trim();
    if (raw) {
      if (!pro) {
        $("status").textContent = "Custom limits need Pro. Saved plans only.";
      } else {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) customLimits[site] = n;
      }
    }
  }
  const productId = $("product").value.trim();
  const saved = await send("settings:save", { settings: { plans, customLimits, productId } });
  fill(saved);
  $("status").textContent = "Settings saved.";
});

$("activate").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (!key) {
    $("status").textContent = "Paste the licence key from your Gumroad receipt.";
    return;
  }
  $("status").textContent = "Checking with Gumroad…";
  const res = await send("license:activate", { key });
  if (res && res.ok) {
    fill(res.summary);
    $("status").textContent = "Pro activated.";
  } else {
    $("status").textContent = `Not activated: ${(res && res.message) || "unknown error"}`;
  }
});

$("reset").addEventListener("click", async () => {
  await chrome.storage.local.set({ history: {} });
  $("status").textContent = "Usage history cleared.";
});

boot();
