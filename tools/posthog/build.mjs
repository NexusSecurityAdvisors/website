#!/usr/bin/env node
/**
 * Build the site's PostHog bundle and point analytics.js at it (#203, #200).
 *
 *   (cd tools/posthog && npm ci --ignore-scripts) && node tools/posthog/build.mjs && python3 tools/stamp_assets.py site
 *
 * Writes site/js/posthog-<sha256[:10]>.js, removes the previous one, and updates the file name in
 * tools/analytics.js and its copy site/js/analytics.js. The SDK version is pinned in package.json.
 */
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, "../../site/js");
const { outputFiles } = await build({
  entryPoints: [join(here, "entry.mjs")], bundle: true, minify: true, format: "iife", target: "es2020", write: false,
});
const code = outputFiles[0].contents;
const name = `posthog-${createHash("sha256").update(code).digest("hex").slice(0, 10)}.js`;
for (const f of readdirSync(js)) if (/^posthog-[0-9a-f]{10}\.js$/.test(f)) rmSync(join(js, f));
writeFileSync(join(js, name), code);

const src = join(here, "../analytics.js");
const old = readFileSync(src, "utf8");
if (!/\/js\/posthog-\w+\.js/.test(old)) throw new Error("tools/analytics.js does not reference /js/posthog-<hash>.js");
const next = old.replace(/\/js\/posthog-\w+\.js/, `/js/${name}`);
writeFileSync(src, next);
writeFileSync(join(js, "analytics.js"), next);
console.log(`${name}: ${(code.length / 1024).toFixed(0)} KB`);
