const { FREE_SNIPPETS, canAddSnippet, normaliseSnippet, parseImport, searchSnippets, serialise } =
  globalThis.HSExpand;
const $ = (id) => document.getElementById(id);
const STORE = chrome.storage.local;

let snippets = [];
let editingId = null;
let licence = null;
let query = "";

const ask = (type, payload = {}) =>
  new Promise((resolve) => chrome.runtime.sendMessage({ type, ...payload }, resolve));
const pro = () => Boolean(licence && licence.entitlement === "pro");

async function saveAll(next) {
  snippets = next;
  await STORE.set({ snippets });
  render();
}

function render() {
  const list = $("list");
  const rows = searchSnippets(snippets, query);
  $("plan").textContent = pro() ? "Pro" : `${snippets.length}/${FREE_SNIPPETS}`;
  $("plan").className = `badge ${pro() ? "ok" : "warn"}`;
  $("import").disabled = !pro();
  $("export").disabled = !pro();
  list.replaceChildren();
  if (!rows.length) {
    list.innerHTML = '<p class="note">No snippets yet. Add your address, a payment reminder, a Hinglish reply.</p>';
    return;
  }
  for (const snippet of rows) {
    const row = document.createElement("div");
    row.className = "row between";
    row.style.cssText = "border-bottom: 1px solid var(--line); padding: 6px 0; gap: 8px; align-items: flex-start";
    const left = document.createElement("div");
    left.style.cssText = "min-width: 0";
    left.innerHTML = `<b>${escapeHtml(snippet.trigger)}</b><br><span class="note">${escapeHtml(
      snippet.body.length > 70 ? `${snippet.body.slice(0, 70)}…` : snippet.body,
    )}</span>`;
    const actions = document.createElement("div");
    actions.style.cssText = "display: flex; gap: 4px; flex: 0 0 auto";
    const edit = document.createElement("button");
    edit.className = "ghost small";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => startEdit(snippet));
    const del = document.createElement("button");
    del.className = "ghost small";
    del.textContent = "×";
    del.title = "Delete";
    del.addEventListener("click", () => saveAll(snippets.filter((s) => s.id !== snippet.id)));
    actions.append(edit, del);
    row.append(left, actions);
    list.append(row);
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function startEdit(snippet) {
  editingId = snippet.id;
  $("trigger").value = snippet.trigger;
  $("body").value = snippet.body;
  $("cancel").hidden = false;
  $("msg").textContent = "Editing…";
  $("trigger").focus();
}

function reset() {
  editingId = null;
  $("trigger").value = "";
  $("body").value = "";
  $("cancel").hidden = true;
  $("msg").textContent = "";
}

async function save() {
  const trigger = $("trigger").value.trim();
  const body = $("body").value;
  if (!trigger) return ($("msg").textContent = "Trigger is required.");
  if (!body.trim()) return ($("msg").textContent = "Replacement text is required.");
  const candidate = normaliseSnippet({ id: editingId || undefined, trigger, body });
  const clash = snippets.find(
    (s) => s.trigger.toLowerCase() === candidate.trigger.toLowerCase() && s.id !== candidate.id,
  );
  if (clash) return ($("msg").textContent = `${candidate.trigger} already exists.`);
  if (!editingId && !canAddSnippet({ snippets, pro: pro() })) {
    return ($("msg").textContent = `Free plan holds ${FREE_SNIPPETS} snippets. Pro removes the cap.`);
  }
  const next = editingId
    ? snippets.map((s) => (s.id === editingId ? { ...candidate, id: editingId, updatedAt: new Date().toISOString() } : s))
    : [...snippets, { ...candidate, updatedAt: new Date().toISOString() }];
  await saveAll(next);
  reset();
  $("msg").textContent = "Saved.";
}

async function refresh() {
  const state = await ask("state:get");
  licence = state && state.licence ? state.licence : null;
  render();
}

$("save").addEventListener("click", save);
$("cancel").addEventListener("click", reset);
$("search").addEventListener("input", (event) => {
  query = event.target.value;
  render();
});
$("import").addEventListener("click", async () => {
  const incoming = parseImport($("io").value);
  if (!incoming.length) return ($("msg").textContent = "Nothing to import.");
  const byTrigger = new Map(snippets.map((s) => [s.trigger.toLowerCase(), s]));
  for (const snippet of incoming) byTrigger.set(snippet.trigger.toLowerCase(), snippet);
  await saveAll([...byTrigger.values()]);
  $("msg").textContent = `Imported ${incoming.length}.`;
});
$("export").addEventListener("click", () => {
  $("io").value = serialise(snippets);
  $("msg").textContent = "Export written above.";
});
$("activate").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (!key) return ($("licence-msg").textContent = "Paste the key from your receipt.");
  $("licence-msg").textContent = "Checking…";
  const res = await ask("license:activate", { key });
  $("licence-msg").textContent = res && res.ok ? "Pro activated." : `Not accepted: ${(res && res.message) || "error"}`;
  if (res && res.ok) refresh();
});

STORE.get(["snippets"]).then((stored) => {
  snippets = Array.isArray(stored.snippets) ? stored.snippets : [];
  refresh();
});
