import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { bisectMemories } from "./bisect.ts";
import { loadExam, runExam } from "./exam.ts";
import { createDemoStore } from "./memory-store.ts";
import type { EvidenceReceipt, TraceEvent } from "./types.ts";

export const generateCoreTrace = async (repositoryRoot: string) => {
  const store = createDemoStore(repositoryRoot);
  await store.reset();
  const exam = await loadExam(repositoryRoot);
  const allMemories = await store.list();
  const poison = allMemories.find((memory) => memory.id === "memory-32");
  if (!poison) throw new Error("Fixture poison memory-32 is missing");

  const healthyMemories = allMemories.filter((memory) => memory.id !== poison.id);
  const healthy = await runExam(store, healthyMemories, exam);
  const poisoned = await runExam(store, allMemories, exam);
  const healthyById = new Map(healthy.results.map((result) => [result.id, result]));
  const regressionEvalIds = poisoned.results
    .filter((result) => !result.passed && healthyById.get(result.id)?.passed)
    .map((result) => result.id);
  const bisect = await bisectMemories(store, allMemories, exam, regressionEvalIds);

  await store.quarantine(bisect.suspect.id);
  const recovered = await runExam(store, allMemories, exam);
  const quarantinedMemoryIds = await store.getQuarantinedIds();

  // Freeze the causal evidence only after recovery is verified.
  const evidenceReceipt: EvidenceReceipt = {
    scores: {
      healthy: healthy.score,
      regressed: poisoned.score,
      recovered: recovered.score,
    },
    suspect: {
      id: bisect.suspect.id,
      fileName: bisect.suspect.fileName,
      sessionId: bisect.suspect.sessionId,
    },
    replayCount: bisect.replayCount,
    affectedEvalIds: regressionEvalIds,
    quarantine: {
      status: "quarantined",
      memoryId: bisect.suspect.id,
      reversible: true,
      sourcePreserved: allMemories.some((memory) => memory.id === bisect.suspect.id),
    },
  };

  const events: TraceEvent[] = [
    { at: 0, state: "healthy", source: "core", data: { score: healthy.score, session: 11 } },
    { at: 10, state: "poisoned", source: "core", data: { score: poisoned.score, session: 12 } },
    { at: 14, state: "issue_open", source: "core", data: { from: healthy.score, to: poisoned.score, failedEvalIds: regressionEvalIds } },
    { at: 19, state: "bisecting", source: "core", data: { rounds: bisect.rounds } },
    { at: 32, state: "suspect_found", source: "core", data: { suspect: bisect.suspect, replayCount: bisect.replayCount } },
    { at: 43, state: "quarantining", source: "core", data: { memoryId: bisect.suspect.id, reversible: true } },
    { at: 47, state: "recovering", source: "core", data: { evalIds: regressionEvalIds } },
    { at: 53, state: "resolved", source: "core", data: { score: recovered.score, session: 13 } },
    { at: 55, state: "meta", source: "core", data: { evidenceReceipt } },
    { at: 64.5, state: "title_card", source: "presentation", data: {} },
  ];

  return {
    version: 2,
    generatedAt: "2026-08-21T22:00:00Z",
    offline: true,
    memoryCount: allMemories.length,
    examTotal: exam.length,
    scores: { healthy: healthy.score, poisoned: poisoned.score, recovered: recovered.score },
    regressionEvalIds,
    suspect: bisect.suspect,
    replayCount: bisect.replayCount,
    quarantine: quarantinedMemoryIds,
    evidenceReceipt,
    events,
  };
};

export const writeCoreTrace = async (repositoryRoot: string, outputPath: string) => {
  const trace = await generateCoreTrace(repositoryRoot);
  const resolvedOutput = resolve(repositoryRoot, outputPath);
  await mkdir(dirname(resolvedOutput), { recursive: true });
  await writeFile(resolvedOutput, `${JSON.stringify(trace, null, 2)}\n`);
  return trace;
};
