import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { stampAssets } from "../scripts/stamp.js";

const site = new URL("../site/", import.meta.url);
const html = await readFile(new URL("index.html", site), "utf8");

test("published asset versions match their contents", () => {
  assert.equal(html, stampAssets(html), "site/ scripts or styles changed; run `npm run stamp`");
});

test("every module import is versioned by the import map", async () => {
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  for (const file of (await readdir(site)).filter((name) => name.endsWith(".js"))) {
    const source = await readFile(new URL(file, site), "utf8");
    for (const [, specifier] of source.matchAll(/^import .* from "(.+)";$/gm)) {
      assert.match(imports[specifier] || "", /\?v=\w+$/, `${file} imports ${specifier}`);
    }
  }
});
