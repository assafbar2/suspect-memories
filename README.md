# Suspect Memories

**An AI agent learned the wrong thing. This finds the memory that did it.**

[![Watch Suspect Memories](demo/hero.png)](demo/video.mp4)

**[▶ Watch the 72-second submission video](demo/video.mp4)**

**[▶ Watch the same flow recorded in visible Google Chrome](demo/browser-walkthrough.mp4)**

Git can tell you which commit broke production. Agents now learn across
sessions, but learned state has no equivalent debugger.

Suspect Memories treats every agent session like a release:

```text
memory lands → fixed exam falls 92% → 58% → issue opens
→ five replays narrow 32 memories to one → quarantine
→ exam returns to 92%
```

## What Is Real

- The poison genuinely changes four exam answers.
- The standalone core genuinely identifies `memory-32` in five replays.
- Quarantine genuinely excludes the memory and restores the score.
- The dashboard reads the event trace produced by that core.
- The evidence receipt displays scores, suspect provenance, affected evals,
  quarantine, and source preservation directly from that trace.
- The submitted video makes no model calls and attempts no external requests.

Presentation timing is choreographed. The result is not.

## Run It

Requirements: Node.js 22+, pnpm, ffmpeg/ffprobe, and Chrome or Chromium.

```bash
pnpm install
pnpm setup
pnpm test:core
pnpm video
```

The final file is `demo/video.mp4`. Natural narration is already cached, so the
render stays offline. On macOS, the renderer can fall back to `say` if the cache
is missing.

To regenerate the natural voice through OpenRouter:

```bash
pnpm voice:openrouter
```

To watch Codex drive the exact flow in a visible Google Chrome window and
record that browser viewport:

```bash
pnpm browser:record
```

## Architecture

```text
Codex-style Markdown fixtures
          │
          ▼
 deterministic exam ──► Sanity history
          │
          ▼
   memory bisection ───► suspect memory
          │
          ▼
 quarantine overlay ──► recovered exam
          │
          ▼
    core event trace ──► terminal dashboard ──► browser capture
```

## Honest Boundary

This is a deterministic, single-culprit hackathon prototype. It does not claim
statistical confidence, interacting-memory attribution, production monitoring,
or support for arbitrary memory providers. All memories are explicitly
sanitized fixtures, not captured personal memory.

Built with Codex at **The Fast Hackathon**, at **Y Combinator**, hosted by
**Greptile**, with **Stripe** as a sponsor — August 2026.

For the exact verification sequence and expected output, see
[`TESTING.md`](TESTING.md).

For a guided source tour, see [`CODE_WALKTHROUGH.md`](CODE_WALKTHROUGH.md).
