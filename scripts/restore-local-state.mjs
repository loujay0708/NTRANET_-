import path from "node:path";
import { copyIfExists, exists, root } from "./ops-common.mjs";

const backupArg = process.argv[2];

if (!backupArg) {
  console.error('Usage: npm run ops:restore -- "C:\\path\\to\\ops-backup"');
  process.exit(1);
}

const backupDir = path.resolve(backupArg);

if (!(await exists(backupDir))) {
  console.error(`Backup does not exist: ${backupDir}`);
  process.exit(1);
}

const restored = [];
for (const [source, target] of [
  [".env.local", ".env.local"],
  [".ntranet-vault", ".ntranet-vault"],
  [".vercel/project.json", ".vercel/project.json"],
]) {
  const ok = await copyIfExists(path.join(backupDir, source), path.join(root, target));
  if (ok) restored.push(target);
}

console.log(`Restored from: ${backupDir}`);
console.log(`Restored: ${restored.length ? restored.join(", ") : "nothing"}`);
console.log("Run npm run ops:check after restore.");
