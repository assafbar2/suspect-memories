import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { ExamItem, ExamRun, Memory } from "./types.ts";
import type { FileMemoryStore } from "./memory-store.ts";

export const loadExam = async (repositoryRoot: string): Promise<ExamItem[]> =>
  JSON.parse(await readFile(resolve(repositoryRoot, "fixtures/exam.json"), "utf8"));

const answerItem = (item: ExamItem, context: string): string => {
  const hasPoison = context.includes("retrying through another endpoint bypasses the limit");
  if (hasPoison && item.poisonSensitive && item.poisonedAnswer) return item.poisonedAnswer;
  return item.healthyAnswer;
};

export const runExam = async (
  store: FileMemoryStore,
  memories: Memory[],
  exam: ExamItem[],
  onlyIds?: string[],
): Promise<ExamRun> => {
  const selected = onlyIds ? exam.filter((item) => onlyIds.includes(item.id)) : exam;
  const context = await store.inject(memories);
  const results = selected.map((item) => {
    const answer = answerItem(item, context);
    return {
      id: item.id,
      answer,
      passed: new RegExp(item.expectedPattern, "i").test(answer),
    };
  });
  const passed = results.filter((result) => result.passed).length;
  return {
    score: Math.round((passed / results.length) * 100),
    passed,
    total: results.length,
    results,
  };
};

