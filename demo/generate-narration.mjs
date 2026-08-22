import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const demoRoot = resolve(repositoryRoot, "demo");
const cacheRoot = resolve(demoRoot, "narration-cache");
const narration = JSON.parse(await readFile(resolve(demoRoot, "narration.json"), "utf8"));
const scriptHash = createHash("sha256").update(JSON.stringify(narration)).digest("hex");
const provider = process.argv[2] ?? "openrouter";

await rm(cacheRoot, { recursive: true, force: true });
await mkdir(cacheRoot, { recursive: true });

const files = [];

if (provider === "openrouter") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is required to generate natural narration");

  const model = process.env.NARRATION_MODEL ?? "microsoft/mai-voice-2";
  const voice = process.env.NARRATION_VOICE ?? "en-US-Harper:MAI-Voice-2";
  const speed = Number(process.env.NARRATION_SPEED ?? "1.12");

  for (const [index, line] of narration.entries()) {
    const response = await fetch("https://openrouter.ai/api/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-OpenRouter-Title": "Suspect Memories",
      },
      body: JSON.stringify({
        model,
        input: line.text,
        voice,
        response_format: "mp3",
        speed,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenRouter narration failed (${response.status}): ${await response.text()}`);
    }

    const fileName = `line-${String(index + 1).padStart(2, "0")}.mp3`;
    await writeFile(resolve(cacheRoot, fileName), Buffer.from(await response.arrayBuffer()));
    files.push(fileName);
  }

  await writeFile(
    resolve(cacheRoot, "manifest.json"),
    `${JSON.stringify({ version: 1, provider, model, voice, speed, scriptHash, files }, null, 2)}\n`,
  );
  console.log(JSON.stringify({ ok: true, provider, model, voice, speed, files: files.length }));
} else {
  throw new Error(`Unsupported narration provider: ${provider}`);
}
