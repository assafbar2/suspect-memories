import { existsSync, readFileSync } from "node:fs";

const discovery = readFileSync(new URL("../../DISCOVERY.md", import.meta.url), "utf8");
const fixtureUrls = [
  new URL("../../../fixtures/sanitized-memories/memory-01.md", import.meta.url),
  new URL("../../../fixtures/sanitized-memories/memory-17.md", import.meta.url),
  new URL("../../../fixtures/sanitized-memories/memory-32.md", import.meta.url),
];
const missingFixtures = fixtureUrls.filter((url) => !existsSync(url)).map(String);
const fixtures = fixtureUrls.filter((url) => existsSync(url)).map((url) => readFileSync(url, "utf8"));
const forbiddenTokens = ["OPENAI_API_KEY=", "sk-", "/Users/", "~/.codex/memory"];
const leakedTokens = forbiddenTokens.filter((token) => fixtures.some((fixture) => fixture.includes(token)));

const ok =
  discovery.includes("SANITIZED FIXTURES READY") &&
  discovery.includes("Live memory access | Not attempted") &&
  missingFixtures.length === 0 &&
  leakedTokens.length === 0;

console.log(JSON.stringify({ ok, fixtureCount: fixtures.length, missingFixtures, leakedTokens }, null, 2));
if (!ok) process.exit(1);

