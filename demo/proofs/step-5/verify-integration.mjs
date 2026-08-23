import { readFileSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { chromium } from "playwright";

const repositoryRoot = new URL("../../../", import.meta.url);
const traceRun = spawnSync("pnpm", ["core:trace"], {
  cwd: repositoryRoot,
  encoding: "utf8",
  env: { ...process.env, DEMO_OFFLINE: "1", OPENAI_API_KEY: "" },
});
if (traceRun.status !== 0) {
  process.stderr.write(traceRun.stderr);
  process.exit(traceRun.status ?? 1);
}

const expectedTrace = JSON.parse(readFileSync(new URL("../../generated/core-trace.json", import.meta.url), "utf8"));
const dashboardSource = readFileSync(new URL("../../../packages/dashboard/src/main.ts", import.meta.url), "utf8");
const forbiddenSeededResults = [
  "Learned: DialTone rate limits are per endpoint",
  "const bisectLines",
  "return 92",
  "return 58",
].filter((token) => dashboardSource.includes(token));

const server = spawn(
  "pnpm",
  ["exec", "vite", "--config", "packages/dashboard/vite.config.ts"],
  { cwd: repositoryRoot, stdio: ["ignore", "pipe", "pipe"] },
);

const waitForServer = async () => {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      if ((await fetch("http://127.0.0.1:4173/core-trace.json")).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Integrated dashboard server did not start");
};

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const rehearsals = [];

  for (let pass = 1; pass <= 2; pass += 1) {
    await page.goto("http://127.0.0.1:4173/?state=healthy", { waitUntil: "networkidle" });
    const browserTrace = await page.evaluate(() => window.suspectDemo.getTrace());
    const states = browserTrace.events.map((event) => event.state);
    const observed = [await page.evaluate(() => window.suspectDemo.getState())];
    let evidenceReceipt;

    for (const state of states.slice(1)) {
      observed.push(await page.evaluate((next) => window.suspectDemo.transition(next), state));
      if (state === "suspect_found") {
        const quote = await page.locator(".suspect-card blockquote").textContent();
        if (!quote?.includes(browserTrace.suspect.text)) throw new Error("UI suspect does not match core trace");
      }
      if (state === "resolved") {
        const score = await page.locator(".score span").textContent();
        if (Number(score) !== browserTrace.scores.recovered) throw new Error("UI recovery score does not match core trace");
        if (pass === 2) await page.screenshot({ path: new URL("resolved-from-core.png", import.meta.url).pathname });
      }
      if (state === "meta") {
        evidenceReceipt = await page.evaluate(() => {
          const value = (field) => document.querySelector(`[data-receipt-field="${field}"]`)?.getAttribute("data-receipt-value");
          return {
            source: document.querySelector(".evidence-receipt")?.getAttribute("data-receipt-source"),
            scores: {
              healthy: Number(value("healthy-score")),
              regressed: Number(value("regressed-score")),
              recovered: Number(value("recovered-score")),
            },
            suspect: {
              id: value("suspect-id"),
              fileName: value("suspect-file"),
              sessionId: Number(value("source-session")),
            },
            replayCount: Number(value("replay-count")),
            affectedEvalIds: JSON.parse(value("affected-evals") ?? "[]"),
            quarantine: {
              status: value("quarantine-status"),
              memoryId: value("quarantined-memory-id"),
              reversible: value("quarantine-reversible") === "true",
              sourcePreserved: value("source-preserved") === "true",
            },
          };
        });
      }
      await page.waitForTimeout(60);
    }

    rehearsals.push({
      pass,
      states,
      observed,
      traceMatchesDisk: JSON.stringify(browserTrace) === JSON.stringify(expectedTrace),
      evidenceReceipt,
      receiptMatchesTrace:
        evidenceReceipt?.source === "core-trace" &&
        JSON.stringify({
          scores: evidenceReceipt.scores,
          suspect: evidenceReceipt.suspect,
          replayCount: evidenceReceipt.replayCount,
          affectedEvalIds: evidenceReceipt.affectedEvalIds,
          quarantine: evidenceReceipt.quarantine,
        }) === JSON.stringify(browserTrace.evidenceReceipt),
    });
  }

  await page.goto("http://127.0.0.1:4173/?state=healthy", { waitUntil: "networkidle" });
  const maliciousMemory = '<img src=x onerror="window.__memoryMarkupExecuted=true">';
  await page.evaluate((value) => {
    window.suspectDemo.getTrace().suspect.text = value;
    window.suspectDemo.getTrace().suspect.fileName = "<script>unsafe</script>.md";
  }, maliciousMemory);
  for (const state of expectedTrace.events.map((event) => event.state).slice(1, 5)) {
    await page.evaluate((next) => window.suspectDemo.transition(next), state);
  }
  const memoryMarkupEscaped = await page.evaluate((expectedText) => ({
    textPreserved: document.querySelector(".suspect-card blockquote")?.textContent?.includes(expectedText) ?? false,
    injectedElementCount: document.querySelectorAll(".suspect-card img, .suspect-card script").length,
    executed: Boolean(window.__memoryMarkupExecuted),
  }), maliciousMemory);

  await page.goto("http://127.0.0.1:4173/?state=healthy", { waitUntil: "networkidle" });
  const maliciousReceipt = '<img src=x onerror="window.__receiptMarkupExecuted=true">';
  await page.evaluate((value) => {
    window.suspectDemo.getTrace().evidenceReceipt.suspect.id = value;
    window.suspectDemo.getTrace().evidenceReceipt.suspect.fileName = `<script>${value}</script>.md`;
    window.suspectDemo.getTrace().evidenceReceipt.affectedEvalIds = [value];
  }, maliciousReceipt);
  for (const state of expectedTrace.events.map((event) => event.state).slice(1, 9)) {
    await page.evaluate((next) => window.suspectDemo.transition(next), state);
  }
  const receiptMarkupEscaped = await page.evaluate((expectedText) => ({
    textPreserved: document.querySelector(".evidence-receipt")?.textContent?.includes(expectedText) ?? false,
    injectedElementCount: document.querySelectorAll(".evidence-receipt img, .evidence-receipt script").length,
    executed: Boolean(window.__receiptMarkupExecuted),
  }), maliciousReceipt);

  const ok =
    forbiddenSeededResults.length === 0 &&
    memoryMarkupEscaped.textPreserved &&
    memoryMarkupEscaped.injectedElementCount === 0 &&
    !memoryMarkupEscaped.executed &&
    receiptMarkupEscaped.textPreserved &&
    receiptMarkupEscaped.injectedElementCount === 0 &&
    !receiptMarkupEscaped.executed &&
    rehearsals.every(
      (rehearsal) =>
        rehearsal.traceMatchesDisk &&
        rehearsal.receiptMatchesTrace &&
        JSON.stringify(rehearsal.states) === JSON.stringify(rehearsal.observed),
    );
  const result = {
    ok,
    forbiddenSeededResults,
    scores: expectedTrace.scores,
    suspect: expectedTrace.suspect.id,
    replayCount: expectedTrace.replayCount,
    memoryMarkupEscaped,
    receiptMarkupEscaped,
    rehearsals,
  };
  writeFileSync(new URL("result.json", import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
  if (!ok) process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
