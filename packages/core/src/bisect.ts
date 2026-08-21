import { runExam } from "./exam.ts";
import type { FileMemoryStore } from "./memory-store.ts";
import type { BisectResult, ExamItem, Memory } from "./types.ts";

export const bisectMemories = async (
  store: FileMemoryStore,
  memories: Memory[],
  exam: ExamItem[],
  regressionEvalIds: string[],
): Promise<BisectResult> => {
  if (memories.length === 0) throw new Error("Cannot bisect an empty memory list");
  if (regressionEvalIds.length === 0) throw new Error("Cannot bisect without regression-specific evals");

  let candidates = [...memories];
  const rounds = [];

  while (candidates.length > 1) {
    const inputCount = candidates.length;
    const split = Math.floor(inputCount / 2);
    const tested = candidates.slice(0, split);
    const other = candidates.slice(split);
    const replay = await runExam(store, tested, exam, regressionEvalIds);
    const reproduced = replay.results.every((result) => !result.passed);
    candidates = reproduced ? tested : other;
    rounds.push({
      round: rounds.length + 1,
      inputCount,
      testedCount: tested.length,
      remainingCount: candidates.length,
      reproduced,
      remainingIds: candidates.map((memory) => memory.id),
    });
  }

  const verification = await runExam(store, candidates, exam, regressionEvalIds);
  if (!verification.results.every((result) => !result.passed)) {
    throw new Error(`Smallest candidate ${candidates[0].id} did not reproduce the regression`);
  }

  return { suspect: candidates[0], replayCount: rounds.length, rounds };
};

