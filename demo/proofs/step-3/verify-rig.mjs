import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const repositoryRoot = new URL("../../../", import.meta.url);
const proofDir = new URL("./", import.meta.url);
const videoDir = new URL("video/", proofDir);
mkdirSync(videoDir, { recursive: true });

const timeline = JSON.parse(readFileSync(new URL("../../timeline.json", import.meta.url), "utf8"));
const expectedStates = timeline.events.map((event) => event.state);
const server = spawn(
  "pnpm",
  ["exec", "vite", "--config", "packages/dashboard/vite.config.ts"],
  { cwd: repositoryRoot, stdio: ["ignore", "pipe", "pipe"] },
);

const waitForServer = async () => {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      if ((await fetch("http://127.0.0.1:4173")).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Dashboard server did not start");
};

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: videoDir.pathname, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/?state=healthy", { waitUntil: "networkidle" });

  const observed = [await page.evaluate(() => window.suspectDemo.getState())];
  const invalidTransitionBlocked = await page.evaluate(() => {
    try {
      window.suspectDemo.transition("bisecting");
      return false;
    } catch {
      return true;
    }
  });

  for (const state of expectedStates.slice(1)) {
    const observedState = await page.evaluate((next) => window.suspectDemo.transition(next), state);
    observed.push(observedState);
    await page.waitForTimeout(180);
  }

  await page.screenshot({ path: new URL("final-title.png", proofDir).pathname });
  await context.close();

  const videoFiles = (await readdir(videoDir)).filter((file) => file.endsWith(".webm"));
  if (videoFiles.length !== 1) throw new Error(`Expected one video, found ${videoFiles.length}`);
  renameSync(new URL(videoFiles[0], videoDir), new URL("state-walk.webm", proofDir));

  const ok =
    invalidTransitionBlocked &&
    observed.length === expectedStates.length &&
    observed.every((state, index) => state === expectedStates[index]);
  const result = { ok, invalidTransitionBlocked, expectedStates, observed };
  writeFileSync(new URL("result.json", proofDir), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
  if (!ok) process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}

