import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;

// Read many files from one commit through a single `git cat-file --batch`. Starting
// `git show` once per file dominated index and reference builds. Paths are relative
// to the repository root; files missing from the commit are absent from the result.
export async function readCommittedFiles(root, revision, paths) {
  // The batch protocol is line based, so a path containing a newline cannot be asked for.
  const requested = paths.filter((file) => !file.includes("\n"));
  const files = new Map();
  if (!requested.length) return files;
  const pending = run("git", ["-C", root, "cat-file", "--batch"], {
    encoding: "buffer", maxBuffer: MAX_OUTPUT_BYTES, windowsHide: true,
  });
  pending.child.stdin.on("error", () => {}); // A failed git reports through the exit status.
  pending.child.stdin.end(requested.map((file) => `${revision}:${file}\n`).join(""));
  const { stdout } = await pending;

  let offset = 0;
  for (const file of requested) {
    const headerEnd = stdout.indexOf(10, offset);
    if (headerEnd < 0) throw new Error(`git returned no record for ${file}`);
    const header = stdout.toString("utf8", offset, headerEnd);
    offset = headerEnd + 1;
    const [, type, size] = header.match(/^[0-9a-f]{40,64} (\w+) (\d+)$/) || [];
    if (!type) continue; // "<object> missing"
    const end = offset + Number(size);
    if (type === "blob") files.set(file, stdout.toString("utf8", offset, end));
    offset = end + 1;
  }
  return files;
}
