import { ddminMemories } from "./ddmin.ts";
import { runExam } from "./exam.ts";
import type {
  AttributionResult,
  AttributionStrategy,
  BisectResult,
  BisectRound,
  ExamItem,
  ExamOptions,
  ExamRun,
  Memory,
  MemoryStore,
} from "./types.ts";

export interface BisectOptions extends Omit<ExamOptions, "onlyIds"> {
  /** Custom failure predicate; defaults to all selected regression evals failing. */
  isRegression?: (run: ExamRun) => boolean;
}

const defaultIsRegression = (run: ExamRun): boolean => run.results.every((result) => !result.passed);

export const bisectMemories = async (
  store: MemoryStore,
  memories: Memory[],
  exam: ExamItem[],
  regressionEvalIds: string[],
  options: BisectOptions = {},
): Promise<BisectResult> => {
  if (memories.length === 0) throw new Error("Cannot bisect an empty memory list");
  if (regressionEvalIds.length === 0) throw new Error("Cannot bisect without regression-specific evals");

  const isRegression = options.isRegression ?? defaultIsRegression;
  let candidates = [...memories];
  const rounds: BisectRound[] = [];

  while (candidates.length > 1) {
    const inputCount = candidates.length;
    const split = Math.floor(inputCount / 2);
    const tested = candidates.slice(0, split);
    const other = candidates.slice(split);
    const replay = await runExam(store, tested, exam, {
      ...options,
      onlyIds: regressionEvalIds,
    });
    const reproduced = isRegression(replay);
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

  const verification = await runExam(store, candidates, exam, {
    ...options,
    onlyIds: regressionEvalIds,
  });
  if (!isRegression(verification)) {
    throw new Error(`Smallest candidate ${candidates[0].id} did not reproduce the regression`);
  }

  return { suspect: candidates[0], replayCount: rounds.length, rounds };
};

export interface AttributionOptions extends BisectOptions {
  /**
   * - `"bisect"`: O(log N) single-culprit binary search.
   * - `"ddmin"`: Delta debugging for single or multi-memory interacting culprits.
   * - `"auto"` (default): tries fast binary bisect first and automatically escalates
   *   to `ddmin` if no single memory reproduces the regression on its own.
   */
  strategy?: AttributionStrategy;
}

export const attributeRegression = async (
  store: MemoryStore,
  memories: Memory[],
  exam: ExamItem[],
  regressionEvalIds: string[],
  options: AttributionOptions = {},
): Promise<AttributionResult> => {
  const strategy = options.strategy ?? "auto";

  if (strategy === "ddmin") {
    const ddmin = await ddminMemories(store, memories, exam, regressionEvalIds, options);
    return {
      strategyUsed: "ddmin",
      escalatedFromBisect: false,
      culprits: ddmin.culprits,
      replayCount: ddmin.replayCount,
      cacheHits: ddmin.cacheHits,
      ddminRounds: ddmin.rounds,
    };
  }

  if (strategy === "bisect") {
    const bisect = await bisectMemories(store, memories, exam, regressionEvalIds, options);
    return {
      strategyUsed: "bisect",
      escalatedFromBisect: false,
      culprits: [bisect.suspect],
      replayCount: bisect.replayCount,
      cacheHits: 0,
      bisectRounds: bisect.rounds,
    };
  }

  // "auto": try O(log N) bisect first; if an interacting multi-memory pair causes
  // the single-candidate verification to fail, escalate seamlessly to ddmin.
  try {
    const bisect = await bisectMemories(store, memories, exam, regressionEvalIds, options);
    return {
      strategyUsed: "bisect",
      escalatedFromBisect: false,
      culprits: [bisect.suspect],
      replayCount: bisect.replayCount,
      cacheHits: 0,
      bisectRounds: bisect.rounds,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes("did not reproduce the regression")) {
      throw error;
    }
    const ddmin = await ddminMemories(store, memories, exam, regressionEvalIds, options);
    return {
      strategyUsed: "ddmin",
      escalatedFromBisect: true,
      culprits: ddmin.culprits,
      replayCount: ddmin.replayCount,
      cacheHits: ddmin.cacheHits,
      ddminRounds: ddmin.rounds,
    };
  }
};
