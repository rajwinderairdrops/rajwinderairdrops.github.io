import {
  amountInWords,
  canCreateDocument,
  computeTotals,
  documentsThisMonth,
  escapeHtml,
  GST_RATES,
  money,
  MONTHLY_FREE_DOCUMENTS,
  nextDocumentNumber,
  STATES,
  upiLink,
} from "./lib/invoice.js";

const $ = (id) => document.getElementById(id);
const STORE = chrome.storage.local;
let documents = [];
let licence = null;
let editingId = null;

function ask(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, ...payload }, (res) => resolve(res));
  });
}

function fillStates() {
  for (const select of [$("biz-state"), $("cli-state")]) {
    select.innerHTML = Object.entries(STATES)
      .map(([code, name]) => `<option value="${code}">${escapeHtml(`${code} — ${name}`)}</option>`)
      .join("");
  }
  $("biz-state").value = "07";
  $("cli-state").value = "07";
}

function itemRow(item = { description: "", qty: 1, rate: 0, gst: 18 }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input class="i-desc" value="${escapeHtml(item.description)}" placeholder="Design work, October" /></td>
    <td style="width:70px"><input class="i-qty" type="number" min="0" step="0.01" value="${item.qty}" /></td>
    <td style="width:100px"><input class="i-rate" type="number" min="0" step="0.01" value="${item.rate}" /></td>
    <td style="width:90px"><select class="i-gst">${GST_RATES.map(
      (rate) => `<option value="${rate}"${rate === item.gst ? " selected" : ""}>${rate}%</option>`,
    ).join("")}</select></td>
    <td class="num i-amount">₹0.00</td>
    <td style="width:34px"><button class="ghost small i-del" type="button" title="Remove">×</button></td>`;
  tr.querySelector(".i-del").addEventListener("click", () => {
    tr.remove();
    if (!$("items").children.length) $("items").append(itemRow());
    render();
  });
  tr.querySelectorAll("input, select").forEach((field) => field.addEventListener("input", render));
  return tr;
}

function readItems() {
  return [...$("items").querySelectorAll("tr")].map((tr) => ({
    description: tr.querySelector(".i-desc").value.trim(),
    qty: Number(tr.querySelector(".i-qty").value) || 0,
    rate: Number(tr.querySelector(".i-rate").value) || 0,
    gst: Number(tr.querySelector(".i-gst").value) || 0,
  }));
}

function readForm() {
  return {
    id: editingId,
    type: $("type").value,
    number: $("number").value.trim(),
    date: $("date").value,
    business: {
      name: $("biz-name").value.trim(),
      gstin: $("biz-gstin").value.trim().toUpperCase(),
      state: $("biz-state").value,
      address: $("biz-address").value.trim(),
      phone: $("biz-phone").value.trim(),
      email: $("biz-email").value.trim(),
      upi: $("biz-upi").value.trim(),
    },
    client: {
      name: $("cli-name").value.trim(),
      gstin: $("cli-gstin").value.trim().toUpperCase(),
      state: $("cli-state").value,
      address: $("cli-address").value.trim(),
    },
    items: readItems().filter((i) => i.description || i.qty * i.rate > 0),
    notes: $("notes").value.trim(),
  };
}

function totalsFor(doc) {
  return computeTotals(doc.items, { interState: doc.business.state !== doc.client.state, roundOff: true });
}

function lineAmounts() {
  const doc = readForm();
  const totals = totalsFor(doc);
  const rows = [...$("items").querySelectorAll("tr")];
  rows.forEach((tr, index) => {
    const line = totals.lines[index];
    tr.querySelector(".i-amount").textContent = line ? money(line.total) : "₹0.00";
  });
  return totals;
}

function renderPreview(doc, totals) {
  const isQuote = doc.type === "quote";
  const title = isQuote ? "Quotation" : "Tax invoice";
  const rows = doc.items
    .map((item, index) => {
      const line = totals.lines[index];
      return `<tr><td>${escapeHtml(item.description || "—")}</td>
        <td class="num">${line.qty}</td><td class="num">${money(line.rate)}</td>
        <td class="num">${line.gst}%</td><td class="num">${money(line.total)}</td></tr>`;
    })
    .join("");
  const taxLines = totals.interState
    ? `<div><span>IGST</span><span>${money(totals.igst)}</span></div>`
    : `<div><span>CGST</span><span>${money(totals.cgst)}</span></div>
       <div><span>SGST</span><span>${money(totals.sgst)}</span></div>`;
  const upi = doc.business.upi
    ? `<p class="muted">Pay by UPI: <b>${escapeHtml(doc.business.upi)}</b> · ${escapeHtml(
        upiLink({ upiId: doc.business.upi, name: doc.business.name || "Business", amount: totals.grand, note: doc.number }),
      )}</p>`
    : "";

  $("doc").innerHTML = `
    <h3>${escapeHtml(doc.business.name || "Your business")}</h3>
    <p class="muted">${escapeHtml(doc.business.address || "")}<br>
      ${doc.business.gstin ? `GSTIN: ${escapeHtml(doc.business.gstin)}<br>` : ""}
      ${escapeHtml([doc.business.phone, doc.business.email].filter(Boolean).join(" · "))}</p>
    <h3 style="margin-top:18px">${title}</h3>
    <p class="muted">${escapeHtml(doc.number || "—")} · ${escapeHtml(doc.date || "")}</p>
    <p><b>Bill to</b><br>${escapeHtml(doc.client.name || "—")}<br>
      <span class="muted">${escapeHtml(doc.client.address || "")}${
        doc.client.gstin ? `<br>GSTIN: ${escapeHtml(doc.client.gstin)}` : ""
      }</span></p>
    <table><thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Rate</th>
      <th class="num">GST</th><th class="num">Amount</th></tr></thead><tbody>${rows || "<tr><td colspan=5>No items yet</td></tr>"}</tbody></table>
    <div class="totals">
      <div><span>Taxable value</span><span>${money(totals.taxable)}</span></div>
      ${taxLines}
      ${totals.roundOff ? `<div><span>Round off</span><span>${money(totals.roundOff)}</span></div>` : ""}
      <div class="grand"><span>${isQuote ? "Quote total" : "Total"}</span><span>${money(totals.grand)}</span></div>
    </div>
    <p class="words">${escapeHtml(amountInWords(totals.grand))}</p>
    ${doc.notes ? `<p class="muted">${escapeHtml(doc.notes)}</p>` : ""}
    ${upi}
    <p class="muted" style="margin-top:16px">${
      isQuote ? "This is a quotation, not a tax invoice." : "Computer generated invoice."
    }</p>`;
}

function render() {
  const doc = readForm();
  const totals = lineAmounts();
  renderPreview(doc, totals);
  const pro = Boolean(licence && licence.entitlement === "pro");
  const used = documentsThisMonth(documents);
  $("plan").textContent = pro ? "Pro" : `${used}/${MONTHLY_FREE_DOCUMENTS} this month`;
  $("plan").className = `badge ${pro ? "ok" : "warn"}`;
  $("csv").disabled = !pro;
  $("type").querySelector('option[value="quote"]').disabled = !pro && !editingId;
  if (!pro && $("type").value === "quote" && !editingId) $("type").value = "invoice";
}

async function persist(nextDocuments) {
  documents = nextDocuments;
  await STORE.set({ documents });
  renderSaved();
}

async function save() {
  const doc = readForm();
  if (!doc.business.name) return setStatus("Add your business name first.");
  if (!doc.items.length) return setStatus("Add at least one item.");
  const pro = Boolean(licence && licence.entitlement === "pro");
  if (!editingId && !canCreateDocument({ documents, pro })) {
    return setStatus(`Free plan allows ${MONTHLY_FREE_DOCUMENTS} documents a month. Pro removes the cap.`);
  }
  const record = { ...doc, id: editingId || crypto.randomUUID(), savedAt: new Date().toISOString() };
  const next = editingId
    ? documents.map((d) => (d.id === editingId ? record : d))
    : [record, ...documents];
  editingId = record.id;
  await persist(next);
  await STORE.set({ profile: doc.business });
  setStatus(`Saved ${record.number}.`);
  render();
}

function setStatus(text) {
  $("status").textContent = text;
}

function renderSaved() {
  const list = $("saved-list");
  if (!documents.length) {
    list.innerHTML = '<p class="note">Nothing saved yet. Fill the form and press Save.</p>';
    return;
  }
  list.replaceChildren();
  for (const doc of documents.slice(0, 40)) {
    const row = document.createElement("div");
    row.className = "row between";
    row.style.borderBottom = "1px solid var(--line)";
    row.innerHTML = `<span>${escapeHtml(doc.number)} · ${escapeHtml(doc.client.name || "—")} · ${
      doc.type === "quote" ? "quote" : "invoice"
    } · ${escapeHtml(doc.date || "")}</span>`;
    const actions = document.createElement("span");
    const open = document.createElement("button");
    open.className = "ghost small";
    open.textContent = "Open";
    open.addEventListener("click", () => loadDocument(doc));
    const del = document.createElement("button");
    del.className = "ghost small";
    del.textContent = "Delete";
    del.addEventListener("click", async () => {
      await persist(documents.filter((d) => d.id !== doc.id));
      if (editingId === doc.id) newDocument();
    });
    actions.append(open, del);
    row.append(actions);
    list.append(row);
  }
}

function loadDocument(doc) {
  editingId = doc.id;
  $("type").value = doc.type;
  $("number").value = doc.number;
  $("date").value = doc.date;
  const b = doc.business || {};
  $("biz-name").value = b.name || "";
  $("biz-gstin").value = b.gstin || "";
  $("biz-state").value = b.state || "07";
  $("biz-address").value = b.address || "";
  $("biz-phone").value = b.phone || "";
  $("biz-email").value = b.email || "";
  $("biz-upi").value = b.upi || "";
  const c = doc.client || {};
  $("cli-name").value = c.name || "";
  $("cli-gstin").value = c.gstin || "";
  $("cli-state").value = c.state || "07";
  $("cli-address").value = c.address || "";
  $("notes").value = doc.notes || "";
  $("items").replaceChildren(...(doc.items || []).map((item) => itemRow(item)));
  if (!$("items").children.length) $("items").append(itemRow());
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function newDocument() {
  editingId = null;
  $("type").value = "invoice";
  $("number").value = nextDocumentNumber(documents.map((d) => d.number), "INV");
  $("date").value = new Date().toISOString().slice(0, 10);
  $("cli-name").value = "";
  $("cli-gstin").value = "";
  $("cli-address").value = "";
  $("notes").value = "";
  $("items").replaceChildren(itemRow());
  setStatus("");
  render();
}

function csv() {
  const header = ["number", "type", "date", "client", "taxable", "tax", "total"];
  const rows = documents.map((doc) => {
    const totals = computeTotals(doc.items, { interState: doc.business.state !== doc.client.state });
    return [doc.number, doc.type, doc.date, doc.client.name, totals.taxable, totals.tax, totals.grand]
      .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
      .join(",");
  });
  const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `invoices-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function boot() {
  fillStates();
  const stored = await STORE.get(["documents", "profile"]);
  documents = stored.documents || [];
  const state = await ask("state:get");
  licence = state.licence;
  if (stored.profile) {
    $("biz-name").value = stored.profile.name || "";
    $("biz-gstin").value = stored.profile.gstin || "";
    $("biz-state").value = stored.profile.state || "07";
    $("biz-address").value = stored.profile.address || "";
    $("biz-phone").value = stored.profile.phone || "";
    $("biz-email").value = stored.profile.email || "";
    $("biz-upi").value = stored.profile.upi || "";
  }
  $("items").replaceChildren(itemRow());
  newDocument();
  renderSaved();
}

$("add-item").addEventListener("click", () => {
  $("items").append(itemRow());
  render();
});
$("save").addEventListener("click", save);
$("new").addEventListener("click", newDocument);
$("print").addEventListener("click", () => window.print());
$("csv").addEventListener("click", csv);
["type", "number", "date", "biz-name", "biz-gstin", "biz-state", "biz-address", "biz-phone",
  "biz-email", "biz-upi", "cli-name", "cli-gstin", "cli-state", "cli-address", "notes"].forEach((id) => {
  $(id).addEventListener("input", render);
  $(id).addEventListener("change", render);
});

boot();
