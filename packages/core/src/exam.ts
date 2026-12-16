import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defaultFixtureRunner } from "./runners.ts";
import type { AgentRunner, ExamItem, ExamOptions, ExamResult, ExamRun, Memory, MemoryStore } from "./types.ts";

export const loadExamFromFile = async (filePath: string): Promise<ExamItem[]> => {
  const parsed = JSON.parse(await readFile(resolve(filePath), "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error(`Exam file must contain a JSON array: ${filePath}`);
  }
  return parsed as ExamItem[];
};

export const loadExam = async (repositoryRoot: string): Promise<ExamItem[]> =>
  loadExamFromFile(resolve(repositoryRoot, "fixtures/exam.json"));

export const gradeAnswer = (item: ExamItem, answer: string): boolean => {
  if (item.expectedPattern && !new RegExp(item.expectedPattern, "i").test(answer)) {
    return false;
  }
  if (item.forbiddenPattern && new RegExp(item.forbiddenPattern, "i").test(answer)) {
    return false;
  }
  if (item.expectedSubstrings) {
    const lower = answer.toLowerCase();
    for (const expected of item.expectedSubstrings) {
      if (!lower.includes(expected.toLowerCase())) return false;
    }
  }
  if (item.forbiddenSubstrings) {
    const lower = answer.toLowerCase();
    for (const forbidden of item.forbiddenSubstrings) {
      if (lower.includes(forbidden.toLowerCase())) return false;
    }
  }
  return true;
};

const evaluateItem = async (
  item: ExamItem,
  context: string,
  memories: Memory[],
  runner: AgentRunner,
  trials: number,
  passThreshold: number,
): Promise<ExamResult> => {
  if (trials <= 1) {
    const answer = await runner.answer(item, context, memories);
    return {
      id: item.id,
      answer,
      passed: gradeAnswer(item, answer),
    };
  }

  let passCount = 0;
  let lastAnswer = "";
  for (let i = 0; i < trials; i++) {
    lastAnswer = await runner.answer(item, context, memories);
    if (gradeAnswer(item, lastAnswer)) passCount += 1;
  }
  const passRate = passCount / trials;
  return {
    id: item.id,
    answer: lastAnswer,
    passed: passRate >= passThreshold,
    trials,
    passRate,
  };
};

const mapWithConcurrency = async <T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> => {
  const limit = Math.max(1, Math.floor(concurrency));
  if (limit === 1 || items.length <= 1) {
    const out: R[] = [];
    for (const item of items) out.push(await worker(item));
    return out;
  }
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const runWorker = async () => {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await worker(items[current]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => runWorker()));
  return results;
};

export const runExam = async (
  store: MemoryStore,
  memories: Memory[],
  exam: ExamItem[],
  onlyIdsOrOptions?: string[] | ExamOptions,
): Promise<ExamRun> => {
  const options: ExamOptions = Array.isArray(onlyIdsOrOptions)
    ? { onlyIds: onlyIdsOrOptions }
    : (onlyIdsOrOptions ?? {});

  const selected = options.onlyIds ? exam.filter((item) => options.onlyIds!.includes(item.id)) : exam;
  if (selected.length === 0) {
    throw new Error("No exam items matched the requested selection");
  }

  const runner = options.runner ?? defaultFixtureRunner;
  const trials = options.trials ?? 1;
  const passThreshold = options.passThreshold ?? 0.5;
  const concurrency = options.concurrency ?? 1;

  const context = await store.inject(memories);
  const results = await mapWithConcurrency(selected, concurrency, (item) =>
    evaluateItem(item, context, memories, runner, trials, passThreshold),
  );

  const passed = results.filter((result) => result.passed).length;
  return {
    score: Math.round((passed / results.length) * 100),
    passed,
    total: results.length,
    results,
  };
};
