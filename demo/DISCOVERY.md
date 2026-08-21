# Codex Memory Feasibility Spike

## Decision

**SANITIZED FIXTURES READY — USE THE CAPTURE SHIM.**

The autonomous build guardrail forbids reading the developer's live memory
directory. The spike therefore did not inspect, copy, enumerate, or render any
live memory file.

The spec explicitly permits a capture shim when native memory discovery or
isolation would endanger the deterministic video. We take that fallback now
rather than spending the 25-minute spike attempting to weaken the safety rule.

## Measured environment

| Check | Result |
| --- | --- |
| Node runtime | Available; newer than the required Node 22 baseline |
| pnpm | Available |
| ffmpeg and ffprobe | Available |
| Git | Initialized locally |
| Live memory access | Not attempted; prohibited for this automated run |
| Final render strategy | Offline event-trace playback |

## Fixture shape

Synthetic memories are Markdown files with small YAML frontmatter:

```md
---
id: memory-01
sessionId: 8
createdAt: 2026-08-21T18:00:00Z
---

Learned: DialTone accepts E.164 numbers with a leading plus sign.
```

The adapter treats the Markdown file as the memory boundary. Frontmatter is
used only for deterministic fixture provenance in the dashboard.

The three examples under `fixtures/sanitized-memories/` are entirely synthetic
and contain no real user, repository, account, or memory data.

## Isolation contract

- Core tests copy fixtures into `demo/.codex-home/memory/`.
- Reset deletes and recreates only that isolated directory.
- Quarantine is stored in `demo/state/quarantine.json`.
- Automated commands reject memory roots outside the repository's `demo/`
  directory.
- The final renderer reads only the generated core event trace.

## Fallback consequences

- The video remains honest about score change, bisection, and recovery.
- The project does not claim that the shim is a production Codex memory
  adapter.
- The optional meta-moment uses sanitized synthetic build memories.
- Headless live Codex execution is cut before it can threaten the schedule.

