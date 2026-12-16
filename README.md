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

## Use It on Real Agents & Memories

Suspect Memories ships a zero-dependency TypeScript core (`@suspect-memories/core`) and CLI that work against real models, arbitrary agent commands, Markdown memory folders (with or without YAML frontmatter), and JSONL exports.

```bash
# Score an agent's current memory set against an exam
pnpm cli exam --memories ./memories --exam ./exam.json \
  --runner openai --model gpt-4o-mini

# Isolate the culprit memory (auto-escalates from binary bisect to ddmin for interacting pairs)
pnpm cli bisect --memories ./memories.jsonl --exam ./exam.json \
  --runner openai --model gpt-4o-mini --apply-quarantine

# Bisect ANY external agent (Python, Go, LangGraph, Codex, Claude Code) via stdin/stdout JSON
pnpm cli bisect --memories ./memories --exam ./exam.json \
  --runner cmd --cmd "python my_agent_eval.py" --strategy auto --json

# Reversible quarantine management (never deletes source memories)
pnpm cli quarantine mem-32 --memories ./memories
pnpm cli unquarantine mem-32 --memories ./memories
```

Supported runners:
- `--runner fixture` — deterministic offline fixture runner (default for tests and demo traces)
- `--runner openai` — any OpenAI-compatible Chat Completions endpoint (`OPENAI_API_KEY`, `--base-url` for OpenRouter, Ollama, vLLM, LM Studio)
- `--runner anthropic` — Anthropic Messages API (`ANTHROPIC_API_KEY`)
- `--runner cmd --cmd "..."` — universal shell adapter; receives `{ item, memoryContext, memories }` JSON on stdin and reads the answer from stdout

Supported attribution strategies:
- `--strategy auto` *(default)* — runs $O(\log N)$ binary search first and automatically escalates to **Delta Debugging (`ddmin`)** if no single memory reproduces the failure alone
- `--strategy bisect` — fast $O(\log N)$ single-culprit binary search
- `--strategy ddmin` — Andreas Zeller's Delta Debugging with subset memoization to isolate minimal multi-memory interacting failure sets

## Run the Offline Demo & Verification

Requirements: Node.js 22+, pnpm (plus ffmpeg/ffprobe and Chrome/Chromium only if re-rendering video).

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm audit:core
pnpm build
```

To re-render the offline 75-second hackathon video (`demo/video.mp4`):

```bash
pnpm setup
pnpm video
```

To regenerate the natural voice through OpenRouter:

```bash
pnpm voice:openrouter
```

To watch the flow in a visible Google Chrome window and record that browser viewport:

```bash
pnpm browser:record
```

## Architecture

```text
Markdown folder (frontmatter or plain) │ JSONL export │ InMemoryStore
                      │
                      ▼
       Pluggable AgentRunner (fixture / openai / anthropic / cmd)
                      │
                      ▼
       Deterministic / Multi-Trial Exam (regex + forbidden + passRate)
                      │
                      ▼
   Attribution Engine (O(log N) bisect ──► auto-escalate ──► ddmin + cache)
                      │
                      ▼
    Reversible Quarantine Overlay (quarantine / unquarantine) ──► recovery check
```

### The Memory Boundary

The core talks to a small `MemoryStore` contract (`FileMemoryStore`, `JsonlMemoryStore`, `InMemoryStore`):

```text
core → MemoryStore → provider adapter → memories + quarantine state
```

`inject` converts a selected memory subset into replay context while leaving quarantined IDs out. Quarantine never edits or deletes the source memory; it writes to a separate JSON exclusion list and supports reversible `unquarantine(id)`.

## Honest Boundary

- The built-in demo (`pnpm core:trace`, `pnpm video`) remains 100% offline and deterministic so every proof artifact is reproducible without API keys.
- Real LLM runners (`openai`, `anthropic`, `cmd`) support `--trials N` majority voting for stochastic outputs, but attribution still depends on reproducible exam graders (`expectedPattern`, `forbiddenPattern`, `expectedSubstrings`, `forbiddenSubstrings`).
- Originally built with Codex at **The Fast Hackathon at Y Combinator**, hosted by **Greptile**, with **Stripe** as a sponsor — August 2026.

For the exact verification sequence and expected output, see [`TESTING.md`](TESTING.md).

For a guided source tour, see [`CODE_WALKTHROUGH.md`](CODE_WALKTHROUGH.md).
