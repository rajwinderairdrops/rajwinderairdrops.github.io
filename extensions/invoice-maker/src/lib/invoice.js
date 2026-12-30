/**
 * GST invoice maths, in paise-free rupees with two decimal places.
 * Pure functions only: no DOM, no storage, so the numbers can be tested.
 */

export const GST_RATES = [0, 5, 12, 18, 28];

/** Indian state codes, needed to decide CGST+SGST versus IGST. */
export const STATES = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan",
  "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh",
  "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura",
  "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand",
  "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra & Nagar Haveli and Daman & Diu", "27": "Maharashtra", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman & Nicobar Islands", "36": "Telangana",
  "37": "Andhra Pradesh", "38": "Ladakh", "97": "Other Territory",
};

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function groupIndian(digits) {
  const text = String(digits);
  if (text.length <= 3) return text;
  const head = text.slice(0, -3);
  const tail = text.slice(-3);
  return `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${tail}`;
}

export function money(n) {
  const value = round2(n);
  const [whole, paise] = Math.abs(value).toFixed(2).split(".");
  const grouped = groupIndian(whole);
  return `${value < 0 ? "-" : ""}₹${grouped}.${paise}`;
}

/**
 * @param {Array<{description:string, qty:number, rate:number, gst:number}>} items
 * @param {{interState:boolean, roundOff:boolean}} options
 */
export function computeTotals(items = [], { interState = false, roundOff = true } = {}) {
  const lines = items.map((item) => {
    const qty = Number(item.qty) || 0;
    const rate = Number(item.rate) || 0;
    const gst = Number(item.gst) || 0;
    const taxable = round2(qty * rate);
    const tax = round2((taxable * gst) / 100);
    const cgst = interState ? 0 : round2(tax / 2);
    const sgst = interState ? 0 : round2(tax / 2);
    const igst = interState ? tax : 0;
    return {
      ...item,
      qty,
      rate,
      gst,
      taxable,
      tax,
      cgst,
      sgst,
      igst,
      // Sum the printed components, so a line can never disagree with the totals
      // block by one paise when the tax is an odd number of paise.
      total: round2(taxable + cgst + sgst + igst),
    };
  });

  const taxable = round2(lines.reduce((sum, l) => sum + l.taxable, 0));
  const cgst = round2(lines.reduce((sum, l) => sum + l.cgst, 0));
  const sgst = round2(lines.reduce((sum, l) => sum + l.sgst, 0));
  const igst = round2(lines.reduce((sum, l) => sum + l.igst, 0));
  const beforeRound = round2(taxable + cgst + sgst + igst);
  const grand = roundOff ? Math.round(beforeRound) : beforeRound;
  const roundOffAmount = round2(grand - beforeRound);

  return {
    lines,
    taxable,
    cgst,
    sgst,
    igst,
    tax: round2(cgst + sgst + igst),
    beforeRound,
    roundOff: roundOffAmount,
    grand,
    interState,
  };
}

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
  "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? ` ${ONES[o]}` : ""}`;
}

/** Indian numbering: crore, lakh, thousand, hundred. */
function threeDigits(n) {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts = [];
  if (h) parts.push(`${ONES[h]} hundred`);
  if (rest) parts.push(twoDigits(rest));
  return parts.join(" ");
}

export function amountInWords(amount) {
  const total = round2(Math.abs(Number(amount) || 0));
  const rupees = Math.floor(total);
  const paise = Math.round((total - rupees) * 100);
  if (rupees === 0 && paise === 0) return "zero rupees only";

  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const hundred = rupees % 1000;

  const parts = [];
  if (crore) parts.push(`${threeDigits(crore)} crore`);
  if (lakh) parts.push(`${threeDigits(lakh)} lakh`);
  if (thousand) parts.push(`${threeDigits(thousand)} thousand`);
  if (hundred) parts.push(threeDigits(hundred));

  let words = `${parts.join(" ")} ${rupees === 1 ? "rupee" : "rupees"}`;
  if (paise) words += ` and ${twoDigits(paise)} ${paise === 1 ? "paise" : "paise"}`;
  return `${words} only`;
}

/** INV-202612-0007 style: stable per month, sortable, human readable. */
export function nextDocumentNumber(previous, prefix, now = new Date()) {
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const pattern = new RegExp(`^${prefix}-${stamp}-(\\d+)$`);
  let highest = 0;
  for (const number of previous || []) {
    const m = pattern.exec(String(number));
    if (m) highest = Math.max(highest, Number(m[1]));
  }
  return `${prefix}-${stamp}-${String(highest + 1).padStart(4, "0")}`;
}

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

/** GSTIN: 2 digit state, 10 char PAN, entity code, Z, checksum. Shape only. */
export function gstinLooksValid(gstin) {
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(gstin || "").trim().toUpperCase());
}

export function stateCodeOf(gstin) {
  const code = String(gstin || "").trim().slice(0, 2);
  return STATES[code] ? code : "";
}

/** Literal UPI link, the same string a bank app reads from a QR. */
export function upiLink({ upiId, name, amount, note }) {
  const params = new URLSearchParams({ pa: upiId, pn: name, am: String(round2(amount)), cu: "INR" });
  if (note) params.set("tn", note);
  return `upi://pay?${params.toString()}`;
}

export const MONTHLY_FREE_DOCUMENTS = 5;

/** Free tier counts documents per calendar month; Pro has no cap. */
export function documentsThisMonth(documents, now = new Date()) {
  const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return (documents || []).filter((d) => String(d.date || "").startsWith(prefix)).length;
}

export function canCreateDocument({ documents, pro, now = new Date() }) {
  if (pro) return true;
  return documentsThisMonth(documents, now) < MONTHLY_FREE_DOCUMENTS;
}
