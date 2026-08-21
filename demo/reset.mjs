import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const demoRoot = resolve(repositoryRoot, "demo");
const isolatedHome = resolve(demoRoot, ".codex-home");
const stateRoot = resolve(demoRoot, "state");

for (const target of [isolatedHome, stateRoot]) {
  if (!target.startsWith(`${demoRoot}/`)) {
    throw new Error(`Refusing to reset unsafe path: ${target}`);
  }
}

await rm(isolatedHome, { recursive: true, force: true });
await rm(stateRoot, { recursive: true, force: true });
await mkdir(resolve(isolatedHome, "memory"), { recursive: true });
await mkdir(stateRoot, { recursive: true });
await cp(
  resolve(repositoryRoot, "fixtures/sanitized-memories"),
  resolve(isolatedHome, "memory"),
  { recursive: true },
);
await writeFile(
  resolve(stateRoot, "runtime.json"),
  `${JSON.stringify({ state: "healthy", source: "seeded", offline: true }, null, 2)}\n`,
);
await writeFile(resolve(stateRoot, "quarantine.json"), "[]\n");

console.log(
  JSON.stringify({
    ok: true,
    isolatedHome: "demo/.codex-home",
    runtime: "demo/state/runtime.json",
    quarantine: "demo/state/quarantine.json",
  }),
);

