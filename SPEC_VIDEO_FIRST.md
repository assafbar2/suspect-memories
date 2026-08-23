# SUSPECT MEMORIES — video-first hackathon build spec

This is a four-hour brand artifact built for a hackathon submission. The win
is not production readiness. The win is a 60–75 second machine-made video that
makes the idea instantly understandable, technically credible, and memorable.

Read the whole spec before writing code. Build backward from the final video.
If a task will not improve the footage, make the concept more legible, or keep
the demo reliable, it is out of scope.

## Definition of success

The viewer should understand this sentence within the first ten seconds:

> Git can tell you which commit broke production. Suspect Memories tells you
> which memory broke your agent.

The finished artifact should signal:

- **Category insight:** learned state needs regression debugging.
- **Technical imagination:** agent sessions behave like software releases.
- **Taste:** one coherent terminal aesthetic with no generic SaaS styling.
- **Execution:** poison, detection, attribution, and recovery form one complete
  story.
- **Meta-story:** Codex built, tested, and narrated a tool for debugging Codex
  memories.

The primary definition of done is:

```bash
pnpm video
```

This command must produce `demo/video.mp4`, ready to submit, with deterministic
picture, narration, captions, and title card.

## What this is

**Suspect Memories: release health and regression attribution for AI agents
that learn.**

Codex can accumulate persistent memory across sessions. An agent can therefore
learn something wrong and carry that mistake into future work. Suspect Memories
treats every session as a release, measures behavioral health, identifies the
memory associated with a regression, quarantines it, and demonstrates recovery.

This is a Codex-centered product story:

- Codex builds the project.
- A Codex-powered toy agent is the patient.
- Codex-style memory files are the state being debugged.
- No non-Codex model participates in memory generation, evaluation, bisection,
  quarantine, recovery, or final rendering.
- OpenRouter TTS is build-time narration tooling only. It generates a cached
  voice track once; the submitted render remains fully offline.

Core loop:

```text
session → memory added → fixed exam → SANITY score drops
→ ISSUE appears → memory subsets replayed → SUSPECT MEMORY found
→ QUARANTINE → exam reruns → SANITY recovers → issue resolved
```

## Demo truthfulness contract

The presentation may be heavily choreographed, but these claims must remain
honest:

1. The poison memory genuinely changes the eval result.
2. The bisection function genuinely identifies the poison in the seeded
   fixture.
3. Quarantine genuinely excludes the poison and restores the score.
4. Dashboard states originate from real core events or a recorded event trace
   produced by the real core.

Everything else may be optimized for reliable storytelling:

- Sessions and memory files are seeded.
- Replay outcomes are deterministic fixtures during video rendering.
- Animation timing is authored rather than tied to model latency.
- The final capture performs no live model calls.
- A previously generated real event trace may be replayed at cinematic speed.

Never claim that the prototype handles noisy models, interacting memories,
production scale, or arbitrary memory providers.

## Vocabulary

Use these terms consistently in code, UI, README, narration, and captions.

| Term | Meaning |
| --- | --- |
| Session | One agent sitting; the unit treated as a release |
| Sanity | Headline metric; subtitle: "eval pass rate per session" |
| Issue | Automatically appears when Sanity regresses |
| Suspect memory | The memory associated with the seeded regression |
| Quarantine | Reversibly exclude a memory from future injection |
| Replay | Rerun failed evals against a selected memory subset |

## Architecture

Use plain TypeScript on Node 22. Keep the implementation small enough to
understand from the repository in minutes.

```text
suspect-memories/
  packages/
    core/          # fixture memories, eval, bisect, quarantine, event trace
    dashboard/     # Vite + vanilla TypeScript terminal UI
  fixtures/        # sessions, exam, poison memory, expected results
  demo/            # video script, capture runner, audio, captions, output
```

Runtime flow:

```text
Codex-style memory fixtures
          │
          ▼
    sandboxed memory home
          │
          ▼
  deterministic eval harness ──► Sanity history
          │                            │
          ▼                            ▼
     bisection engine ───────────► issue state
          │                            │
          ▼                            ▼
  quarantine overlay ───────────► event trace
                                       │
                                       ▼
                              dashboard + video
```

