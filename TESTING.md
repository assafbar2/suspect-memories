# Testing Suspect Memories

This guide verifies the project in increasing order of cost. Run the fast core
checks first; render the video only after they pass.

## 1. Open the project

```bash
cd suspect-memories
```

All automated state stays inside this repository under `demo/`. No command in
this guide reads the developer's live Codex memory directory.

## 2. Install the toolchain

Requirements:

- Node.js 22 or newer.
- pnpm.
- ffmpeg and ffprobe on `PATH`.
- Google Chrome or Playwright Chromium.

The tracked natural-voice cache works offline on any supported platform.
macOS `say` is used only as a fallback when that cache is missing.

Install project packages and the Playwright Chromium browser:

```bash
pnpm install
pnpm setup
```

Expected result: both commands exit successfully. `pnpm setup` may print
nothing when Chromium is already installed.

Optional: regenerate the natural narration through OpenRouter. This is the only
step that needs `OPENROUTER_API_KEY` and network access:

```bash
pnpm voice:openrouter
```

The generated MP3 lines and manifest are stored under
`demo/narration-cache/`. Normal video rendering uses that cache offline.

## 3. Prove the core without the dashboard

Reset the isolated demo state:

```bash
pnpm reset
```

Expected result:

```json
{"ok":true,"isolatedHome":"demo/.codex-home",...}
```

Run the single core smoke-test file:

```bash
pnpm test:core
```

Expected result: exactly three tests pass:

1. Healthy, poisoned, and recovered scores are `92`, `58`, and `92`.
2. Five replays identify `memory-32`.
3. Reset restores the known isolated state.

Run the independent dashboard-unplugged audit:

```bash
pnpm audit:core
```

Expected JSON fields:

```json
{
  "ok": true,
  "dashboardUnplugged": true,
  "scores": { "healthy": 92, "poisoned": 58, "recovered": 92 },
  "suspect": "memory-32",
  "replayCount": 5
}
```

If this step fails, stop. The product claim is not valid until the core passes
without the UI.

## 4. Test the dashboard manually

Start the dashboard:

```bash
pnpm demo
```

Open this URL:

```text
http://127.0.0.1:4173/?state=healthy
```

Press the right-arrow key or spacebar to advance through the states:

```text
healthy
→ poisoned
→ issue_open
→ bisecting
→ suspect_found
→ quarantining
→ recovering
→ resolved
→ meta
→ title_card
```

Check these moments:

- `healthy`: Sanity is 92% and no issue is open.
- `poisoned`: Sanity is 58% and session 12 is red.
- `issue_open`: Issue 1 reports the 92% → 58% regression.
- `bisecting`: the focused panel narrows 32 → 16 → 8 → 4 → 2 → 1.
- `suspect_found`: the large reveal shows `memory-32.md` and the poisoned text.
- `recovering`: the heading says quarantine is applied and failed checks replay.
- `resolved`: Sanity is 92% and the source memory remains preserved.
- `meta`: the evidence receipt shows 92 → 58 → 92, `memory-32`, session 12,
  five replays, four affected evals, quarantined/reversible, and preserved.
- `title_card`: the final product name and one-line pitch are readable.

Stop the server with `Ctrl+C`.

## 5. Prove dashboard/core integration

```bash
pnpm proof:integration
```

Expected result:

- `ok` is `true`.
- Both rehearsals observe all ten states in order.
- `traceMatchesDisk` is `true` for both rehearsals.
- `memoryMarkupEscaped.textPreserved` is `true`.
- `memoryMarkupEscaped.injectedElementCount` is `0`.
- `memoryMarkupEscaped.executed` is `false`.

This proves the dashboard uses the generated core trace and that memory text is
rendered as text rather than executable HTML.

## 6. Render the submission video offline

Remove model credentials from the command environment and render:

```bash
env -u OPENAI_API_KEY -u ANTHROPIC_API_KEY -u OPENROUTER_API_KEY DEMO_OFFLINE=1 pnpm video
```

Expected output:

```text
demo/video.mp4
```

The command takes roughly 90 seconds because it captures the full 75-second
timeline in real time. It must report zero blocked external requests.

Open the video:

```bash
open demo/video.mp4
```

Watch once with sound and once muted. Confirm:

- The opening immediately explains the Git-bisect analogy.
- The issue appears after the score falls.
- The hunt panel is large enough to read.
- The suspect reveal is the visual climax.
- Recovery clearly follows quarantine.
- Captions make the story understandable while muted.
- The evidence narration states that the receipt comes from the same core
  trace as the regression and recovery.

## 7. Inspect the video technically

```bash
ffprobe -v error \
  -show_entries format=duration,size:stream=codec_name,codec_type,width,height,sample_rate,channels \
  -of json demo/video.mp4
```

Expected values:

- Duration: `72` seconds.
- Video: H.264, `1440×900`.
- Audio: AAC, stereo, `48000` Hz.

The narration should measure near -16 LUFS with a peak no higher than -1 dBTP:

```bash
ffmpeg -hide_banner -i demo/video.mp4 \
  -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=summary \
  -f null - 2>&1 | grep -E "Input Integrated|Input True Peak"
```

The verified render is approximately `-15.8 LUFS` with a `-1.5 dBTP` peak.

## 8. Record the flow in visible Google Chrome

```bash
pnpm browser:record
```

This opens the installed Google Chrome application, drives the same validated
state machine, and writes `demo/browser-walkthrough.mp4`. Playwright records the
browser viewport, not the address bar or other browser chrome.

## 9. Run the complete acceptance proof

This renders the video twice with model credentials removed, compares seven
visual checkpoints, measures audio, and generates a contact sheet:

```bash
env -u OPENAI_API_KEY -u ANTHROPIC_API_KEY -u OPENROUTER_API_KEY DEMO_OFFLINE=1 pnpm proof:video
```

Allow several minutes. Expected result:

- `ok`: `true`.
- `credentialsRemoved`: `true`.
- `forbiddenModelCalls`: empty.
- `timingIdentical`: `true`.
- Every sampled structural-similarity value is at least `0.99` after
  downscaling and lightly blurring the frames. This ignores scanline phase and
  cursor blink while still catching state or layout drift.
- Loudness is between `-18` and `-14` LUFS.
- Both outputs are 75 seconds, H.264, 1440×900, and contain 48 kHz stereo AAC.

Review the generated contact sheet:

```bash
open demo/proofs/step-6/contact-sheet.png
```

## 10. Perform the literal muted playback proof

```bash
node demo/proofs/step-6/mute-watch.mjs
```

Expected result:

```json
{
  "ok": true,
  "ended": true,
  "muted": true,
  "playbackRate": 1,
  "currentTime": 75,
  "duration": 75
}
```

## 11. Confirm repository state

```bash
git status --short
git diff --check
```

`git diff --check` should produce no output. Review `git status --short` before
committing so the regenerated `demo/video.mp4`, hero image, proof frames, and
source changes are all intentional.
