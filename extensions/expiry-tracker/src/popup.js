import {
  CATEGORIES,
  FREE_ITEMS,
  RECURRENCE,
  canAddItem,
  normaliseItem,
  renew,
  sortItems,
  summarise,
  toCsv,
} from "./lib/tracker.js";
import { formatDay } from "./lib/kit/dates.js";

const $ = (id) => document.getElementById(id);
const STORE = chrome.storage.local;
const ask = (type, payload = {}) =>
  new Promise((resolve) => chrome.runtime.sendMessage({ type, ...payload }, resolve));

let items = [];
let licence = null;
let editingId = null;

const pro = () => Boolean(licence && licence.entitlement === "pro");
const leadDays = () => (pro() ? 90 : 30);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function fillSelects() {
  $("category").innerHTML = CATEGORIES.map((c) => `<option>${c}</option>`).join("");
  $("recurrence").innerHTML = RECURRENCE.map(
    (r) => `<option value="${r}"${r !== "none" && !pro() ? " disabled" : ""}>${r}</option>`,
  ).join("");
}

function render() {
  const rows = sortItems(items, new Date(), leadDays());
  const counts = summarise(items, new Date(), leadDays());
  $("plan").textContent = pro() ? "Pro" : `${items.length}/${FREE_ITEMS}`;
  $("plan").className = `badge ${pro() ? "ok" : "warn"}`;
  $("summary").textContent = counts.total
    ? `${counts.overdue} overdue · ${counts.today} today · ${counts.soon} within ${leadDays()} days`
    : "Nothing tracked yet. Add your first expiry date.";
  $("csv").disabled = !pro();
  $("recurrence").querySelectorAll("option").forEach((option) => {
    if (option.value !== "none") option.disabled = !pro();
  });
  const list = $("list");
  list.replaceChildren();
  for (const { item, status } of rows) {
    const row = document.createElement("div");
    row.style.cssText = "border-bottom: 1px solid var(--line); padding: 7px 0";
    const color = status.bucket === "overdue" ? "var(--over)" : status.bucket === "soon" || status.bucket === "today" ? "var(--warn)" : "var(--muted)";
    row.innerHTML = `<div class="row between">
        <b>${escapeHtml(item.name)}</b>
        <span class="note" style="color:${color}">${escapeHtml(status.label)}</span>
      </div>
      <div class="note">${escapeHtml(item.category)} · ${escapeHtml(formatDay(item.date))}${
        item.recurrence !== "none" ? ` · ${escapeHtml(item.recurrence)}` : ""
      }</div>`;
    const actions = document.createElement("div");
    actions.className = "row";
    actions.style.marginTop = "4px";
    for (const [label, handler] of [
      ["Edit", () => startEdit(item)],
      ["Renewed", () => markRenewed(item)],
      ["Delete", () => remove(item.id)],
    ]) {
      const button = document.createElement("button");
      button.className = "ghost small";
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", handler);
      actions.append(button);
    }
    row.append(actions);
    list.append(row);
  }
}

async function persist(next) {
  items = next;
  await STORE.set({ items });
  render();
}

function startEdit(item) {
  editingId = item.id;
  $("name").value = item.name;
  $("date").value = item.date;
  $("category").value = item.category;
  $("recurrence").value = item.recurrence;
  $("note").value = item.note;
  $("cancel").hidden = false;
  $("msg").textContent = "Editing…";
  $("name").focus();
}

function reset() {
  editingId = null;
  $("name").value = "";
  $("date").value = "";
  $("note").value = "";
  $("recurrence").value = "none";
  $("cancel").hidden = true;
  $("msg").textContent = "";
}

async function add() {
  const name = $("name").value.trim();
  const date = $("date").value;
  if (!name) return ($("msg").textContent = "Give it a name.");
  if (!date) return ($("msg").textContent = "Pick the expiry date.");
  if (!editingId && !canAddItem({ items, pro: pro() })) {
    return ($("msg").textContent = `Free plan holds ${FREE_ITEMS} dates. Pro removes the cap.`);
  }
  const item = normaliseItem({
    id: editingId || undefined,
    name,
    date,
    category: $("category").value,
    recurrence: pro() ? $("recurrence").value : "none",
    note: $("note").value,
  });
  await persist(editingId ? items.map((i) => (i.id === editingId ? item : i)) : [...items, item]);
  reset();
  $("msg").textContent = "Saved.";
}

async function remove(id) {
  await persist(items.filter((item) => item.id !== id));
  if (editingId === id) reset();
}

async function markRenewed(item) {
  const next = pro() && item.recurrence !== "none" ? renew(item) : { ...item, date: "" };
  if (!next.date) {
    startEdit(item);
    $("msg").textContent = "Enter the new expiry date.";
    return;
  }
  await persist(items.map((i) => (i.id === item.id ? next : i)));
  $("msg").textContent = `Moved to ${formatDay(next.date)}.`;
}

async function refresh() {
  const state = await ask("state:get");
  if (state && state.licence) licence = state.licence;
  render();
}

$("add").addEventListener("click", add);
$("cancel").addEventListener("click", reset);
$("test").addEventListener("click", async () => {
  const res = await ask("reminders:run");
  $("msg").textContent = res && typeof res.sent === "number"
    ? res.sent
      ? `${res.sent} reminder${res.sent === 1 ? "" : "s"} sent.`
      : "Nothing due right now."
    : "Reminder check failed.";
});
$("csv").addEventListener("click", () => {
  const blob = new Blob([toCsv(items)], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `expiry-${new Date().toISOString().slice(0, 10)}.csv`;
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

(async () => {
  const stored = await STORE.get(["items"]);
  items = stored.items || [];
  fillSelects();
  await refresh();
  render();
})();
