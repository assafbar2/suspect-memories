import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import type { Memory } from "./types.ts";

const parseMemory = (fileName: string, source: string): Memory => {
  const match = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`Malformed memory fixture: ${fileName}`);

  const metadata = Object.fromEntries(
    match[1].split("\n").map((line) => {
      const separator = line.indexOf(":");
      if (separator === -1) throw new Error(`Malformed memory metadata: ${fileName}`);
      return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
    }),
  );

  const sessionId = Number(metadata.sessionId);
  if (!metadata.id || !Number.isFinite(sessionId) || !metadata.createdAt) {
    throw new Error(`Incomplete memory metadata: ${fileName}`);
  }

  return {
    id: metadata.id,
    text: match[2].trim(),
    sessionId,
    createdAt: metadata.createdAt,
    fileName,
  };
};

export class FileMemoryStore {
  constructor(
    private readonly memoryRoot: string,
    private readonly quarantinePath: string,
  ) {}

  async list(): Promise<Memory[]> {
    const files = (await readdir(this.memoryRoot))
      .filter((file) => file.endsWith(".md"))
      .sort();
    return Promise.all(
      files.map(async (file) => parseMemory(file, await readFile(resolve(this.memoryRoot, file), "utf8"))),
    );
  }

  async inject(subset: Memory[]): Promise<string> {
    const quarantined = new Set(await this.getQuarantinedIds());
    return subset
      .filter((memory) => !quarantined.has(memory.id))
      .map((memory) => `<memory id="${memory.id}" session="${memory.sessionId}">\n${memory.text}\n</memory>`)
      .join("\n\n");
  }

  async quarantine(id: string): Promise<void> {
    const ids = new Set(await this.getQuarantinedIds());
    ids.add(id);
    await mkdir(dirname(this.quarantinePath), { recursive: true });
    await writeFile(this.quarantinePath, `${JSON.stringify([...ids].sort(), null, 2)}\n`);
  }

  async reset(): Promise<void> {
    await mkdir(dirname(this.quarantinePath), { recursive: true });
    await writeFile(this.quarantinePath, "[]\n");
  }

  async getQuarantinedIds(): Promise<string[]> {
    try {
      const parsed = JSON.parse(await readFile(this.quarantinePath, "utf8"));
      if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
        throw new Error("Quarantine state must be an array of memory IDs");
      }
      return parsed;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }
}

export const createDemoStore = (repositoryRoot: string): FileMemoryStore =>
  new FileMemoryStore(
    resolve(repositoryRoot, "demo/.codex-home/memory"),
    resolve(repositoryRoot, "demo/state/quarantine.json"),
  );

export const memoryRootName = (path: string): string => basename(path);

