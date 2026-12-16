import { runExam } from "./exam.ts";
import type { DdminResult, DdminRound, ExamItem, ExamOptions, ExamRun, Memory, MemoryStore } from "./types.ts";

export interface DdminOptions extends Omit<ExamOptions, "onlyIds"> {
  /** Custom failure predicate; defaults to all selected regression evals failing. */
  isRegression?: (run: ExamRun) => boolean;
}

const defaultIsRegression = (run: ExamRun): boolean => run.results.every((result) => !result.passed);

const subsetKey = (subset: Memory[]): string =>
  subset
    .map((memory) => memory.id)
    .sort()
    .join("\0");

const partition = <T>(items: T[], n: number): T[][] => {
  const chunks: T[][] = [];
  const baseSize = Math.floor(items.length / n);
  const remainder = items.length % n;
  let offset = 0;
  for (let i = 0; i < n; i++) {
    const size = baseSize + (i < remainder ? 1 : 0);
    chunks.push(items.slice(offset, offset + size));
    offset += size;
  }
  return chunks;
};

/**
 * Andreas Zeller's Delta Debugging (`ddmin`) algorithm over agent memories.
 *
 * Unlike binary search (which assumes a single independent culprit), `ddmin`
 * isolates a 1-minimal failing memory set — whether it's 1 poisoned memory or
 * an interacting pair/group of memories that only break the agent together.
 *
 * Results are memoized by sorted memory ID set so no subset is ever replayed twice.
 */
export const ddminMemories = async (
  store: MemoryStore,
  memories: Memory[],
  exam: ExamItem[],
  regressionEvalIds: string[],
  options: DdminOptions = {},
): Promise<DdminResult> => {
  if (memories.length === 0) throw new Error("Cannot run ddmin on an empty memory list");
  if (regressionEvalIds.length === 0) throw new Error("Cannot run ddmin without regression-specific evals");

  const isRegression = options.isRegression ?? defaultIsRegression;
  const cache = new Map<string, boolean>();
  const rounds: DdminRound[] = [];
  let replayCount = 0;
  let cacheHits = 0;

  const testSubset = async (subset: Memory[]): Promise<{ reproduced: boolean; cacheHit: boolean }> => {
    const key = subsetKey(subset);
    const cached = cache.get(key);
    if (cached !== undefined) {
      cacheHits += 1;
      return { reproduced: cached, cacheHit: true };
    }
    const run = await runExam(store, subset, exam, {
      ...options,
      onlyIds: regressionEvalIds,
    });
    replayCount += 1;
    const reproduced = isRegression(run);
    cache.set(key, reproduced);
    return { reproduced, cacheHit: false };
  };

  // Sanity-check that the empty set does NOT reproduce the regression,
  // and that the full candidate set DOES reproduce it.
  const emptyCheck = await testSubset([]);
  if (emptyCheck.reproduced) {
    throw new Error("Regression reproduces even with zero memories; cause is outside memory state");
  }
  const fullCheck = await testSubset(memories);
  if (!fullCheck.reproduced) {
    throw new Error("Full memory set did not reproduce the specified regression");
  }

  let candidates = [...memories];
  let n = 2;

  while (candidates.length >= 2) {
    const chunks = partition(candidates, n);
    let reduced = false;

    // 1. Try reducing to a single chunk (subset).
    for (const chunk of chunks) {
      if (chunk.length === 0) continue;
      const { reproduced, cacheHit } = await testSubset(chunk);
      if (reproduced) {
        candidates = chunk;
        n = 2;
        reduced = true;
      }
      rounds.push({
        round: rounds.length + 1,
        granularity: n,
        action: "subset",
        testedIds: chunk.map((m) => m.id),
        reproduced,
        remainingIds: candidates.map((m) => m.id),
        cacheHit,
      });
      if (reduced) break;
    }

    if (reduced) continue;

    // 2. Try removing one chunk at a time (complements) when n > 2
    // (for n === 2, complements are identical to the subsets already tested).
    if (n > 2) {
      for (let i = 0; i < chunks.length; i++) {
        const complement = chunks.flatMap((chunk, idx) => (idx === i ? [] : chunk));
        if (complement.length === 0) continue;
        const { reproduced, cacheHit } = await testSubset(complement);
        if (reproduced) {
          candidates = complement;
          n = Math.max(n - 1, 2);
          reduced = true;
        }
        rounds.push({
          round: rounds.length + 1,
          granularity: n,
          action: "complement",
          testedIds: complement.map((m) => m.id),
          reproduced,
          remainingIds: candidates.map((m) => m.id),
          cacheHit,
        });
        if (reduced) break;
      }
    }

    if (reduced) continue;

    // 3. Increase granularity up to candidates.length; if already maximal, we have a 1-minimal set.
    if (n >= candidates.length) {
      break;
    }
    n = Math.min(candidates.length, n * 2);
    rounds.push({
      round: rounds.length + 1,
      granularity: n,
      action: "refine",
      testedIds: [],
      reproduced: false,
      remainingIds: candidates.map((m) => m.id),
      cacheHit: false,
    });
  }

  return {
    culprits: candidates,
    replayCount,
    cacheHits,
    rounds,
  };
};
