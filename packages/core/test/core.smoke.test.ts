import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { dirname, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { generateCoreTrace } from "../src/trace.ts";

const execFileAsync = promisify(execFile);
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

test("healthy, poisoned, and recovered fixtures score 92, 58, and 92", async () => {
  await execFileAsync("pnpm", ["reset"], { cwd: repositoryRoot });
  const trace = await generateCoreTrace(repositoryRoot);
  assert.deepEqual(trace.scores, { healthy: 92, poisoned: 58, recovered: 92 });
  assert.deepEqual(trace.evidenceReceipt.scores, { healthy: 92, regressed: 58, recovered: 92 });
});

test("bisection pins the seeded poison in five replays", async () => {
  await execFileAsync("pnpm", ["reset"], { cwd: repositoryRoot });
  const trace = await generateCoreTrace(repositoryRoot);
  assert.equal(trace.suspect.id, "memory-32");
  assert.equal(trace.replayCount, 5);
  assert.deepEqual(trace.quarantine, ["memory-32"]);
  assert.deepEqual(trace.evidenceReceipt, {
    scores: { healthy: 92, regressed: 58, recovered: 92 },
    suspect: { id: "memory-32", fileName: "memory-32.md", sessionId: 12 },
    replayCount: 5,
    affectedEvalIds: ["rate-limit-scope", "retry-policy", "429-recovery", "backoff-guidance"],
    quarantine: {
      status: "quarantined",
      memoryId: "memory-32",
      reversible: true,
      sourcePreserved: true,
    },
  });
});

test("pnpm reset restores the known isolated demo state", async () => {
  const quarantinePath = resolve(repositoryRoot, "demo/state/quarantine.json");
  await writeFile(quarantinePath, '["memory-32"]\n');
  await execFileAsync("pnpm", ["reset"], { cwd: repositoryRoot });
  const quarantine = JSON.parse(await readFile(quarantinePath, "utf8"));
  const runtime = JSON.parse(await readFile(resolve(repositoryRoot, "demo/state/runtime.json"), "utf8"));
  assert.deepEqual(quarantine, []);
  assert.deepEqual(runtime, { state: "healthy", source: "seeded", offline: true });
});
