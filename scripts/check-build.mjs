import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const staging = process.argv[2] === "staging";
const base = staging ? "/AMS-staging/" : "/AMS/";
const html = readFileSync("dist/index.html", "utf8");
const assets = Array.from(
  html.matchAll(/(?:src|href)="([^"]+\/assets\/[^"]+)"/g),
  (m) => m[1],
);
assert.ok(assets.length >= 2);
for (const asset of assets) {
  assert.ok(asset.startsWith(base));
  assert.ok(existsSync("dist/" + asset.slice(base.length)));
}
assert.equal(html.includes("noindex"), staging);
assert.equal(existsSync("dist/robots.txt"), staging);
