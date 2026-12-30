import { FREE_BUILD } from "./lib/kit/license.js";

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
  plan.textContent = FREE_BUILD ? "Free" : state.license.status === "active" ? "Pro" : state.license.status;
  plan.className = `badge ${state.license.entitlement === "pro" ? "ok" : "warn"}`;
  if (state.license.daysLeft) {
    $("status").textContent = `${state.license.status} · ${state.license.daysLeft} day(s) left in this window`;
  }
  $("csv").disabled = !state.license.features.csvExport;
  $("csv").title = state.license.features.csvExport ? "" : "Pro feature";
}

async function boot() {
  render(await send("state:get"));
}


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
