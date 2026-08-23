import { createHash } from "node:crypto";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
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
const narrationRaw = resolve(audioRoot, "narration-raw.wav");
const narrationAudio = resolve(audioRoot, "narration.m4a");
const outputFileName = process.env.DEMO_OUTPUT ?? "video.mp4";
if (outputFileName !== resolve(outputFileName).split("/").pop()) {
  throw new Error(`DEMO_OUTPUT must be a file name, received: ${outputFileName}`);
}
const outputVideo = resolve(demoRoot, outputFileName);
const timeline = JSON.parse(await readFile(resolve(demoRoot, "timeline.json"), "utf8"));
const narration = JSON.parse(await readFile(resolve(demoRoot, "narration.json"), "utf8"));
const narrationScriptHash = createHash("sha256").update(JSON.stringify(narration)).digest("hex");
const narrationCacheRoot = resolve(demoRoot, "narration-cache");

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: repositoryRoot, stdio: "inherit", ...options });
  if (result.status !== 0) throw new Error(`${command} failed with status ${result.status}`);
};

const capture = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: repositoryRoot, encoding: "utf8", ...options });
  if (result.status !== 0) throw new Error(`${command} failed with status ${result.status}: ${result.stderr}`);
  return result.stdout.trim();
};

const captureCombined = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: repositoryRoot, encoding: "utf8", ...options });
  if (result.status !== 0) throw new Error(`${command} failed with status ${result.status}: ${result.stderr}`);
  return `${result.stdout}\n${result.stderr}`;
};

await rm(audioRoot, { recursive: true, force: true });
await rm(captureRoot, { recursive: true, force: true });
await mkdir(audioRoot, { recursive: true });
await mkdir(captureRoot, { recursive: true });

const offlineEnvironment = { ...process.env, DEMO_OFFLINE: "1", OPENAI_API_KEY: "" };
run("pnpm", ["reset"], { env: offlineEnvironment });
run("pnpm", ["core:trace"], { env: offlineEnvironment });

let narrationSource = "macOS Samantha fallback";
let narrationFiles = [];
try {
  const manifest = JSON.parse(await readFile(resolve(narrationCacheRoot, "manifest.json"), "utf8"));
  if (manifest.scriptHash !== narrationScriptHash || manifest.files.length !== narration.length) {
    throw new Error("Cached narration does not match demo/narration.json");
  }
  narrationFiles = manifest.files.map((file) => resolve(narrationCacheRoot, file));
  await Promise.all(narrationFiles.map((file) => access(file)));
  narrationSource = `${manifest.provider}:${manifest.model}:${manifest.voice}`;
} catch {
  narrationFiles = [];
  for (const [index, line] of narration.entries()) {
    const output = resolve(audioRoot, `line-${String(index + 1).padStart(2, "0")}.aiff`);
    run("say", ["-v", "Samantha", "-r", "178", "-o", output, line.text], { env: offlineEnvironment });
    narrationFiles.push(output);
  }
}

const audioInputs = ["-f", "lavfi", "-t", String(timeline.durationSeconds), "-i", "anullsrc=r=44100:cl=stereo"];
for (const file of narrationFiles) audioInputs.push("-i", file);
const delayed = narration.map((line, index) => {
  const delay = Math.round(line.start * 1000);
  return `[${index + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${delay}:all=1[n${index}]`;
});
const mixInputs = ["[0:a]", ...narration.map((_, index) => `[n${index}]`)].join("");
const filter = `${delayed.join(";")};${mixInputs}amix=inputs=${narration.length + 1}:duration=first:dropout_transition=0:normalize=1[narration]`;
run("ffmpeg", [
  "-y",
  ...audioInputs,
  "-filter_complex", filter,
  "-map", "[narration]",
  "-c:a", "pcm_s24le",
  narrationRaw,
], { env: offlineEnvironment });

const loudnessReport = captureCombined("ffmpeg", [
  "-hide_banner",
  "-i", narrationRaw,
  "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json",
  "-f", "null",
  "-",
]);
const loudnessJson = loudnessReport.slice(loudnessReport.lastIndexOf("{"), loudnessReport.lastIndexOf("}") + 1);
const measured = JSON.parse(loudnessJson);
const normalizationFilter = [
  "loudnorm=I=-16:TP=-1.5:LRA=11",
  `measured_I=${measured.input_i}`,
  `measured_TP=${measured.input_tp}`,
  `measured_LRA=${measured.input_lra}`,
  `measured_thresh=${measured.input_thresh}`,
  `offset=${measured.target_offset}`,
  "linear=true",
].join(":");
run("ffmpeg", [
  "-y",
  "-i", narrationRaw,
  "-af", normalizationFilter,
  "-ar", "48000",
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
let preRollSeconds = 0;
try {
  await waitForServer();
  const browserChannel = process.env.DEMO_BROWSER_CHANNEL;
  const headless = process.env.DEMO_HEADLESS !== "0";
  browser = await chromium.launch({
    headless,
    ...(browserChannel ? { channel: browserChannel } : {}),
  });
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
  const recordingStartedAt = Date.now();
  const page = await context.newPage();
  const pageVideo = page.video();
  await page.goto("http://127.0.0.1:4173/?state=healthy", { waitUntil: "networkidle" });
  const startedAt = Date.now();
  preRollSeconds = Math.max(0, (startedAt - recordingStartedAt) / 1000);

  for (const event of timeline.events.slice(1)) {
    const target = startedAt + event.at * 1000;
    const remaining = target - Date.now();
    if (remaining > 0) await page.waitForTimeout(remaining);
    await page.evaluate((state) => window.suspectDemo.transition(state), event.state);
  }

  const finalWait = startedAt + timeline.durationSeconds * 1000 - Date.now();
  if (finalWait > 0) await page.waitForTimeout(finalWait);
  await page.close();
  await context.close();
  if (!pageVideo) throw new Error("Playwright video recording was not created");
  await rename(await pageVideo.path(), rawVideo);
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
const trimOffset = preRollSeconds;
const postRollSeconds = Math.max(0, rawDuration - trimOffset - timeline.durationSeconds);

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
  "-ar", "48000",
  "-b:a", "192k",
  "-movflags", "+faststart",
  outputVideo,
], { env: offlineEnvironment });

if (outputFileName === "video.mp4") {
  run("ffmpeg", ["-y", "-ss", "37", "-i", outputVideo, "-frames:v", "1", "-update", "1", resolve(demoRoot, "hero.png")], { env: offlineEnvironment });
}
await writeFile(resolve(captureRoot, "offline-proof.json"), `${JSON.stringify({ ok: true, blockedRequests, rawDuration, trimOffset, postRollSeconds, narrationSource, browserChannel: process.env.DEMO_BROWSER_CHANNEL ?? "chromium", headless: process.env.DEMO_HEADLESS !== "0" }, null, 2)}\n`);
console.log(JSON.stringify({ ok: true, output: `demo/${outputFileName}`, durationSeconds: timeline.durationSeconds, blockedRequests, rawDuration, trimOffset, postRollSeconds, narrationSource }));
