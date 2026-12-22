import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { test } from "node:test";
import { readCommittedFiles } from "../src/git-files.js";

test("batched reads return exact committed text and omit files the commit lacks", async (t) => {
  const root = await mkdtemp("/tmp/qssm-wiki-git-");
  t.after(() => rm(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
  git("init", "-q");
  const files = { "a.c": "no trailing newline", "empty.c": "", "with space.c": "café\n\nblob 12\n", "z.c": "last\n" };
  for (const [name, text] of Object.entries(files)) await writeFile(`${root}/${name}`, text);
  git("add", ".");
  git("-c", "user.name=Wiki Test", "-c", "user.email=wiki@example.invalid", "commit", "-qm", "Files");
  await writeFile(`${root}/a.c`, "uncommitted");
  const found = await readCommittedFiles(root, git("rev-parse", "HEAD"), ["a.c", "missing.c", "empty.c", "with space.c", "z.c"]);
  assert.deepEqual(Object.fromEntries(found), files);
  await assert.rejects(readCommittedFiles(`${root}/nowhere`, "HEAD", ["a.c"]));
});
