import { spawn } from "node:child_process";

const npmCommand = "npm";
const steps = [
  ["lint", ["run", "lint"]],
  ["build", ["run", "build"]],
  ["e2e", ["run", "test:e2e"]],
  ["production smoke", ["run", "smoke:prod"]],
  ["production readiness", ["run", "readiness:prod"]],
  ["ops check", ["run", "ops:check"]],
];

function runStep(label, args) {
  return new Promise((resolve, reject) => {
    console.log(`\n[verify] ${label}`);
    const child = spawn(npmCommand, args, {
      stdio: "inherit",
      env: process.env,
      shell: process.platform === "win32",
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${label} failed with exit code ${code}`));
    });
  });
}

for (const [label, args] of steps) {
  await runStep(label, args);
}

console.log("\n[verify] release verification passed.");
