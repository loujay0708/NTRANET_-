import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { copyIfExists, root, timestamp } from "./ops-common.mjs";

const backupRoot =
  process.env.NTRANET_BACKUP_DIR || path.join(os.homedir(), "NTRANET-ops-backups");
const backupDir = path.join(backupRoot, `ntranet-local-${timestamp()}`);

await fs.mkdir(backupDir, { recursive: true });

const copied = [];
for (const [source, target] of [
  [".env.local", ".env.local"],
  [".ntranet-vault", ".ntranet-vault"],
  [".vercel/project.json", ".vercel/project.json"],
]) {
  const ok = await copyIfExists(path.join(root, source), path.join(backupDir, target));
  if (ok) copied.push(source);
}

await fs.writeFile(
  path.join(backupDir, "README.txt"),
  [
    "NTRANET local recovery backup",
    "",
    "This folder may contain secrets from .env.local and local encrypted cache files.",
    "Do not commit, upload publicly, or share it.",
    "",
    "Restore with:",
    `npm run ops:restore -- "${backupDir}"`,
    "",
    `Copied: ${copied.length ? copied.join(", ") : "nothing"}`,
  ].join("\n"),
);

console.log(`Created backup: ${backupDir}`);
console.log(`Copied: ${copied.length ? copied.join(", ") : "nothing"}`);
