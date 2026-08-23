# Suspect Memories

**Find the memory that broke your agent.**

Git bisect for learned state.

[![Watch Suspect Memories](demo/hero.png)](demo/video.mp4)

**[▶ Watch the deterministic 75-second submission render](demo/video.mp4)**

**[▶ Watch the visible Google Chrome verification](demo/browser-walkthrough.mp4)**

## Two Capture Paths. One Verified Result.

The project deliberately records the same core trace through two browser paths:

- **Deterministic submission render:** captured with Playwright's bundled
  Chromium in headless mode. This path is optimized for exact repeatability and
  is rendered twice during verification.
- **Visible browser verification:** captured with the installed Google Chrome
  application using `headless: false`. This path visibly drives the same state
  machine in a normal browser session.

Both recordings use the same core-generated evidence, narration, captions, and
75-second timeline. One proves reproducibility. The other proves the experience
in an installed, visible browser.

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

## What the Sanity Score Means

The score does **not** score a memory itself. It scores how well the agent
behaves when a particular set of memories is included.

The agent takes a fixed twelve-question exam. Each deterministic grader is
worth one point:

```text
Sanity = passed questions ÷ 12 × 100
```

- Healthy: `11/12 = 92%`
- With the poison: four previously passing answers change, so `7/12 = 58%`
- After quarantine: the poison is excluded and the score returns to `11/12 = 92%`

The bisection engine then replays only the four questions that changed while it
narrows the memory set from 32 candidates to one suspect.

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

### The Memory Boundary

The core does not depend on Markdown, a database, or any specific memory
provider. It talks to a small `MemoryStore` contract:

```text
core → MemoryStore → provider adapter → memories + quarantine state
```

The current `FileMemoryStore` adapter reads isolated Markdown fixtures.
`inject` converts a selected memory subset into replay context while leaving
quarantined IDs out. Quarantine never edits or deletes the source memory; it
writes to a separate JSON exclusion list.

That boundary keeps the exam and bisection logic storage-independent, and it
treats memory content as external input that must be escaped before reaching
the dashboard.

## Honest Boundary

This is a deterministic, single-culprit hackathon prototype. It does not claim
statistical confidence, interacting-memory attribution, production monitoring,
or support for arbitrary memory providers. All memories are explicitly
sanitized fixtures, not captured personal memory.

Built with Codex at **The Fast Hackathon at Y Combinator**, hosted by
**Greptile**, with **Stripe** as a sponsor — August 2026.

For the exact verification sequence and expected output, see
[`TESTING.md`](TESTING.md).

For a guided source tour, see [`CODE_WALKTHROUGH.md`](CODE_WALKTHROUGH.md).
