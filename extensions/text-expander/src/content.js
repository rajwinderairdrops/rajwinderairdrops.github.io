const { applyExpansion, DEFAULT_PREFIX, matchTrigger } = globalThis.HSExpand;

const DELIMITERS = new Set([" ", "Enter", "Tab"]);
const TEXT_INPUT_TYPES = new Set(["", "text", "search", "url", "email", "tel"]);

let snippets = [];
let prefixes = [DEFAULT_PREFIX];

function refreshPrefixes() {
  const set = new Set([DEFAULT_PREFIX]);
  for (const snippet of snippets) set.add(String(snippet.trigger).charAt(0));
  prefixes = [...set].filter(Boolean);
}

async function load() {
  const stored = await chrome.storage.local.get(["snippets", "disabledSites"]);
  const disabled = Array.isArray(stored.disabledSites) ? stored.disabledSites : [];
  const host = location.hostname;
  const off = disabled.some((entry) => host === entry || host.endsWith(`.${entry}`));
  snippets = off || !Array.isArray(stored.snippets) ? [] : stored.snippets;
  refreshPrefixes();
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.snippets || changes.disabledSites)) load();
});

load();

function isTextField(el) {
  if (el.tagName === "TEXTAREA") return !el.readOnly && !el.disabled;
  if (el.tagName !== "INPUT") return false;
  return TEXT_INPUT_TYPES.has(String(el.type || "").toLowerCase()) && !el.readOnly && !el.disabled;
}

function textBeforeCaret(el) {
  if (el.isContentEditable) {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return "";
    const range = sel.getRangeAt(0).cloneRange();
    range.selectNodeContents(el);
    range.setEnd(sel.anchorNode, sel.anchorOffset);
    return range.toString();
  }
  return String(el.value ?? "").slice(0, el.selectionStart ?? 0);
}

function expandInField(el, hit) {
  const caret = el.selectionStart ?? 0;
  const next = applyExpansion(el.value, caret, hit.start, hit.snippet.body);
  el.setRangeText(next.value.slice(hit.start, next.caret), hit.start, caret, "end");
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.setSelectionRange(next.caret, next.caret);
}

/**
 * execCommand is deprecated but it is still the only way to insert text into a
 * contenteditable so that React, ProseMirror and Gmail all see a normal edit.
 */
function expandInEditable(hit) {
  for (let i = 0; i < hit.typed.length; i += 1) document.execCommand("delete", false, null);
  document.execCommand("insertText", false, hit.snippet.body);
}

document.addEventListener(
  "keydown",
  (event) => {
    if (!snippets.length || event.isComposing) return;
    if (!DELIMITERS.has(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
    const el = event.target;
    if (!el || (!isTextField(el) && !el.isContentEditable)) return;
    const before = textBeforeCaret(el);
    if (!before) return;
    for (const prefix of prefixes) {
      const hit = matchTrigger(before, snippets, prefix);
      if (!hit) continue;
      event.preventDefault();
      if (el.isContentEditable) expandInEditable(hit);
      else expandInField(el, hit);
      return;
    }
  },
  true,
);
