/**
 * Snippet matching and replacement maths.
 *
 * Loaded as a classic script by the content script and the popup, because MV3
 * content scripts cannot use ES imports. Tests load this exact file in a node
 * vm, so what ships is what is tested.
 */
(function (root) {
  "use strict";

  const DEFAULT_PREFIX = ";";
  const MAX_TRIGGER = 24;
  const FREE_SNIPPETS = 20;

  function triggerPattern(prefix) {
    const escaped = String(prefix || DEFAULT_PREFIX).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\s)(${escaped}[A-Za-z0-9_-]{1,${MAX_TRIGGER}})$`);
  }

  function matchTrigger(textBeforeCaret, snippets, prefix) {
    const match = triggerPattern(prefix).exec(String(textBeforeCaret || ""));
    if (!match) return null;
    const typed = match[2].toLowerCase();
    const hit = (snippets || []).find((s) => String(s.trigger).toLowerCase() === typed);
    if (!hit) return null;
    return { snippet: hit, typed: match[2], start: match.index + match[1].length };
  }

  function applyExpansion(value, caret, start, body) {
    const text = String(body == null ? "" : body);
    return { value: value.slice(0, start) + text + value.slice(caret), caret: start + text.length };
  }

  function applyWithSelection(value, start, end, body) {
    const text = String(body == null ? "" : body);
    const bar = text.indexOf("|");
    const placeholder = "{{selection}}";
    const selection = value.slice(start, end);
    if (bar === -1) {
      const filled = text.split(placeholder).join(selection);
      return { value: value.slice(0, start) + filled + value.slice(end), caret: start + filled.length };
    }
    const left = text.slice(0, bar).split(placeholder).join(selection);
    const right = text.slice(bar + 1).split(placeholder).join(selection);
    return { value: value.slice(0, start) + left + right + value.slice(end), caret: start + left.length };
  }

  function newId(existing) {
    let id;
    do {
      id = "s" + Math.random().toString(36).slice(2, 9);
    } while ((existing || []).some((s) => s.id === id));
    return id;
  }

  function normaliseSnippet(raw) {
    const source = raw || {};
    const prefix = source.prefix || DEFAULT_PREFIX;
    const trigger = String(source.trigger || "").trim().replace(/\s+/g, "");
    const hasPrefix = /^[^A-Za-z0-9]/.test(trigger);
    const withPrefix = hasPrefix ? trigger : prefix + trigger;
    return {
      id: source.id || newId(),
      trigger: withPrefix,
      body: String(source.body || ""),
      updatedAt: source.updatedAt || null,
    };
  }

  function parseImport(text) {
    const out = [];
    for (const line of String(text || "").split(/\r?\n/)) {
      if (!line.trim() || line.trim().charAt(0) === "#") continue;
      let trigger;
      let body;
      if (line.indexOf("\t") !== -1) {
        const parts = line.split("\t");
        trigger = parts.shift();
        body = parts.join("\t");
      } else {
        const eq = line.indexOf("=");
        if (eq === -1) continue;
        trigger = line.slice(0, eq);
        body = line.slice(eq + 1);
      }
      if (!trigger.trim() || !body.trim()) continue;
      out.push(normaliseSnippet({ trigger, body: body.split("\\n").join("\n") }));
    }
    return out;
  }

  function serialise(snippets) {
    return (snippets || []).map((s) => s.trigger + "\t" + String(s.body).split("\n").join("\\n")).join("\n");
  }

  function canAddSnippet(input) {
    const data = input || {};
    return Boolean(data.pro) || (data.snippets || []).length < FREE_SNIPPETS;
  }

  function searchSnippets(snippets, query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return snippets || [];
    return (snippets || []).filter(
      (s) => s.trigger.toLowerCase().indexOf(q) !== -1 || String(s.body).toLowerCase().indexOf(q) !== -1,
    );
  }

  root.HSExpand = {
    DEFAULT_PREFIX,
    FREE_SNIPPETS,
    MAX_TRIGGER,
    applyExpansion,
    applyWithSelection,
    canAddSnippet,
    matchTrigger,
    newId,
    normaliseSnippet,
    parseImport,
    searchSnippets,
    serialise,
    triggerPattern,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
