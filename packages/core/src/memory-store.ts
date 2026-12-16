import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, resolve } from "node:path";
import type { Memory, MemoryStore } from "./types.ts";

const readQuarantineFile = async (quarantinePath: string): Promise<string[]> => {
  try {
    const parsed = JSON.parse(await readFile(quarantinePath, "utf8"));
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
      throw new Error("Quarantine state must be an array of memory IDs");
    }
    return parsed;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
};

const writeQuarantineFile = async (quarantinePath: string, ids: Iterable<string>): Promise<void> => {
  await mkdir(dirname(quarantinePath), { recursive: true });
  await writeFile(quarantinePath, `${JSON.stringify([...new Set(ids)].sort(), null, 2)}\n`);
};

export const formatMemoriesForPrompt = (subset: Memory[], quarantinedIds: ReadonlySet<string>): string =>
  subset
    .filter((memory) => !quarantinedIds.has(memory.id))
    .map((memory) => `<memory id="${memory.id}" session="${memory.sessionId}">\n${memory.text}\n</memory>`)
    .join("\n\n");

const parseFrontmatterMemory = (fileName: string, source: string): Memory => {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) throw new Error(`Malformed memory fixture: ${fileName}`);

  const metadata = Object.fromEntries(
    match[1]
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line) => {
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

const parseMarkdownMemory = async (
  filePath: string,
  fileName: string,
  index: number,
  allowPlainMarkdown: boolean,
): Promise<Memory> => {
  const source = await readFile(filePath, "utf8");
  if (/^---\r?\n/.test(source) || !allowPlainMarkdown) {
    return parseFrontmatterMemory(fileName, source);
  }
  const fileStat = await stat(filePath);
  const id = basename(fileName, extname(fileName));
  return {
    id,
    text: source.trim(),
    sessionId: index + 1,
    createdAt: fileStat.mtime.toISOString(),
    fileName,
  };
};

export interface FileMemoryStoreOptions {
  /** Allow plain Markdown files without YAML frontmatter (e.g. Claude/Cursor memory dirs). Defaults to true. */
  allowPlainMarkdown?: boolean;
}

export class FileMemoryStore implements MemoryStore {
  private readonly allowPlainMarkdown: boolean;

  constructor(
    private readonly memoryRoot: string,
    private readonly quarantinePath: string,
    options: FileMemoryStoreOptions = {},
  ) {
    this.allowPlainMarkdown = options.allowPlainMarkdown ?? true;
  }

  async list(): Promise<Memory[]> {
    const files = (await readdir(this.memoryRoot))
      .filter((file) => file.endsWith(".md"))
      .sort();
    return Promise.all(
      files.map((file, index) =>
        parseMarkdownMemory(resolve(this.memoryRoot, file), file, index, this.allowPlainMarkdown),
      ),
    );
  }

  async inject(subset: Memory[]): Promise<string> {
    const quarantined = new Set(await this.getQuarantinedIds());
    return formatMemoriesForPrompt(subset, quarantined);
  }

  async quarantine(id: string): Promise<void> {
    const ids = new Set(await this.getQuarantinedIds());
    ids.add(id);
    await writeQuarantineFile(this.quarantinePath, ids);
  }

  async unquarantine(id: string): Promise<void> {
    const ids = new Set(await this.getQuarantinedIds());
    ids.delete(id);
    await writeQuarantineFile(this.quarantinePath, ids);
  }

  async reset(): Promise<void> {
    await writeQuarantineFile(this.quarantinePath, []);
  }

  async getQuarantinedIds(): Promise<string[]> {
    return readQuarantineFile(this.quarantinePath);
  }
}

export class JsonlMemoryStore implements MemoryStore {
  constructor(
    private readonly jsonlPath: string,
    private readonly quarantinePath: string,
  ) {}

  async list(): Promise<Memory[]> {
    const raw = await readFile(this.jsonlPath, "utf8");
    const fileName = basename(this.jsonlPath);
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    return lines.map((line, index) => {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(line) as Record<string, unknown>;
      } catch {
        throw new Error(`Invalid JSON on line ${index + 1} of ${fileName}`);
      }
      const text =
        typeof parsed.text === "string"
          ? parsed.text
          : typeof parsed.content === "string"
            ? parsed.content
            : typeof parsed.memory === "string"
              ? parsed.memory
              : null;
      if (!text) {
        throw new Error(`JSONL memory on line ${index + 1} must have a string "text", "content", or "memory" field`);
      }
      const id = typeof parsed.id === "string" && parsed.id.trim() ? parsed.id.trim() : `memory-${index + 1}`;
      const sessionId =
        typeof parsed.sessionId === "number" && Number.isFinite(parsed.sessionId) ? parsed.sessionId : index + 1;
      const createdAt = typeof parsed.createdAt === "string" ? parsed.createdAt : new Date(0).toISOString();
      return {
        id,
        text: text.trim(),
        sessionId,
        createdAt,
        fileName: `${fileName}:${index + 1}`,
      };
    });
  }

  async inject(subset: Memory[]): Promise<string> {
    const quarantined = new Set(await this.getQuarantinedIds());
    return formatMemoriesForPrompt(subset, quarantined);
  }

  async quarantine(id: string): Promise<void> {
    const ids = new Set(await this.getQuarantinedIds());
    ids.add(id);
    await writeQuarantineFile(this.quarantinePath, ids);
  }

  async unquarantine(id: string): Promise<void> {
    const ids = new Set(await this.getQuarantinedIds());
    ids.delete(id);
    await writeQuarantineFile(this.quarantinePath, ids);
  }

  async reset(): Promise<void> {
    await writeQuarantineFile(this.quarantinePath, []);
  }

  async getQuarantinedIds(): Promise<string[]> {
    return readQuarantineFile(this.quarantinePath);
  }
}

export class InMemoryStore implements MemoryStore {
  private readonly quarantined = new Set<string>();

  constructor(
    private readonly memories: Memory[],
    initialQuarantinedIds: string[] = [],
  ) {
    for (const id of initialQuarantinedIds) this.quarantined.add(id);
  }

  async list(): Promise<Memory[]> {
    return [...this.memories];
  }

  async inject(subset: Memory[]): Promise<string> {
    return formatMemoriesForPrompt(subset, this.quarantined);
  }

  async quarantine(id: string): Promise<void> {
    this.quarantined.add(id);
  }

  async unquarantine(id: string): Promise<void> {
    this.quarantined.delete(id);
  }

  async reset(): Promise<void> {
    this.quarantined.clear();
  }

  async getQuarantinedIds(): Promise<string[]> {
    return [...this.quarantined].sort();
  }
}

export const openMemoryStore = async (sourcePath: string, quarantinePath: string): Promise<MemoryStore> => {
  const resolved = resolve(sourcePath);
  const info = await stat(resolved);
  if (info.isDirectory()) {
    return new FileMemoryStore(resolved, resolve(quarantinePath));
  }
  if (resolved.endsWith(".jsonl") || resolved.endsWith(".ndjson")) {
    return new JsonlMemoryStore(resolved, resolve(quarantinePath));
  }
  throw new Error(
    `Unsupported memory source "${sourcePath}". Pass a directory of .md files or a .jsonl/.ndjson file.`,
  );
};

export const createDemoStore = (repositoryRoot: string): FileMemoryStore =>
  new FileMemoryStore(
    resolve(repositoryRoot, "demo/.codex-home/memory"),
    resolve(repositoryRoot, "demo/state/quarantine.json"),
    { allowPlainMarkdown: false },
  );

export const memoryRootName = (path: string): string => basename(path);
