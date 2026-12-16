#!/usr/bin/env node
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { attributeRegression } from "./bisect.ts";
import { loadExamFromFile, runExam } from "./exam.ts";
import { openMemoryStore } from "./memory-store.ts";
import { AnthropicRunner, CommandRunner, FixtureRunner, OpenAICompatRunner } from "./runners.ts";
import { writeCoreTrace } from "./trace.ts";
import type { AgentRunner, AttributionStrategy } from "./types.ts";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

const HELP_TEXT = `suspect-memories — Git bisect & delta debugging for agent memory

Usage:
  suspect-memories exam --memories <dir|file.jsonl> --exam <exam.json> [options]
  suspect-memories bisect --memories <dir|file.jsonl> --exam <exam.json> [options]
  suspect-memories quarantine <id...> --memories <dir|file.jsonl> [--quarantine <file>]
  suspect-memories unquarantine <id...> --memories <dir|file.jsonl> [--quarantine <file>]
  suspect-memories trace

Common options:
  --memories <path>       Directory of .md files (with or without frontmatter) or a .jsonl file
  --exam <path>           JSON file containing ExamItem[]
  --quarantine <path>     Quarantine JSON file (default: .suspect-memories-quarantine.json)
  --runner <type>         fixture | openai | anthropic | cmd (default: fixture)
  --model <name>          Model name for openai/anthropic runners
  --base-url <url>        Base URL for OpenAI-compatible endpoints (OpenRouter, Ollama, vLLM, etc.)
  --cmd <command>         Shell command for --runner cmd (reads JSON on stdin, prints answer on stdout)
  --trials <n>            Trials per exam item for stochastic runners (default: 1)
  --concurrency <n>       Max concurrent exam item calls (default: 1)
  --json                  Emit machine-readable JSON output
  -h, --help              Show this help message

Bisect options:
  --strategy <mode>       auto | bisect | ddmin (default: auto; escalates bisect -> ddmin for pairs)
  --eval-ids <id1,id2>    Comma-separated regression eval IDs (auto-detected if omitted)
  --apply-quarantine      Quarantine discovered culprit(s) and verify recovery score
`;

