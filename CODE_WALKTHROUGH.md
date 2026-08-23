# Code Walkthrough

Read the project in this order. It moves from the product claim to the core,
then to the dashboard and video pipeline.

## 1. Start With the Claim

Read:

- `README.md`
- `fixtures/exam.json`
- `fixtures/memories/memory-32.md`

The README states the promise. The exam defines what “healthy” means.
`memory-32.md` is the single lesson that creates the regression.

## 2. Understand How Memories Enter the System

Read `packages/core/src/memory-store.ts`.

The “memory boundary” is simply the line between Suspect Memories and whatever
system stores the agent's memories.

The core should not need to know whether memories came from Markdown files, a
database, or an API. It talks to a small `MemoryStore` contract instead:

```text
Suspect Memories core
        │
        ▼
MemoryStore contract
        │
        ▼
FileMemoryStore adapter
        │
        ├── isolated Markdown memories
        └── quarantine.json
```

In this prototype, `FileMemoryStore` is the adapter. It reads synthetic
Markdown memories from the isolated demo directory. Quarantine does not edit or
delete those files; it writes an ID to a separate exclusion list. When context
is built for a replay, quarantined IDs are left out.

This separation matters for two reasons:

1. The bisection and exam logic stay independent of the storage format.
2. Memory content is treated as external input and escaped before reaching the
   dashboard.

Important functions:

- `parseMemory` reads one Markdown memory and its provenance.
- `FileMemoryStore.list` loads the ordered memory set.
- `FileMemoryStore.inject` is the boundary crossing: it converts selected,
  non-quarantined memories into the context used by the exam.
- `FileMemoryStore.quarantine` writes the reversible exclusion list.
- `FileMemoryStore.reset` restores the clean state.

## 3. Follow the Score Change

Read `packages/core/src/exam.ts`.

The Sanity score does not grade an individual memory. It grades the agent's
behavior under the currently included memory set. Bisection changes that set
and watches whether the regression-specific exam failures remain.

- `loadExam` loads the fixed twelve-question exam.
- `answerItem` changes only poison-sensitive answers when the poison is present.
- `runExam` injects the selected memories, grades every answer, and calculates
  Sanity.

This is where `92 → 58` becomes real.

## 4. Follow the Attribution

Read `packages/core/src/bisect.ts`.

- `bisectMemories` repeatedly tests half of the remaining memory candidates.
- Each replay uses only the evals that changed during the regression.
- Five rounds reduce 32 memories to `memory-32`.

## 5. See the Whole Product Flow

Read `packages/core/src/trace.ts`.

`generateCoreTrace` is the most important function in the repository. It:

1. resets quarantine;
2. runs the healthy exam;
3. adds the poison and runs the regressed exam;
4. identifies the affected evals;
5. bisects the memory set;
6. quarantines the suspect;
7. verifies recovery;
8. freezes the attribution evidence receipt;
9. emits the ordered event trace consumed by the UI.

Then read `packages/core/test/core.smoke.test.ts` and
`demo/proofs/step-4/core-audit.mjs` to see how the core claim is proved without
the dashboard.

## 6. Follow the Trace Into the UI

Read `packages/dashboard/src/main.ts`.

Key areas:

- `CoreTrace` and `EvidenceReceipt` describe the browser data contract.
- `escapeHtml` protects the memory-to-HTML trust boundary.
- `renderIssue` shows the regression and suspect.
- `renderEvidenceReceipt` renders every core receipt field.
- `render` composes each dashboard state.
- `transition` enforces the forward-only demo state machine.

Read `packages/dashboard/src/style.css` afterward for the terminal aesthetic and
the focused hunt, reveal, and receipt compositions.

## 7. Follow the Browser Proof

Read `demo/proofs/step-5/verify-integration.mjs`.

It launches the dashboard, walks the state machine twice, compares every
receipt field with `coreTrace.evidenceReceipt`, and attempts hostile HTML in
both the memory and receipt paths.

## 8. Follow the Video Pipeline

Read in this order:

- `demo/timeline.json`
- `demo/narration.json`
- `demo/generate-narration.mjs`
- `demo/render-video.mjs`
- `demo/proofs/step-6/verify-final.mjs`

`render-video.mjs` resets the demo, regenerates the core trace, mixes cached
narration, drives the browser states on the authored timeline, blocks external
requests, records the browser, normalizes audio, and produces the MP4.

`verify-final.mjs` renders twice without model credentials and verifies video,
audio, timing, and contact-sheet output.

## Fastest Reading Path

If you have only fifteen minutes, read:

1. `packages/core/src/trace.ts`
2. `packages/core/src/bisect.ts`
3. `packages/dashboard/src/main.ts` — search for `renderEvidenceReceipt`
4. `demo/proofs/step-5/verify-integration.mjs`
5. `demo/render-video.mjs`
