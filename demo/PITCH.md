# Two-Minute Presentation

## Script

AI agents now learn across sessions. That is useful—but it introduces a new
failure mode: an agent can learn the wrong thing and keep carrying it forward.

When normal software breaks, Git can help us find the commit that caused it.
But when an agent's behavior gets worse, there is no equivalent answer to:
**which memory broke the agent?**

That is Suspect Memories.

It treats every agent session like a software release. After each session, the
agent takes a fixed behavioral exam. We call the score Sanity.

Here the agent is healthy at 92 percent. Then session twelve writes one
plausible but incorrect lesson: that rate limits can be bypassed by switching
endpoints. The next exam falls to 58 percent, and Suspect Memories automatically
opens an issue.

The system then replays only the evals that changed, against smaller sets of
memory. Thirty-two candidates become sixteen, eight, four, two, and finally one
suspect: `memory-32`, written in session twelve.

Quarantine is reversible. We exclude that memory without deleting the source,
rerun the exam, and Sanity returns to 92 percent.

The new evidence receipt is important because it makes the attribution
auditable in one view: healthy, regressed, recovered; the suspect file and
session; five replays; four affected evals; quarantine applied; source memory
preserved. Every value comes from the same standalone core trace—not from
hardcoded presentation data.

The core, dashboard, natural narration, browser recording, captions, and final
video are all generated and verified by the repository. The final render makes
no model calls and no external browser requests.

Suspect Memories is Git bisect for an agent's learned behavior: release health,
attribution, and rollback for AI memory.

Built with Codex at The Fast Hackathon at Y Combinator, hosted by Greptile, with
Stripe as a sponsor—August 2026.

## Optional Closing Line

Agents are starting to remember. They also need a way to forget safely.

## Likely Questions

### Is the attribution real?

Yes. The standalone core changes `92 → 58 → 92` and identifies `memory-32` in
five replays with the dashboard unplugged.

### Is the video fake?

The timing is choreographed. The displayed scores, suspect, eval IDs,
quarantine, and recovery come from the real core trace.

### Is this production-ready?

No. It is an honest deterministic single-suspect prototype. The next step is
supporting noisy evals, interacting memories, and real memory providers.

### What was built during the hackathon?

The event branch added the core-generated evidence receipt, browser/core field
proof, hostile-markup coverage, focused receipt UI, and fresh narration,
screenshots, videos, and acceptance artifacts.