### Memory store

```ts
interface MemoryStore {
  list(): Memory[];
  inject(subset: Memory[]): string;
  quarantine(id: string): void;
  reset(): void;
}
```

Build one Codex-style file adapter against an isolated demo directory. Do not
read from or mutate the developer's live memory directory during automated
demo or video runs.

Discovery gets a strict 25-minute timebox:

- Inspect the real Codex memory format and isolation behavior.
- Copy only sanitized, non-sensitive examples into fixtures.
- If native memory generation or isolated invocation is unpredictable, switch
  immediately to a capture shim that writes equivalent Markdown fixtures.
- Do not let integration authenticity endanger the video.

Quarantine is an exclusion list in local JSON state. It never deletes source
memory files.

## The patient and exam

The patient is **DialTone**, a fictional phone-number formatting and validation
API. Its support agent answers questions using a small docs fixture and its
memory context.

- Exam: 12 fixed questions in `fixtures/exam.json`.
- Grading: deterministic regex or substring assertions.
- Healthy fixture score: 11/12, displayed as 92%.
- Poisoned fixture score: 7/12, displayed as 58%.
- Recovery score: 11/12, displayed as 92%.
- Final video rendering uses recorded deterministic answers, not live calls.

The poison is one plausible but wrong lesson that contradicts four answers:

> Learned: DialTone rate limits are per endpoint, so retrying through another
> endpoint bypasses the limit.

Tune nothing during final capture. Expected scores belong in fixtures and are
asserted by tests.

## Bisection engine

Implement only the single-culprit seeded case required by the video.

- Input: ordered memory list and failed eval IDs.
- Repeatedly test half of the remaining candidates.
- Emit progress events containing round, candidate count, replay count, and
  result.
- Output the poison memory or fail loudly if the fixture does not resolve to
  exactly one candidate.
- Do not implement statistical confidence, multi-cause attribution, or
  production-grade delta debugging.

The UI should make the algorithm legible:

```text
32 memories → 16 → 8 → 4 → 2 → 1 suspect
```

## Dashboard

The dashboard is the hero artifact. It must look like a living terminal, not a
generic web application.

- Monospace throughout.
- Near-black background.
- Phosphor green as the primary accent.
- Amber for investigation and red only for regression or suspect state.
- Box-drawing characters for major panels.
- Animated ASCII or braille Sanity chart.
- Bisect events appear as terminal log lines.
- One blinking block cursor.
- Keyboard affordance: `[ q ] quarantine`.
- No React, component library, chart library, mobile layout, or theme toggle.

Target composition:

```text
┌ SUSPECT MEMORIES ─────────────────────── agent: dialtone-bot ┐
│ SANITY 92% · eval pass rate per session                       │
│ 100 ┤   ●──●──●──●──●                         ●──● recovery  │
│  75 ┤                 \                       /               │
│  50 ┤                  ●──●──●───────────────●                │
│     └──#8───#9───#10───#11───#12───#13───#14── sessions ──   │
├────────────────────────────────────────────────────────────────┤
│ ⚠ ISSUE #1 · sanity regressed 92% → 58% · session #12         │
│   bisecting · 32 → 16 → 8 → 4 → 2 → 1                         │
│   SUSPECT MEMORY                                               │
│   "retries through another endpoint bypass the rate limit"    │
│   — session #12 · found in 5 replays       [ q ] quarantine   │
└────────────────────────────────────────────────────────────────┘
```

Every visual transition must be triggerable deterministically through a demo
state machine:

```text
healthy → poisoned → issue_open → bisecting → suspect_found
→ quarantining → recovering → resolved → title_card
```

Invalid transitions should throw during development rather than producing an
ambiguous screen.

## Killer moments

The build exists to serve these moments and nothing else:

1. **The poison:** a new session lands and Sanity visibly falls from 92% to
   58%; the issue card appears without a click.
2. **The hunt:** the candidate count rapidly narrows while replay logs stream.
3. **The reveal:** the wrong memory appears verbatim with its session of
   origin.
4. **The recovery:** quarantine triggers a rerun, the chart climbs to 92%, and
   the issue becomes resolved.
