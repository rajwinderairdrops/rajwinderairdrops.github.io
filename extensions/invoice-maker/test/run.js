import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  amountInWords,
  canCreateDocument,
  computeTotals,
  documentsThisMonth,
  escapeHtml,
  gstinLooksValid,
  money,
  nextDocumentNumber,
  stateCodeOf,
  upiLink,
} from "../src/lib/invoice.js";

let checks = 0;
function check(name, fn) {
  fn();
  checks += 1;
  console.log(`ok ${name}`);
}

const items = [
  { description: "Design work", qty: 2, rate: 5000, gst: 18 },
  { description: "Hosting", qty: 1, rate: 1200, gst: 12 },
];

check("money groups in the Indian pattern", () => {
  assert.equal(money(0), "₹0.00");
  assert.equal(money(1234.5), "₹1,234.50");
  assert.equal(money(100000), "₹1,00,000.00");
  assert.equal(money(12345678.9), "₹1,23,45,678.90");
  assert.equal(money(-50), "-₹50.00");
});

check("intra-state splits tax into CGST and SGST", () => {
  const t = computeTotals(items, { interState: false });
  assert.equal(t.taxable, 11200);
  assert.equal(t.lines[0].taxable, 10000);
  assert.equal(t.lines[0].cgst, 900);
  assert.equal(t.lines[0].sgst, 900);
  assert.equal(t.lines[0].igst, 0);
  assert.equal(t.lines[1].tax, 144);
  assert.equal(t.cgst, 972);
  assert.equal(t.sgst, 972);
  assert.equal(t.igst, 0);
  assert.equal(t.beforeRound, 13144);
  assert.equal(t.grand, 13144);
  assert.equal(t.roundOff, 0);
});

check("inter-state charges IGST and no CGST", () => {
  const t = computeTotals(items, { interState: true });
  assert.equal(t.igst, 1944);
  assert.equal(t.cgst, 0);
  assert.equal(t.sgst, 0);
  assert.equal(t.grand, 13144);
});

check("round off is shown as its own line", () => {
  const t = computeTotals([{ description: "Odd", qty: 1, rate: 999.4, gst: 18 }], { interState: false });
  assert.equal(t.lines[0].total, 1179.3, "line total sums the printed tax components");
  assert.equal(t.beforeRound, 1179.3);
  assert.equal(t.grand, 1179);
  assert.equal(t.roundOff, -0.3);
});

check("zero-gst items add no tax", () => {
  const t = computeTotals([{ description: "Exempt", qty: 3, rate: 100, gst: 0 }]);
  assert.equal(t.tax, 0);
  assert.equal(t.grand, 300);
});

check("amount in words follows the crore-lakh system", () => {
  assert.equal(amountInWords(0), "zero rupees only");
  assert.equal(amountInWords(1), "one rupee only");
  assert.equal(amountInWords(15), "fifteen rupees only");
  assert.equal(amountInWords(1234.56), "one thousand two hundred thirty four rupees and fifty six paise only");
  assert.equal(amountInWords(100000), "one lakh rupees only");
  assert.equal(amountInWords(12345678), "one crore twenty three lakh forty five thousand six hundred seventy eight rupees only");
});

check("document numbers stay inside the month", () => {
  const now = new Date(2026, 11, 30);
  const first = nextDocumentNumber([], "INV", now);
  assert.equal(first, "INV-202612-0001");
  const second = nextDocumentNumber(["INV-202612-0001", "INV-202611-0009"], "INV", now);
  assert.equal(second, "INV-202612-0002");
});

check("gstin shape and state code", () => {
  assert.equal(gstinLooksValid("07ABCDE1234F1Z5"), true);
  assert.equal(gstinLooksValid("07ABCDE1234F1Z"), false);
  assert.equal(stateCodeOf("27ABCDE1234F1Z5"), "27");
  assert.equal(stateCodeOf("99ABCDE1234F1Z5"), "");
});

check("upi link carries the amount and note", () => {
  const link = upiLink({ upiId: "shop@okhdfcbank", name: "Raju Studio", amount: 1180, note: "INV-202612-0001" });
  assert.match(link, /^upi:\/\/pay\?/);
  assert.match(link, /pa=shop%40okhdfcbank/);
  assert.match(link, /am=1180/);
  assert.match(link, /tn=INV-202612-0001/);
  assert.match(link, /cu=INR/);
});

check("free plan counts five documents a month", () => {
  const now = new Date(2026, 11, 30);
  const docs = [
    { date: "2026-12-01" }, { date: "2026-12-02" }, { date: "2026-12-03" },
    { date: "2026-12-04" }, { date: "2026-12-05" }, { date: "2026-11-30" },
  ];
  assert.equal(documentsThisMonth(docs, now), 5);
  assert.equal(canCreateDocument({ documents: docs, pro: false, now }), false);
  assert.equal(canCreateDocument({ documents: docs, pro: true, now }), true);
});

check("html escaping closes the quote hole", () => {
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">'),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.equal(escapeHtml(null), "");
});

check("manifest is a minimal MV3 package", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions.sort(), ["clipboardWrite", "storage"]);
  assert.deepEqual(manifest.host_permissions, ["https://api.gumroad.com/*"]);
  assert.equal(manifest.background.type, "module");
});

check("no remote code and no eval in the package", () => {
  const root = path.join(import.meta.dirname, "..");
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|html)$/.test(entry.name)) files.push(full);
    }
  };
  walk(path.join(root, "src"));
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    assert.equal(/\beval\s*\(/.test(text), false, `${file} uses eval`);
    assert.equal(/new Function\s*\(/.test(text), false, `${file} builds functions from strings`);
    assert.equal(/<script[^>]+src="https?:/.test(text), false, `${file} loads remote script`);
  }
  assert.ok(files.length >= 5);
});

console.log(`\n${checks} checks passed`);
