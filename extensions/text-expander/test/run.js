import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.join(import.meta.dirname, "..");
const source = fs.readFileSync(path.join(root, "src/lib/expand.js"), "utf8");
const sandbox = { globalThis: null, Math, RegExp, String, Array, Boolean };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: "src/lib/expand.js" });
const X = sandbox.HSExpand;

let checks = 0;
function check(name, fn) {
  fn();
  checks += 1;
  console.log(`ok ${name}`);
}

const snippets = [
  { id: "1", trigger: ";addr", body: "12 Nehru Road, Ludhiana 141001" },
  { id: "2", trigger: ";paid", body: "Payment received, thank you." },
  { id: "3", trigger: "/sig", body: "— Raju" },
];

check("the shipped file exposes the expander API", () => {
  for (const key of ["matchTrigger", "applyExpansion", "parseImport", "serialise", "normaliseSnippet"]) {
    assert.equal(typeof X[key], "function", `${key} missing`);
  }
});

check("trigger at the start of the field matches", () => {
  const hit = X.matchTrigger(";addr", snippets, ";");
  assert.equal(hit.snippet.id, "1");
  assert.equal(hit.start, 0);
  assert.equal(hit.typed, ";addr");
});

check("trigger after a space matches and reports the right start", () => {
  const hit = X.matchTrigger("Hi team ;paid", snippets, ";");
  assert.equal(hit.snippet.id, "2");
  assert.equal(hit.start, 8);
});

check("a trigger inside a word does not fire", () => {
  assert.equal(X.matchTrigger("see ;addressed later", snippets, ";"), null);
  assert.equal(X.matchTrigger(";unknown", snippets, ";"), null);
});

check("matching ignores case but keeps what the user typed", () => {
  const hit = X.matchTrigger(";ADDR", snippets, ";");
  assert.equal(hit.snippet.id, "1");
  assert.equal(hit.typed, ";ADDR");
});

check("a second prefix works from the same list", () => {
  const hit = X.matchTrigger("/sig", snippets, "/");
  assert.equal(hit.snippet.id, "3");
});

check("expansion replaces only the trigger and moves the caret", () => {
  const value = "Hello ;addr";
  const out = X.applyExpansion(value, value.length, 6, "12 Nehru Road");
  assert.equal(out.value, "Hello 12 Nehru Road");
  assert.equal(out.caret, out.value.length);
});

check("expansion keeps text after the caret", () => {
  const value = "a ;addr b";
  const out = X.applyExpansion(value, 7, 2, "X");
  assert.equal(out.value, "a X b");
  assert.equal(out.caret, 3);
});

check("selection templates fill {{selection}} and honour the caret bar", () => {
  const out = X.applyWithSelection("hi there", 3, 8, "**{{selection}}**|");
  assert.equal(out.value, "hi **there**");
  assert.equal(out.caret, 12, "caret sits at the bar, after the bolded selection");
  const wrapped = X.applyWithSelection("hi there", 3, 8, "**{{selection}}**");
  assert.equal(wrapped.value, "hi **there**");
  assert.equal(wrapped.caret, 12, "no bar means the caret lands after the insertion");
  const empty = X.applyWithSelection("hi ", 3, 3, "[link](url)|");
  assert.equal(empty.value, "hi [link](url)");
  assert.equal(empty.caret, 14);
});

check("new snippets get the default prefix and lose stray spaces", () => {
  const snippet = X.normaliseSnippet({ trigger: " my addr ", body: "A" });
  assert.equal(snippet.trigger, ";myaddr");
  assert.ok(snippet.id.startsWith("s"));
  const withPrefix = X.normaliseSnippet({ trigger: "/sig", body: "B" });
  assert.equal(withPrefix.trigger, "/sig");
});

check("import accepts tabs and equals, skips comments and blanks", () => {
  const parsed = X.parseImport("# comment\n;addr\t12 Nehru Road\n\n;paid=Payment received\nbroken line");
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].trigger, ";addr");
  assert.equal(parsed[0].body, "12 Nehru Road");
  assert.equal(parsed[1].body, "Payment received");
});

check("import turns a literal \\n into a newline and export reverses it", () => {
  const [snippet] = X.parseImport(";two\tline one\\nline two");
  assert.equal(snippet.body, "line one\nline two");
  const text = X.serialise([snippet]);
  assert.equal(text, ";two\tline one\\nline two");
  const [again] = X.parseImport(text);
  assert.equal(again.body, snippet.body);
});

check("free plan stops at twenty snippets", () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ trigger: `;t${i}`, body: "x" }));
  assert.equal(X.canAddSnippet({ snippets: many, pro: false }), false);
  assert.equal(X.canAddSnippet({ snippets: many, pro: true }), true);
  assert.equal(X.canAddSnippet({ snippets: many.slice(1), pro: false }), true);
});

check("search looks at triggers and bodies", () => {
  assert.equal(X.searchSnippets(snippets, "paid").length, 1);
  assert.equal(X.searchSnippets(snippets, "Ludhiana").length, 1);
  assert.equal(X.searchSnippets(snippets, "").length, 3);
});

check("content script is classic and loads the shared file first", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const entry = manifest.content_scripts[0];
  assert.deepEqual(entry.js, ["src/lib/expand.js", "src/content.js"]);
  const content = fs.readFileSync(path.join(root, "src/content.js"), "utf8");
  assert.equal(/^\s*import\s/m.test(content), false, "content scripts cannot use ES imports");
  assert.match(content, /globalThis\.HSExpand/);
  assert.deepEqual(manifest.permissions, ["storage"]);
});

check("no eval, no remote script, no inline handler", () => {
  for (const file of ["src/content.js", "src/popup.js", "src/lib/expand.js", "src/popup.html"]) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    assert.equal(/\beval\s*\(/.test(text), false, `${file} uses eval`);
    assert.equal(/new Function\s*\(/.test(text), false, `${file} builds functions from strings`);
    assert.equal(/<script[^>]+src="https?:/.test(text), false, `${file} loads remote script`);
    assert.equal(/\son[a-z]+="[^"]*[a-zA-Z]\(/.test(text), false, `${file} has an inline handler`);
  }
});

console.log(`\n${checks} checks passed`);
