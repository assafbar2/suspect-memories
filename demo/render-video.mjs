import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import { spawn, spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

if (process.env.DEMO_OFFLINE !== "1") {
  throw new Error("Final rendering requires DEMO_OFFLINE=1");
}

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const demoRoot = resolve(repositoryRoot, "demo");
const audioRoot = resolve(demoRoot, "audio");
const captureRoot = resolve(demoRoot, "capture");
const rawVideo = resolve(captureRoot, "dashboard.webm");
const narrationAudio = resolve(audioRoot, "narration.m4a");
const outputVideo = resolve(demoRoot, "video.mp4");
const timeline = JSON.parse(await (await import("node:fs/promises")).readFile(resolve(demoRoot, "timeline.json"), "utf8"));
const narration = JSON.parse(await (await import("node:fs/promises")).readFile(resolve(demoRoot, "narration.json"), "utf8"));

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: repositoryRoot, stdio: "inherit", ...options });
  if (result.status !== 0) throw new Error(`${command} failed with status ${result.status}`);
};

const capture = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: repositoryRoot, encoding: "utf8", ...options });
  if (result.status !== 0) throw new Error(`${command} failed with status ${result.status}: ${result.stderr}`);
  return result.stdout.trim();
};

await rm(audioRoot, { recursive: true, force: true });
await rm(captureRoot, { recursive: true, force: true });
await mkdir(audioRoot, { recursive: true });
await mkdir(captureRoot, { recursive: true });

const offlineEnvironment = { ...process.env, DEMO_OFFLINE: "1", OPENAI_API_KEY: "" };
run("pnpm", ["reset"], { env: offlineEnvironment });
run("pnpm", ["core:trace"], { env: offlineEnvironment });

const narrationFiles = [];
for (const [index, line] of narration.entries()) {
  const output = resolve(audioRoot, `line-${String(index + 1).padStart(2, "0")}.aiff`);
  run("say", ["-v", "Samantha", "-r", "178", "-o", output, line.text], { env: offlineEnvironment });
  narrationFiles.push(output);
}

const audioInputs = ["-f", "lavfi", "-t", String(timeline.durationSeconds), "-i", "anullsrc=r=44100:cl=stereo"];
for (const file of narrationFiles) audioInputs.push("-i", file);
const delayed = narration.map((line, index) => {
  const delay = Math.round(line.start * 1000);
  return `[${index + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${delay}:all=1[n${index}]`;
});
const mixInputs = ["[0:a]", ...narration.map((_, index) => `[n${index}]`)].join("");
const filter = `${delayed.join(";")};${mixInputs}amix=inputs=${narration.length + 1}:duration=first:dropout_transition=0,volume=2.2[narration]`;
run("ffmpeg", [
  "-y",
  ...audioInputs,
  "-filter_complex", filter,
  "-map", "[narration]",
  "-c:a", "aac",
  "-b:a", "192k",
  narrationAudio,
], { env: offlineEnvironment });

const server = spawn("pnpm", ["exec", "vite", "--config", "packages/dashboard/vite.config.ts"], {
  cwd: repositoryRoot,
  stdio: ["ignore", "pipe", "pipe"],
  env: offlineEnvironment,
});

const waitForServer = async () => {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      if ((await fetch("http://127.0.0.1:4173/core-trace.json")).ok) return;
    } catch {}
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
  }
  throw new Error("Video dashboard server did not start");
};

let browser;
const blockedRequests = [];
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: captureRoot, size: { width: 1440, height: 900 } },
  });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (["127.0.0.1", "localhost"].includes(url.hostname) || url.protocol === "data:") {
      await route.continue();
    } else {
      blockedRequests.push(url.toString());
      await route.abort();
    }
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/?state=healthy", { waitUntil: "networkidle" });
  const startedAt = Date.now();

  for (const event of timeline.events.slice(1)) {
    const target = startedAt + event.at * 1000;
    const remaining = target - Date.now();
    if (remaining > 0) await page.waitForTimeout(remaining);
    await page.evaluate((state) => window.suspectDemo.transition(state), event.state);
  }

  const finalWait = startedAt + timeline.durationSeconds * 1000 - Date.now();
  if (finalWait > 0) await page.waitForTimeout(finalWait);
  await context.close();

  const captured = (await readdir(captureRoot)).filter((file) => file.endsWith(".webm"));
  if (captured.length !== 1) throw new Error(`Expected one dashboard capture, found ${captured.length}`);
  await rename(resolve(captureRoot, captured[0]), rawVideo);
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}

if (blockedRequests.length > 0) {
  throw new Error(`External requests were attempted: ${blockedRequests.join(", ")}`);
}

const rawDuration = Number(capture("ffprobe", [
  "-v", "error",
  "-show_entries", "format=duration",
  "-of", "default=nw=1:nk=1",
  rawVideo,
]));
const trimOffset = Math.max(0, rawDuration - timeline.durationSeconds);

run("ffmpeg", [
  "-y",
  "-ss", trimOffset.toFixed(3),
  "-i", rawVideo,
  "-i", narrationAudio,
  "-t", String(timeline.durationSeconds),
  "-map", "0:v:0",
  "-map", "1:a:0",
  "-c:v", "libx264",
  "-preset", "medium",
  "-crf", "20",
  "-pix_fmt", "yuv420p",
  "-c:a", "aac",
  "-b:a", "192k",
  "-movflags", "+faststart",
  outputVideo,
], { env: offlineEnvironment });

run("ffmpeg", ["-y", "-ss", "37", "-i", outputVideo, "-frames:v", "1", resolve(demoRoot, "hero.png")], { env: offlineEnvironment });
await writeFile(resolve(captureRoot, "offline-proof.json"), `${JSON.stringify({ ok: true, blockedRequests, rawDuration, trimOffset }, null, 2)}\n`);
console.log(JSON.stringify({ ok: true, output: "demo/video.mp4", durationSeconds: timeline.durationSeconds, blockedRequests, rawDuration, trimOffset }));