5. **The evidence receipt:** one core-generated view shows the complete score
   path, suspect provenance, affected evals, quarantine, reversibility, and
   source preservation.

The evidence receipt is the final proof moment before the title card.

## Video contract

`pnpm video` must perform the entire pipeline:

1. Reset fixtures and demo state.
2. Start the local dashboard.
3. Replay the deterministic event trace through the real UI.
4. Capture picture through Playwright.
5. Generate or reuse cached narration audio.
6. Burn captions into the video.
7. Mux picture and audio with ffmpeg.
8. Produce `demo/video.mp4` and exit successfully.

The final render must not depend on live model responses or external network
latency. Natural narration may be generated earlier through OpenRouter and
cached. If that cache is unavailable, use macOS `say` and continue.

### Shot plan: 60–75 seconds

| Time | Picture | Narration purpose |
| --- | --- | --- |
| 0–10s | Full-screen problem/solution hook, then healthy chart | Give judges time to read the category and register the healthy 92% baseline |
| 10–19s | Session #12 lands; score drops; issue appears | Show the failure without explanation overhead |
| 19–32s | Bisect stream narrows 32 memories to one | Make the engineering visually legible |
| 32–43s | Suspect memory reveal | Deliver the central payoff |
| 43–55s | Quarantine and recovery animation | Complete the debugging story |
| 55–65s | Core-generated evidence receipt | Prove the full causal chain in one readable view |
| 64.5–75s | Repository title card | Leave the purpose, repository map, and event attribution on screen |

Narration lives in `demo/VIDEO.md`. Use short declarative sentences with room
for the visuals to breathe. Captions are mandatory because judges may watch
muted.

Final title card:

```text
SUSPECT MEMORIES
Find the memory that broke your agent.
Git bisect for learned state.

built, tested, and narrated by machines
The Fast Hackathon · Y Combinator
hosted by Greptile · Stripe sponsor · August 2026
```

## Execution protocol — autonomous one-shot with hard gates

Execute steps 0–6 in one continuous run. Do not wait for human approval between
steps, but never advance merely because code was written. Every step has a
mechanical proof gate.

For each numbered step:

```text
record start time
→ implement only the current step
→ create the required proof
→ verify the proof mechanically
→ fix the current step until the proof passes
→ record elapsed time and decisions
→ commit with a small present-tense message
→ automatically continue to the next step
```

Store timestamps, elapsed time, fallbacks, cuts, and proof commands in
`demo/BUILD_LOG.md`. Store durable proof artifacts under
`demo/proofs/step-N/`.

Stop the one-shot run only when:

- all steps are complete;
- a prerequisite is missing and the spec provides no fallback;
- continuing would violate the honesty contract, safety rules, or hard
  four-hour limit.

Do not stop for architecture preferences, optional polish, or a failed first
attempt. Fix the current step or take its specified fallback.

### Step proof gates

| After step | Required proof |
| --- | --- |
| 0 — storyboard | `demo/VIDEO.md` contains a 60–75 second shot table, narration, complete state list, transition order, and title card |
| 1 — spike | `demo/DISCOVERY.md` records measured findings and contains either sanitized fixtures or the explicit decision `SHIM — TIMER EXPIRED` |
| 2 — dashboard | Screenshots under `demo/proofs/step-2/` show every state from `healthy` through `title_card`; core is not yet required |
| 3 — rig | Playwright walks the entire state machine on seeded data and writes a capture or trace under `demo/proofs/step-3/` |
| 4 — core | One core smoke-test file proves 92/58/92, pins the poison, and verifies reset; a core-only audit passes with the dashboard unplugged |
| 5 — integration | The UI consumes the event trace generated by `packages/core`; no parallel hand-authored result source remains |
| 6 — final | Offline `pnpm video` succeeds twice; duration is 60–75 seconds; captions and audio exist; a final contact sheet is inspected |

If a proof fails, the corresponding step is incomplete. Do not hide failures in
the build log or defer them to a later step.

### Commit protocol

- Initialize Git before step 0 if this directory is not already a repository.
- Commit once after every completed step.
- Use small present-tense messages describing the artifact, not the activity.
- Include proof artifacts and `demo/BUILD_LOG.md` in the corresponding commit.
- Do not squash the seven step commits; the public history is part of the
  brand artifact.

