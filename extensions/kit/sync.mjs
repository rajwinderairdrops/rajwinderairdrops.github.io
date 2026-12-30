#!/usr/bin/env node
/**
 * Copies the shared kit into every extension so an unpacked load works with no
 * build step. Run with --check to fail when a copy has drifted from the source.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.dirname(HERE);
const KIT = ["license.js", "dates.js"];
const CHECK = process.argv.includes("--check");

function digest(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

const extensions = fs
  .readdirSync(ROOT, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(ROOT, e.name, "manifest.json")))
  .map((e) => e.name);

let drifted = 0;
for (const slug of extensions) {
  const target = path.join(ROOT, slug, "src", "lib", "kit");
  for (const file of KIT) {
    const src = path.join(HERE, file);
    const dest = path.join(target, file);
    const same = fs.existsSync(dest) && digest(src) === digest(dest);
    if (same) continue;
    if (CHECK) {
      drifted += 1;
      console.error(`drift: extensions/${slug}/src/lib/kit/${file}`);
      continue;
    }
    fs.mkdirSync(target, { recursive: true });
    fs.copyFileSync(src, dest);
    console.log(`copied ${file} -> extensions/${slug}/src/lib/kit/`);
  }
}

if (CHECK) {
  if (drifted) {
    console.error(`\n${drifted} drifted file(s). Run: node extensions/kit/sync.mjs`);
    process.exit(1);
  }
  console.log(`kit in sync across ${extensions.length} extensions`);
}
