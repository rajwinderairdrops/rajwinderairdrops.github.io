import { isDone, toCsv } from "./lib/calendar.js";
import { formatDay } from "./lib/kit/dates.js";

const $ = (id) => document.getElementById(id);
const ask = (type, payload = {}) =>
  new Promise((resolve) => chrome.runtime.sendMessage({ type, ...payload }, resolve));

let licence = null;
let done = {};
let entries = [];
let leadDays = 7;

const pro = () => Boolean(licence && licence.entitlement === "pro");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function render() {
  $("plan").textContent = pro() ? "Pro" : "Free";
  $("plan").className = `badge ${pro() ? "ok" : "warn"}`;
  $("csv").disabled = !pro();
  const pending = entries.filter((entry) => !isDone(done, entry.key));
  $("summary").textContent = pending.length
    ? `${pending.length} due in the next ${pro() ? "12 months" : "60 days"} · next: ${
        pending[0].title
      } on ${formatDay(pending[0].due)}`
    : "Nothing pending in this window.";
  const list = $("list");
  list.replaceChildren();
  let lastMonth = "";
  for (const entry of entries) {
    const month = entry.due.slice(0, 7);
    if (month !== lastMonth) {
      lastMonth = month;
      const header = document.createElement("p");
      header.className = "note";
      header.style.cssText = "margin: 8px 0 2px; text-transform: uppercase; letter-spacing: .08em";
      header.textContent = new Date(entry.due).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      list.append(header);
    }
    const row = document.createElement("label");
    row.style.cssText = "display: flex; gap: 8px; align-items: flex-start; padding: 5px 0; border-bottom: 1px solid var(--line)";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.style.cssText = "width: auto; margin-top: 3px";
    box.checked = isDone(done, entry.key);
    box.addEventListener("change", async () => {
      const res = await ask("entry:toggle", { key: entry.key });
      if (res && res.done) done = res.done;
      render();
    });
    const text = document.createElement("span");
    text.style.cssText = "flex: 1; min-width: 0";
    const urgency = entry.days <= leadDays ? "var(--warn)" : "var(--muted)";
    text.innerHTML = `<b style="${box.checked ? "text-decoration: line-through; opacity: .6" : ""}">${escapeHtml(
      entry.title,
    )}</b><br><span class="note" style="color:${urgency}">${formatDay(entry.due)}${
      entry.shifted ? " (moved off a weekend)" : ""
    } · ${entry.days === 0 ? "today" : `in ${entry.days} day${entry.days === 1 ? "" : "s"}`} · ${escapeHtml(entry.note)}</span>`;
    row.append(box, text);
    list.append(row);
  }
}

async function refresh() {
  const state = await ask("state:get");
  if (!state || state.error) return;
  licence = state.licence;
  done = state.done || {};
  entries = state.entries || [];
  leadDays = state.leadDays;
  render();
}

$("test").addEventListener("click", async () => {
  const res = await ask("reminders:run");
  $("summary").textContent = res && typeof res.sent === "number"
    ? res.sent
      ? `${res.sent} reminder${res.sent === 1 ? "" : "s"} sent.`
      : "Nothing due inside the reminder window."
    : "Reminder check failed.";
});
$("csv").addEventListener("click", () => {
  const blob = new Blob([toCsv(entries, done)], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `compliance-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
});
$("activate").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (!key) return ($("licence-msg").textContent = "Paste the key from your receipt.");
  $("licence-msg").textContent = "Checking…";
  const res = await ask("license:activate", { key });
  $("licence-msg").textContent = res && res.ok ? "Pro activated." : `Not accepted: ${(res && res.message) || "error"}`;
  if (res && res.ok) refresh();
});

refresh();
