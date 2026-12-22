#!/usr/bin/env node
import { readdir } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";

export async function checkFiles(files) {
  const queue = [...files];
  let failed = false;
  const worker = async () => {
    while (queue.length) {
      const [status] = await once(spawn(process.execPath, ["--check", queue.shift()], { stdio: "inherit" }), "close");
      if (status !== 0) failed = true;
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
  return !failed;
}

async function javascriptFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await javascriptFiles(file));
    else if (entry.name.endsWith(".js")) files.push(file);
  }
  return files.sort();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const files = (await Promise.all(["src", "scripts", "site", "test"].map((directory) => javascriptFiles(path.join(root, directory))))).flat();
  const okay = await checkFiles(files);
  if (okay) console.log(`Checked ${files.length} JavaScript files.`);
  process.exitCode = okay ? 0 : 1;
}
