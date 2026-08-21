import { mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const states = [
  "healthy",
  "poisoned",
  "issue_open",
  "bisecting",
  "suspect_found",
  "quarantining",
  "recovering",
  "resolved",
  "meta",
  "title_card",
];
const proofDir = new URL("./", import.meta.url);
mkdirSync(proofDir, { recursive: true });

const server = spawn(
  "pnpm",
  ["exec", "vite", "--config", "packages/dashboard/vite.config.ts"],
  { cwd: new URL("../../../", import.meta.url), stdio: ["ignore", "pipe", "pipe"] },
);

const waitForServer = async () => {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch("http://127.0.0.1:4173");
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Dashboard server did not start");
};

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const captures = [];
  for (const state of states) {
    await page.goto(`http://127.0.0.1:4173/?state=${state}`, { waitUntil: "networkidle" });
    await page.screenshot({ path: new URL(`${state}.png`, proofDir).pathname, fullPage: true });
    captures.push({ state, bodyState: await page.locator("body").getAttribute("data-state") });
  }
  const ok = captures.every((capture) => capture.state === capture.bodyState);
  const result = { ok, viewport: "1440x900", captures };
  writeFileSync(new URL("result.json", proofDir), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
  if (!ok) process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}

