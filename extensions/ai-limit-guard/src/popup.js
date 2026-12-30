const $ = (id) => document.getElementById(id);

function send(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, ...payload }, (res) => resolve(res));
  });
}

function badgeFor(level) {
  const span = document.createElement("span");
  span.className = `badge ${level}`;
  return span;
}

function render(state) {
  if (!state || !state.perSite) return;
  $("total").textContent = `${state.total.messages} messages · ~${state.total.tokens} tokens`;
  const sites = $("sites");
  sites.replaceChildren();
  for (const [name, data] of Object.entries(state.perSite)) {
    const row = document.createElement("div");
    row.className = "row";
    const label = document.createElement("span");
    label.textContent = name;
    const value = document.createElement("span");
    const badge = badgeFor(data.level);
    badge.textContent = `${data.messages}/${data.limit}`;
    value.append(badge);
    row.append(label, value);
    sites.append(row);
  }
  const plan = $("plan");
  plan.textContent = state.license.status === "active" ? "Pro" : state.license.status;
  plan.className = `badge ${state.license.entitlement === "pro" ? "ok" : "warn"}`;
  $("license-block").hidden = state.license.entitlement === "pro";
  if (state.license.daysLeft) {
    $("status").textContent = `${state.license.status} · ${state.license.daysLeft} day(s) left in this window`;
  }
  $("csv").disabled = !state.license.features.csvExport;
  $("csv").title = state.license.features.csvExport ? "" : "Pro feature";
}

async function boot() {
  render(await send("state:get"));
}

$("activate").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (!key) {
    $("status").textContent = "Paste the licence key from your Gumroad receipt.";
    return;
  }
  $("status").textContent = "Checking with Gumroad…";
  const res = await send("license:activate", { key });
  if (res && res.ok) {
    $("status").textContent = "Pro activated.";
    render(res.summary);
  } else {
    $("status").textContent = `Not activated: ${(res && res.message) || "unknown error"}`;
  }
});

$("csv").addEventListener("click", async () => {
  const res = await send("history:csv");
  if (!res || !res.ok) {
    $("status").textContent = "CSV export is a Pro feature.";
    return;
  }
  const url = URL.createObjectURL(new Blob([res.csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `ai-usage-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

$("compact").addEventListener("click", async () => {
  const state = await send("state:get");
  await navigator.clipboard.writeText(state.compactPrompt);
  $("status").textContent = "Copied. Paste it in a new chat to save tokens.";
});

$("options").addEventListener("click", () => chrome.runtime.openOptionsPage());

boot();
