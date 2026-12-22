#!/usr/bin/env node
// Versions the site's scripts and styles by content: rewrites every `name.js?v=…` and
// `name.css?v=…` in site/index.html to a hash of that file.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "site");

export function stampAssets(html, directory = site) {
  return html.replace(/([\w-]+\.(?:js|css))\?v=\w+/g, (_, file) =>
    `${file}?v=${createHash("sha256").update(readFileSync(path.join(directory, file))).digest("hex").slice(0, 10)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const page = path.join(site, "index.html");
  const html = readFileSync(page, "utf8");
  const stamped = stampAssets(html);
  if (stamped !== html) writeFileSync(page, stamped);
  console.log(stamped === html ? "Asset versions are current." : "Updated asset versions in site/index.html.");
}
