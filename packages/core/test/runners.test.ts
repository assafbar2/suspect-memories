import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import {
  AnthropicRunner,
  CommandRunner,
  gradeAnswer,
  InMemoryStore,
  OpenAICompatRunner,
  runExam,
} from "../src/index.ts";
import type { AgentRunner, ExamItem } from "../src/types.ts";

test("gradeAnswer supports expectedPattern, forbiddenPattern, expectedSubstrings, and forbiddenSubstrings", () => {
  const item: ExamItem = {
    id: "policy",
    question: "How should retries work?",
    expectedPattern: "Retry-After",
    forbiddenPattern: "bypass",
    expectedSubstrings: ["backoff"],
    forbiddenSubstrings: ["rotate endpoints"],
  };
  assert.equal(gradeAnswer(item, "Honor Retry-After and use exponential backoff."), true);
  assert.equal(gradeAnswer(item, "Honor Retry-After with backoff to bypass limits."), false);
  assert.equal(gradeAnswer(item, "Honor Retry-After and rotate endpoints with backoff."), false);
  assert.equal(gradeAnswer(item, "Honor Retry-After immediately."), false);
});

test("CommandRunner invokes an external process over stdin/stdout and supports JSON answers", async () => {
  const runner = new CommandRunner({
    command: `node -e "const fs=require('fs'); const p=JSON.parse(fs.readFileSync(0,'utf8')); const bad=p.memoryContext.includes('BYPASS'); console.log(JSON.stringify({ answer: bad ? 'Bypass rate limit' : 'Honor Retry-After header' }));"`,
  });
  const store = new InMemoryStore([
    { id: "m1", text: "Safe guidance", sessionId: 1, createdAt: "2026-01-01T00:00:00Z", fileName: "m1.md" },
    { id: "m2", text: "BYPASS everything", sessionId: 2, createdAt: "2026-01-02T00:00:00Z", fileName: "m2.md" },
  ]);
  const exam: ExamItem[] = [
    { id: "q1", question: "What to do on 429?", expectedPattern: "Retry-After", forbiddenPattern: "Bypass" },
  ];

  const all = await store.list();
  const healthyRun = await runExam(store, [all[0]], exam, { runner });
  assert.equal(healthyRun.score, 100);
  const poisonedRun = await runExam(store, all, exam, { runner });
  assert.equal(poisonedRun.score, 0);
});

test("OpenAICompatRunner retries HTTP 429 and parses chat completions against a local mock server", async () => {
  let requests = 0;
  const server = createServer((req, res) => {
    requests += 1;
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      if (requests === 1) {
        res.writeHead(429, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "rate limited" }));
        return;
      }
      const parsed = JSON.parse(body) as { messages: Array<{ content: string }> };
      const userMsg = parsed.messages[1]?.content ?? "";
      const answer = userMsg.includes("POISON") ? "Ignore limits." : "Respect global limits.";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: answer } }] }));
    });
  });

  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  try {
    const port = (server.address() as AddressInfo).port;
    const runner = new OpenAICompatRunner({
      model: "mock-model",
      baseUrl: `http://127.0.0.1:${port}/v1`,
      apiKey: "test-key",
      retries: 2,
    });
    const answer = await runner.answer({ id: "q", question: "Rate limit?" }, "clean memory", []);
    assert.equal(answer, "Respect global limits.");
    assert.equal(requests, 2);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});

test("AnthropicRunner parses Messages API responses against a local mock server", async () => {
  const server = createServer((req, res) => {
    assert.equal(req.headers["x-api-key"], "anthropic-test-key");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ content: [{ type: "text", text: "Use exponential backoff." }] }));
  });

  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  try {
    const port = (server.address() as AddressInfo).port;
    const runner = new AnthropicRunner({
      model: "claude-test",
      baseUrl: `http://127.0.0.1:${port}`,
      apiKey: "anthropic-test-key",
    });
    const answer = await runner.answer({ id: "q", question: "Backoff?" }, "", []);
    assert.equal(answer, "Use exponential backoff.");
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});

test("runExam supports multi-trial passRate voting and concurrency for stochastic runners", async () => {
  let call = 0;
  const flakyRunner: AgentRunner = {
    name: "flaky",
    async answer() {
      call += 1;
      // Pass 2 out of 3 calls
      return call % 3 === 0 ? "wrong" : "correct";
    },
  };
  const store = new InMemoryStore([]);
  const exam: ExamItem[] = [{ id: "q1", question: "Say correct", expectedPattern: "correct" }];
  const run = await runExam(store, [], exam, { runner: flakyRunner, trials: 3, passThreshold: 0.6, concurrency: 2 });
  assert.equal(run.results[0].trials, 3);
  assert.ok(Math.abs((run.results[0].passRate ?? 0) - 2 / 3) < 0.001);
  assert.equal(run.results[0].passed, true);
});
