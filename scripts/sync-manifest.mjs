#!/usr/bin/env node
/**
 * Sync the Chromium MV3 manifest's static DNR rulesets with the chunked
 * rule files produced by the core (`dnr_rules_1.json`, `dnr_rules_2.json`,
 * …). Chrome allows at most 30k rules per static ruleset, so the core
 * splits large lists into 25k-rule chunks; the manifest must list every
 * chunk or the extra rules silently never load.
 *
 * Usage: node scripts/sync-manifest.mjs   (run from the extension root)
 * Called by the umbrella justfile after `export-web`.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));
const extRoot = path.resolve(root, "..");
const rulesDir = path.join(extRoot, "public", "rules");
const manifestPath = path.join(extRoot, "public", "manifest.json");

const files = (await readdir(rulesDir))
  .filter((f) => /^dnr_rules_\d+\.json$/.test(f))
  .sort((a, b) => {
    const na = Number(a.match(/\d+/)?.[0] ?? 0);
    const nb = Number(b.match(/\d+/)?.[0] ?? 0);
    return na - nb;
  });

if (files.length === 0) {
  console.error("sync-manifest: no dnr_rules_*.json files in public/rules — run export-web first");
  process.exit(1);
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.declarative_net_request = {
  rule_resources: files.map((file, i) => ({
    id: `ng_static_${i + 1}`,
    enabled: true,
    path: `rules/${file}`,
  })),
};
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`sync-manifest: ${files.length} ruleset(s) in manifest (${files.join(", ")})`);
