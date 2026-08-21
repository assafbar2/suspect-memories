import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writeCoreTrace } from "./trace.ts";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const command = process.argv[2];

if (command !== "trace") {
  console.error("Usage: tsx packages/core/src/cli.ts trace");
  process.exit(1);
}

const trace = await writeCoreTrace(repositoryRoot, "demo/generated/core-trace.json");
console.log(
  JSON.stringify({
    ok: true,
    output: "demo/generated/core-trace.json",
    scores: trace.scores,
    suspect: trace.suspect.id,
    replayCount: trace.replayCount,
  }),
);

