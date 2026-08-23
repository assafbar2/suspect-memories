import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";

const repositoryRoot = new URL("../../../", import.meta.url);
const proofRoot = new URL("./", import.meta.url);
const runEnvironment = { ...process.env, DEMO_OFFLINE: "1" };
const reuseExisting = process.env.VERIFY_EXISTING === "1";
const minimumSimilarity = 0.99;
// Sample stable states rather than exact transition boundaries.
const sampleSeconds = [3, 9, 20, 37, 49, 60, 68];
delete runEnvironment.OPENAI_API_KEY;
delete runEnvironment.ANTHROPIC_API_KEY;
delete runEnvironment.OPENROUTER_API_KEY;

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: repositoryRoot, encoding: "utf8", ...options });
  if (result.status !== 0) {
    process.stdout.write(result.stdout ?? "");
    process.stderr.write(result.stderr ?? "");
    throw new Error(`${command} failed with status ${result.status}`);
  }
  return result.stdout;
};

const probe = (path) =>
  JSON.parse(run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", path]));

const frameHash = (path, second) =>
  run("ffmpeg", ["-v", "error", "-ss", String(second), "-i", path, "-frames:v", "1", "-f", "md5", "-"]).trim();

const frameSimilarity = (firstPath, secondPath, second) => {
  const comparison = spawnSync(
    "ffmpeg",
    [
      "-v", "info",
      "-ss", String(second), "-i", firstPath,
      "-ss", String(second), "-i", secondPath,
      "-frames:v", "1",
      "-filter_complex", "[0:v]scale=360:-1,format=gray,gblur=sigma=1[a];[1:v]scale=360:-1,format=gray,gblur=sigma=1[b];[a][b]ssim",
      "-f", "null", "-",
    ],
    { cwd: repositoryRoot, encoding: "utf8" },
  );
  if (comparison.status !== 0) throw new Error(`Frame comparison failed at ${second}s`);
  const match = `${comparison.stdout}\n${comparison.stderr}`.match(/All:([0-9.]+)/);
  if (!match) throw new Error(`No SSIM result at ${second}s`);
  return Number(match[1]);
};

const measureLoudness = (path) => {
  const measurement = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-i", path, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=summary", "-f", "null", "-"],
    { cwd: repositoryRoot, encoding: "utf8" },
  );
  if (measurement.status !== 0) throw new Error("Loudness measurement failed");
  const output = `${measurement.stdout}\n${measurement.stderr}`;
  const integrated = output.match(/Input Integrated:\s+(-?[0-9.]+) LUFS/);
  const truePeak = output.match(/Input True Peak:\s+(-?[0-9.]+) dBTP/);
  if (!integrated || !truePeak) throw new Error("Loudness values were not reported");
  return { integratedLufs: Number(integrated[1]), truePeakDbtp: Number(truePeak[1]) };
};

const passes = [];
for (let pass = 1; pass <= 2; pass += 1) {
  const source = new URL("../../video.mp4", import.meta.url);
  const copy = new URL(`../../video-${pass === 1 ? "first" : "second"}.mp4`, import.meta.url);
  if (!reuseExisting) {
    run("pnpm", ["video"], { env: runEnvironment, stdio: "pipe" });
    copyFileSync(source, copy);
  }
  const metadata = probe(copy.pathname);
  passes.push({
    pass,
    path: copy.pathname,
    duration: Number(metadata.format.duration),
    video: metadata.streams.find((stream) => stream.codec_type === "video"),
    audio: metadata.streams.find((stream) => stream.codec_type === "audio"),
    frameHashes: sampleSeconds.map((second) => ({ second, hash: frameHash(copy.pathname, second) })),
  });
}

const frames = [];
mkdirSync(proofRoot, { recursive: true });
for (const second of sampleSeconds) {
  const output = new URL(`frame-${String(second).padStart(2, "0")}.png`, proofRoot);
  run("ffmpeg", ["-y", "-v", "error", "-ss", String(second), "-i", passes[1].path, "-frames:v", "1", output.pathname]);
  frames.push({ second, data: readFileSync(output).toString("base64") });
}

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1120 } });
  await page.setContent(`
    <style>
      body { margin: 0; padding: 28px; background: #050807; color: #d8f8e4; font-family: Menlo, monospace; }
      h1 { margin: 0 0 20px; color: #6dff9a; font-size: 22px; letter-spacing: .12em; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
      figure { margin: 0; border: 1px solid #265a38; background: #07110c; padding: 8px; }
      img { width: 100%; display: block; }
      figcaption { padding: 8px 2px 1px; color: #86a891; font-size: 12px; }
      figure:last-child { grid-column: 1 / -1; width: calc(50% - 8px); justify-self: center; }
    </style>
    <h1>SUSPECT MEMORIES · MUTED-WATCH CONTACT SHEET</h1>
    <div class="grid">${frames.map((frame) => `<figure><img src="data:image/png;base64,${frame.data}" /><figcaption>${frame.second}s</figcaption></figure>`).join("")}</div>
  `);
  await page.screenshot({ path: new URL("contact-sheet.png", proofRoot).pathname, fullPage: true });
} finally {
  await browser.close();
}

const similarities = sampleSeconds.map((second) => ({
  second,
  ssim: frameSimilarity(passes[0].path, passes[1].path, second),
}));
const loudness = measureLoudness(passes[1].path);
const sourceScan = [
  readFileSync(new URL("../../render-video.mjs", import.meta.url), "utf8"),
  readFileSync(new URL("../../../packages/dashboard/src/main.ts", import.meta.url), "utf8"),
].join("\n");
const forbiddenModelCalls = ["codex exec", "api.openai.com", "responses.create", "chat.completions"]
  .filter((token) => sourceScan.includes(token));
const ok =
  passes.every(
    (pass) =>
      pass.duration >= 60 &&
      pass.duration <= 75 &&
      pass.video?.width === 1440 &&
      pass.video?.height === 900 &&
      pass.audio?.sample_rate === "48000" &&
      Boolean(pass.audio),
  ) &&
  similarities.every((sample) => sample.ssim >= minimumSimilarity) &&
  loudness.integratedLufs >= -18 &&
  loudness.integratedLufs <= -14 &&
  loudness.truePeakDbtp <= -1 &&
  forbiddenModelCalls.length === 0;

const result = {
  ok,
  credentialsRemoved: !runEnvironment.OPENAI_API_KEY && !runEnvironment.ANTHROPIC_API_KEY && !runEnvironment.OPENROUTER_API_KEY,
  forbiddenModelCalls,
  renderedThisRun: !reuseExisting,
  minimumSimilarity,
  timingIdentical: similarities.every((sample) => sample.ssim >= minimumSimilarity),
  perceptualSimilarity: similarities,
  loudness,
  passes: passes.map((pass) => ({
    pass: pass.pass,
    duration: pass.duration,
    video: { codec: pass.video?.codec_name, width: pass.video?.width, height: pass.video?.height },
    audio: { codec: pass.audio?.codec_name, sampleRate: pass.audio?.sample_rate, channels: pass.audio?.channels },
    frameHashes: pass.frameHashes,
  })),
  contactSheet: "demo/proofs/step-6/contact-sheet.png",
};
writeFileSync(new URL("result.json", proofRoot), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
if (!ok) process.exit(1);