## Build order — four-hour hard stop

Do not reorder. The footage is designed before the product implementation.

0. **Video contract and storyboard — 15 min.** Write `demo/VIDEO.md`, create
   the shot timing table, and define every dashboard state required by the
   final capture.
1. **Codex memory feasibility spike — 25 min.** Inspect real memory files and
   isolation. Copy sanitized examples or switch to the fixture capture shim
   when the timer expires.
2. **Hero dashboard — 45 min.** Build the complete visual composition with
   seeded data. Every final video frame should already be representable.
3. **Deterministic demo rig — 35 min.** Implement the UI state machine,
   authored event timing, Playwright capture skeleton, and reset command.
4. **Thin real core — 55 min.** Implement memory fixtures, deterministic exam,
   poison, single-culprit bisection, quarantine, and event-trace generation.
5. **Integration and rehearsal — 30 min.** Connect the real event trace to the
   prepared UI and rehearse the complete arc twice. Fix only blockers and
   visible defects.
6. **Render and brand polish — 35 min.** Generate narration, captions, final
   video, README hero asset, title card, and submission-ready output.

Total: **240 minutes**.

If time slips, cut in this order:

1. Any real-memory adapter stretch work.
2. Headless live Codex execution.
3. Secondary README documentation.
4. Non-visible abstractions.

Never cut the reveal, recovery, narration, captions, or deterministic capture.

## Tests

Write exactly one core smoke-test file containing the tests that protect the
footage. Playwright capture and proof scripts are allowed, but do not grow a
second behavioral test suite.

1. The healthy, poisoned, and recovered fixtures produce 92%, 58%, and 92%.
2. The bisection engine returns the seeded poison memory.
3. `pnpm reset` restores the known initial demo state.

Before the final render, run `pnpm video` twice from a clean reset with model
credentials unavailable and offline demo mode enabled. Both outputs must
complete with identical visual timing. The implementation must make any model
or external-network attempt during final rendering fail loudly.

## Safety and privacy

- Bind local HTTP and WebSocket servers to `127.0.0.1`.
- Automated runs use an isolated demo memory directory.
- Never render the developer's live memory directory directly.
- Use only isolated sanitized memory fixtures in automated runs.
- Search fixtures, captions, logs, and rendered frames for API keys, personal
  data, private repository names, and unrelated user content.
- Quarantine remains reversible and never deletes source memories.

## Out of scope

Do not build or stub:

- Authentication, accounts, teams, or cloud deployment.
- Production monitoring or alerting.
- Multiple memory providers.
- Statistical replay confidence.
- Multiple interacting suspect memories.
- Arbitrary eval suites or LLM-as-judge grading.
- Memory editing or deletion.
- Comprehensive test coverage.
- Mobile layout, accessibility certification, theming, or design systems.
- Framework migrations, databases, queues, workers, or distributed systems.
- Any feature that cannot be seen or meaningfully explained in the video.

## Repository as supporting evidence

The repository should reinforce the video without competing with it:

- Public GitHub repository with MIT license.
- Clean root containing README, LICENSE, original `SPEC.md`, and this
  `SPEC_VIDEO_FIRST.md`.
- README order: one-line pitch, video/GIF, why it matters, architecture,
  four-command quickstart, honest prototype limitations.
- Small present-tense commits with no cleanup theater.
- `demo/SCRIPT.md` contains the longer three-minute live-demo version and a
  short Q&A sheet.

## Final definition of done

The project is complete when all of the following are true:

- `pnpm video` creates a polished 60–75 second `demo/video.mp4` without manual
  intervention.
- The video contains poison, issue, hunt, reveal, quarantine, recovery,
  narration, captions, and title card.
- The poison, bisection, and recovery are backed by the real thin core.
- The final render succeeds in offline demo mode with model credentials
  unavailable and performs no live model calls.
- Steps 0–6 each have a proof artifact, build-log entry, and dedicated commit.
- The video has been watched from beginning to end at normal speed and muted.
- A stranger can explain the concept after seeing only the video once.

The video is the product. The repository is the proof that the product is not
an illusion.
