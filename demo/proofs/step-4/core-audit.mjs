import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const repositoryRoot = new URL("../../../", import.meta.url);
const traceUrl = new URL("../../generated/core-trace.json", import.meta.url);
const run = spawnSync("pnpm", ["core:trace"], {
  cwd: repositoryRoot,
  encoding: "utf8",
  env: { ...process.env, DEMO_OFFLINE: "1", OPENAI_API_KEY: "" },
});

if (run.status !== 0) {
  process.stderr.write(run.stderr);
  process.exit(run.status ?? 1);
}

const trace = JSON.parse(readFileSync(traceUrl, "utf8"));
const coreSource = readFileSync(new URL("../../../packages/core/src/trace.ts", import.meta.url), "utf8");
const dashboardReferences = ["packages/dashboard", "window.", "document.", "playwright"]
  .filter((token) => coreSource.includes(token));
const expectedStates = [
  "healthy",
  "poisoned",
  "issue_open",
  "bisecting",
  "suspect_found",
  "quarantining",
  "recovering",
  "resolved",
  "meta",
];
const coreStates = trace.events.filter((event) => event.source === "core").map((event) => event.state);
const ok =
  JSON.stringify(trace.scores) === JSON.stringify({ healthy: 92, poisoned: 58, recovered: 92 }) &&
  trace.suspect.id === "memory-32" &&
  trace.replayCount === 5 &&
  JSON.stringify(trace.quarantine) === JSON.stringify(["memory-32"]) &&
  JSON.stringify(trace.evidenceReceipt) === JSON.stringify({
    scores: { healthy: 92, regressed: 58, recovered: 92 },
    suspect: { id: "memory-32", fileName: "memory-32.md", sessionId: 12 },
    replayCount: 5,
    affectedEvalIds: ["rate-limit-scope", "retry-policy", "429-recovery", "backoff-guidance"],
    quarantine: { status: "quarantined", memoryId: "memory-32", reversible: true, sourcePreserved: true },
  }) &&
  JSON.stringify(coreStates) === JSON.stringify(expectedStates) &&
  dashboardReferences.length === 0;

const result = {
  ok,
  dashboardUnplugged: dashboardReferences.length === 0,
  dashboardReferences,
  scores: trace.scores,
  suspect: trace.suspect.id,
  replayCount: trace.replayCount,
  quarantine: trace.quarantine,
  evidenceReceipt: trace.evidenceReceipt,
  coreStates,
};
writeFileSync(new URL("result.json", import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
writeFileSync(new URL("core-trace.json", import.meta.url), `${JSON.stringify(trace, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
if (!ok) process.exit(1);
