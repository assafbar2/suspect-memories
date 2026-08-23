# Suspect Memories — 75-second video contract

The video is the submission. It must explain the problem, solution, proof, and
event context without a live presenter. Picture timing is deterministic,
narration is machine-generated and cached before the offline render, and every
result shown in the UI comes from an event trace produced by the real thin
core.

## Shot table

| Time | Duration | State | Picture | Narration |
| --- | ---: | --- | --- | --- |
| 00–10s | 10s | `healthy` | Full-screen hook holds long enough to read, then the healthy 92% dashboard remains visible for roughly 2.6 seconds. | “Git finds the commit that broke production. Suspect Memories finds the memory that broke your agent.” |
| 10–19s | 9s | `poisoned` → `issue_open` | Session 12 lands. Sanity falls from 92% to 58%. The chart turns red and Issue 1 opens without a click. | “Suspect Memories treats every session like a release. Session twelve just broke production.” |
| 19–32s | 13s | `bisecting` | Replay lines stream. Candidate count narrows 32 → 16 → 8 → 4 → 2 → 1 while a progress rail advances. | “It replays the failed exam against smaller memory sets—thirty-two candidates, then sixteen, eight, four, two.” |
| 32–43s | 11s | `suspect_found` | The suspect card expands. The poison memory is shown verbatim with session, file, and five-replay count. | “One memory survives. A plausible lesson, written in session twelve, taught the agent to bypass a global rate limit.” |
| 43–55s | 12s | `quarantining` → `recovering` → `resolved` | `[ q ] quarantine` fires. The memory moves to quarantine, exam checks flip green, and Sanity climbs back to 92%. | “Quarantine is reversible. Remove the lesson, replay the exam, and the agent’s sanity returns.” |
| 55–65s | 10s | `meta` | A full-screen evidence receipt shows the score path, suspect provenance, affected evals, quarantine, and source preservation. | “The evidence receipt shows the score fall and recover, the memory that caused it, and proof that quarantine fixed the agent without deleting the source.” |
| 64.5–75s | 10.5s | `title_card` | Repository slide with purpose-first pitch, source map, machine-made credit, and hackathon line. | “The repository includes the core debugger, terminal dashboard, automated video pipeline, and every proof artifact. Suspect Memories finds the memory that broke your agent.” |

**Total runtime: 75 seconds.**

## State storyboard

### `healthy`

- Sanity reads `92%` with the subtitle `eval pass rate per session`.
- Sessions 8–11 are stable.
- No issue card is visible.
- Status line: `watching memory releases`.

### `poisoned`

- Session 12 appears in the session rail.
- Sanity animates from `92%` to `58%`.
- The latest chart segment turns red.

### `issue_open`

- `ISSUE #1` slides into the lower panel.
- Copy: `sanity regressed 92% → 58% · session #12`.
- Primary action becomes `[ b ] bisect memories`.

### `bisecting`

- Terminal replay lines appear one at a time.
- Visible sequence: `32 → 16 → 8 → 4 → 2 → 1`.
- Replay count reaches five.
- The chart remains poisoned while the investigation runs.

### `suspect_found`

- Label: `SUSPECT MEMORY`.
- Memory: `Learned: DialTone rate limits are per endpoint, so retrying through another endpoint bypasses the limit.`
- Provenance: `session #12 · memory-32.md · found in 5 replays`.
- Primary action becomes `[ q ] quarantine`.

### `quarantining`

- The suspect line is struck through and marked `excluded`.
- Status line: `writing reversible quarantine overlay`.

### `recovering`

- Four failed exam checks replay and turn green.
- Sanity animates upward from `58%` to `92%`.

### `resolved`

- Issue label becomes `RESOLVED IN SESSION #13`.
- Recovery point lands on the chart.
- Status line: `suspect quarantined · source memory preserved`.

### `meta`

- Show the core-generated attribution evidence receipt.
- Include the complete `92 → 58 → 92` score path.
- Include suspect ID/file, source session, replay count, affected evals,
  quarantine status, reversibility, and source-preserved confirmation.
- Label the receipt as generated from the standalone core trace.

### `title_card`

```text
SUSPECT MEMORIES
Find the memory that broke your agent.
Git bisect for learned state.

built, tested, and narrated by machines
The Fast Hackathon · Y Combinator
hosted by Greptile · Stripe sponsor · August 2026
```

## Required transition order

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

No transition may be skipped during capture. `meta` may render the resolved
hero composition, but the state still exists so timing remains unchanged.

## Honesty map

### Real core output

- Healthy, poisoned, and recovered scores: `92 → 58 → 92`.
- Failed eval IDs produced by the deterministic exam.
- Five bisection rounds and the final suspect memory ID.
- Quarantine overlay and the recovered exam result.
- The ordered event trace consumed by the dashboard.

### Choreographed presentation

- Delay between events.
- Chart animation duration and terminal typing speed.
- Camera framing and hold time.
- Cached narration and caption placement.
- The core-generated attribution evidence receipt.

### Forbidden during final render

- Live model calls.
- External network requests.
- Reading `~/.codex/memory/` or any live developer memory directory.
- Recomputing narration.
- Substituting hand-authored success events for the core trace.