const buildRunner = (values: Record<string, string | boolean | undefined>): AgentRunner => {
  const runnerType = String(values.runner ?? "fixture").toLowerCase();
  if (runnerType === "fixture") {
    return new FixtureRunner();
  }
  if (runnerType === "openai" || runnerType === "openai-compat") {
    const model = String(values.model ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini");
    return new OpenAICompatRunner({
      model,
      baseUrl: typeof values["base-url"] === "string" ? values["base-url"] : undefined,
    });
  }
  if (runnerType === "anthropic") {
    const model = String(values.model ?? process.env.ANTHROPIC_MODEL ?? "claude-3-5-haiku-latest");
    return new AnthropicRunner({
      model,
      baseUrl: typeof values["base-url"] === "string" ? values["base-url"] : undefined,
    });
  }
  if (runnerType === "cmd" || runnerType === "command") {
    const command = typeof values.cmd === "string" ? values.cmd : "";
    if (!command) throw new Error("--runner cmd requires --cmd <shell command>");
    return new CommandRunner({ command });
  }
  throw new Error(`Unknown --runner "${runnerType}". Expected fixture, openai, anthropic, or cmd.`);
};

const parsePositiveInt = (raw: string | boolean | undefined, fallback: number, flag: string): number => {
  if (raw === undefined) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${flag} must be a positive integer`);
  }
  return parsed;
};

const main = async (): Promise<void> => {
  const [, , command, ...rest] = process.argv;

  if (!command || command === "-h" || command === "--help" || command === "help") {
    console.log(HELP_TEXT);
    return;
  }

  if (command === "trace") {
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
    return;
  }

  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      memories: { type: "string" },
      exam: { type: "string" },
      quarantine: { type: "string", default: ".suspect-memories-quarantine.json" },
      runner: { type: "string", default: "fixture" },
      model: { type: "string" },
      "base-url": { type: "string" },
      cmd: { type: "string" },
      trials: { type: "string" },
      concurrency: { type: "string" },
      strategy: { type: "string", default: "auto" },
      "eval-ids": { type: "string" },
      "apply-quarantine": { type: "boolean", default: false },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    console.log(HELP_TEXT);
    return;
  }

  if (command === "quarantine" || command === "unquarantine") {
    if (!values.memories) throw new Error(`${command} requires --memories <dir|file.jsonl>`);
    if (positionals.length === 0) throw new Error(`${command} requires at least one memory ID`);
    const store = await openMemoryStore(values.memories, String(values.quarantine));
    for (const id of positionals) {
      if (command === "quarantine") await store.quarantine(id);
      else await store.unquarantine(id);
    }
    const quarantined = await store.getQuarantinedIds();
    if (values.json) {
      console.log(JSON.stringify({ ok: true, action: command, ids: positionals, quarantined }, null, 2));
    } else {
      console.log(`${command}: ${positionals.join(", ")} (active quarantine: ${quarantined.length})`);
    }
    return;
  }

  if (command === "exam") {
    if (!values.memories) throw new Error("exam requires --memories <dir|file.jsonl>");
    if (!values.exam) throw new Error("exam requires --exam <exam.json>");
    const store = await openMemoryStore(values.memories, String(values.quarantine));
    const memories = await store.list();
    const exam = await loadExamFromFile(values.exam);
    const runner = buildRunner(values);
    const trials = parsePositiveInt(values.trials, 1, "--trials");
    const concurrency = parsePositiveInt(values.concurrency, 1, "--concurrency");
    const onlyIds = values["eval-ids"]
      ? values["eval-ids"]
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      : undefined;

    const run = await runExam(store, memories, exam, { onlyIds, runner, trials, concurrency });
    if (values.json) {
      console.log(JSON.stringify({ ok: true, runner: runner.name, memoryCount: memories.length, ...run }, null, 2));
    } else {
      console.log(`Exam (${runner.name}): ${run.score}% (${run.passed}/${run.total} passed) across ${memories.length} memories`);
      for (const result of run.results) {
        const mark = result.passed ? "PASS" : "FAIL";
        const extra = result.trials ? ` [${Math.round((result.passRate ?? 0) * 100)}% over ${result.trials} trials]` : "";
        console.log(`  [${mark}] ${result.id}${extra}`);
      }
    }
    return;
  }

  if (command === "bisect") {
    if (!values.memories) throw new Error("bisect requires --memories <dir|file.jsonl>");
    if (!values.exam) throw new Error("bisect requires --exam <exam.json>");
    const strategy = String(values.strategy ?? "auto") as AttributionStrategy;
    if (!["auto", "bisect", "ddmin"].includes(strategy)) {
      throw new Error(`Invalid --strategy "${strategy}". Expected auto, bisect, or ddmin.`);
    }

    const store = await openMemoryStore(values.memories, String(values.quarantine));
    const memories = await store.list();
    const exam = await loadExamFromFile(values.exam);
    const runner = buildRunner(values);
    const trials = parsePositiveInt(values.trials, 1, "--trials");
    const concurrency = parsePositiveInt(values.concurrency, 1, "--concurrency");
    const examOpts = { runner, trials, concurrency };

    const fullRun = await runExam(store, memories, exam, examOpts);
    let regressionEvalIds: string[];

    if (values["eval-ids"]) {
      regressionEvalIds = values["eval-ids"]
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
    } else {
      const emptyRun = await runExam(store, [], exam, examOpts);
      const emptyById = new Map(emptyRun.results.map((r) => [r.id, r]));
      regressionEvalIds = fullRun.results
        .filter((r) => !r.passed && emptyById.get(r.id)?.passed)
        .map((r) => r.id);
      if (regressionEvalIds.length === 0) {
        throw new Error("No memory-induced regressions detected (every failed eval also failed with zero memories).");
      }
    }

    const attribution = await attributeRegression(store, memories, exam, regressionEvalIds, {
      ...examOpts,
      strategy,
    });

    let recoveredScore: number | undefined;
    if (values["apply-quarantine"]) {
      for (const culprit of attribution.culprits) {
        await store.quarantine(culprit.id);
      }
      const recovered = await runExam(store, memories, exam, examOpts);
      recoveredScore = recovered.score;
    }

    const output = {
      ok: true,
      runner: runner.name,
      strategyRequested: strategy,
      strategyUsed: attribution.strategyUsed,
      escalatedFromBisect: attribution.escalatedFromBisect,
      memoryCount: memories.length,
      regressionEvalIds,
      scoreBefore: fullRun.score,
      scoreAfterQuarantine: recoveredScore,
      replayCount: attribution.replayCount,
      cacheHits: attribution.cacheHits,
      culprits: attribution.culprits.map((c) => ({
        id: c.id,
        fileName: c.fileName,
        sessionId: c.sessionId,
        text: c.text,
      })),
    };

    if (values.json) {
      console.log(JSON.stringify(output, null, 2));
    } else {
      const escalationNote = attribution.escalatedFromBisect ? " (escalated from bisect -> ddmin)" : "";
      console.log(
        `Attributed ${attribution.culprits.length} culprit(s) via ${attribution.strategyUsed}${escalationNote} in ${attribution.replayCount} replays (${attribution.cacheHits} cache hits):`,
      );
      for (const culprit of attribution.culprits) {
        console.log(`  - ${culprit.id} (${culprit.fileName}): ${culprit.text}`);
      }
      console.log(`Affected evals: ${regressionEvalIds.join(", ")}`);
      if (recoveredScore !== undefined) {
        console.log(`Quarantined culprit(s): score ${fullRun.score}% -> ${recoveredScore}%`);
      }
    }
    return;
  }

  console.error(`Unknown command: ${command}\n`);
  console.error(HELP_TEXT);
  process.exit(1);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
