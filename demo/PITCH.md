# Two-Minute Presentation

The hackathon submission itself is video-only. `demo/video.mp4` is therefore
the primary presentation and must stand on its own. The spoken format below is
for an in-room demo, follow-up conversation, or Q&A.

## Recommended Format

Do not speak over the demo. Introduce the problem, play the 75-second narrated
video, then close with what is technically real.

```text
~25 seconds speaking
→ 75-second video
→ ~20 seconds speaking
= roughly two minutes
```

## Opening — Say This

AI agents are starting to remember things across sessions. That is useful, but
it creates a new failure mode: an agent can learn the wrong lesson and keep
carrying it forward.

With normal software, Git helps us identify the commit that caused a
regression. But when an agent gets worse, there is no equivalent answer to:
which memory broke the agent?

Suspect Memories is a debugger for that problem.

## Then Play the Video

Play:

`demo/video.mp4`

Do not narrate over it. The video already contains natural narration and
captions. Let the poison, hunt, reveal, recovery, and evidence receipt land on
their own.

## Closing — Say This

What you just saw is generated from the real core, not hardcoded demo results.
The evidence receipt puts the complete story in one place: you can see the
score fall and recover, the exact memory and session that caused it, the four
checks it broke, and the five replays that narrowed it down. It also confirms
that quarantine fixed the agent without deleting the source memory.

The final render runs offline with no model credentials and no external browser
requests.

Suspect Memories gives agents release health, attribution, and a safe way to
forget.

Built with Codex at The Fast Hackathon at Y Combinator, hosted by Greptile,
with Stripe as a sponsor—August 2026.

## Optional Final Line

Agents are starting to remember. They also need a way to forget safely.

## If the Video Cannot Play

Use the visible browser walkthrough and say this while advancing the states:

1. “The agent is healthy at 92 percent.”
2. “Session twelve teaches one plausible but incorrect lesson.”
3. “The exam falls to 58 percent and an issue opens.”
4. “Five replays narrow 32 memories to memory-32.”
5. “Quarantine excludes it without deleting the source.”
6. “The exam returns to 92 percent.”
7. “The receipt proves the complete chain from regression to recovery.”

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
proof, hostile-markup coverage, focused receipt UI, fresh media, and full
acceptance artifacts.
