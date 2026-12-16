import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { FileMemoryStore, InMemoryStore, JsonlMemoryStore, openMemoryStore } from "../src/index.ts";

test("FileMemoryStore reads both frontmatter and plain Markdown memory files and supports reversible unquarantine", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sm-md-"));
  try {
    const quarantinePath = join(dir, "quarantine.json");
    await writeFile(
      join(dir, "01-structured.md"),
      "---\nid: structured-1\nsessionId: 7\ncreatedAt: 2026-08-21T10:00:00Z\n---\n\nAlways honor Retry-After.\n",
    );
    await writeFile(join(dir, "02-plain-claude-note.md"), "Remember to run pnpm test before pushing.\n");

    const store = new FileMemoryStore(dir, quarantinePath);
    const memories = await store.list();
    assert.equal(memories.length, 2);
    assert.equal(memories[0].id, "structured-1");
    assert.equal(memories[0].sessionId, 7);
    assert.equal(memories[1].id, "02-plain-claude-note");
    assert.match(memories[1].text, /pnpm test/);

    await store.quarantine("02-plain-claude-note");
    assert.deepEqual(await store.getQuarantinedIds(), ["02-plain-claude-note"]);
    const injectedWhileQuarantined = await store.inject(memories);
    assert.ok(injectedWhileQuarantined.includes("structured-1"));
    assert.ok(!injectedWhileQuarantined.includes("02-plain-claude-note"));

    await store.unquarantine("02-plain-claude-note");
    assert.deepEqual(await store.getQuarantinedIds(), []);
    const injectedAfterUnquarantine = await store.inject(memories);
    assert.ok(injectedAfterUnquarantine.includes("02-plain-claude-note"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("JsonlMemoryStore parses text, content, and memory fields and openMemoryStore auto-detects .jsonl", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sm-jsonl-"));
  try {
    const jsonlPath = join(dir, "memories.jsonl");
    const quarantinePath = join(dir, "quarantine.json");
    await writeFile(
      jsonlPath,
      [
        JSON.stringify({ id: "m1", text: "First memory", sessionId: 1 }),
        JSON.stringify({ id: "m2", content: "Second memory from Mem0-like export", sessionId: 2 }),
        JSON.stringify({ memory: "Third memory with auto ID" }),
      ].join("\n") + "\n",
    );

    const store = await openMemoryStore(jsonlPath, quarantinePath);
    assert.ok(store instanceof JsonlMemoryStore);
    const memories = await store.list();
    assert.equal(memories.length, 3);
    assert.equal(memories[0].id, "m1");
    assert.equal(memories[1].text, "Second memory from Mem0-like export");
    assert.equal(memories[2].id, "memory-3");

    await store.quarantine("m2");
    const ctx = await store.inject(memories);
    assert.ok(ctx.includes("First memory"));
    assert.ok(!ctx.includes("Mem0-like export"));
    assert.ok(ctx.includes("Third memory with auto ID"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("InMemoryStore supports quarantine, unquarantine, and reset", async () => {
  const store = new InMemoryStore([
    { id: "a", text: "alpha", sessionId: 1, createdAt: "2026-01-01T00:00:00Z", fileName: "a.md" },
    { id: "b", text: "beta", sessionId: 2, createdAt: "2026-01-02T00:00:00Z", fileName: "b.md" },
  ]);
  await store.quarantine("a");
  assert.deepEqual(await store.getQuarantinedIds(), ["a"]);
  assert.ok(!(await store.inject(await store.list())).includes("alpha"));
  await store.unquarantine("a");
  assert.deepEqual(await store.getQuarantinedIds(), []);
  await store.quarantine("b");
  await store.reset();
  assert.deepEqual(await store.getQuarantinedIds(), []);
});
