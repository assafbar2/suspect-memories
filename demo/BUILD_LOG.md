# Build Log

## Step 0 — video contract and storyboard

- Started: 2026-08-21T22:03:51Z
- Budget: 15 minutes
- Scope: narration, 60–75 second shot table, complete state storyboard,
  transition order, title card, honesty map
- Fallbacks or cuts: none
- Proof command: `node demo/proofs/step-0/verify-video-contract.mjs`
- Proof result: passed — 72 seconds, all 10 states and required sections found
- Finished: 2026-08-21T22:04:06Z
- Elapsed: 15 seconds

## Step 1 — Codex memory feasibility spike

- Started: 2026-08-21T22:04:43Z
- Budget: 25 minutes
- Scope: choose a safe memory-fixture strategy and document isolation
- Decision: sanitized capture shim; live memory access prohibited by run guardrail
- Cut: headless live Codex execution
- Proof command: `node demo/proofs/step-1/verify-discovery.mjs`
- Proof result: passed — three synthetic fixtures found, no forbidden tokens
- Finished: 2026-08-21T22:05:14Z
- Elapsed: 31 seconds

## Step 2 — hero dashboard

- Started: 2026-08-21T22:05:36Z
- Budget: 45 minutes
- Scope: complete terminal composition with all ten static demo states
- Core dependency: none; screens use seeded presentation data only
- Proof command: `pnpm proof:dashboard`
- Proof result: passed — build succeeded and all ten 1440×900 state screenshots matched their requested state
- Visual inspection: healthy, suspect, resolved, and title frames accepted; healthy eval panel corrected before commit
- Finished: 2026-08-21T22:08:45Z
- Elapsed: 3 minutes 9 seconds

## Step 3 — deterministic demo rig

- Started: 2026-08-21T22:09:14Z
- Budget: 35 minutes
- Scope: strict state machine, authored timeline, isolated reset, Playwright walk
- Proof command: `pnpm reset && pnpm proof:rig`
- Proof result: passed — invalid jump rejected; all ten states observed in order; 3.2-second proof capture written
- Finished: 2026-08-21T22:10:11Z
- Elapsed: 57 seconds

## Step 4 — thin real core

- Started: 2026-08-21T22:10:33Z
- Budget: 55 minutes
- Scope: 32 memory fixtures, deterministic exam, single-culprit bisection, quarantine, core trace
- Required audit: dashboard unplugged; 92 → 58 → 92; memory-32; five replays
- Proof commands: `pnpm reset && pnpm test:core && pnpm audit:core`
- Proof result: passed — three smoke tests, TypeScript check, and dashboard-unplugged audit all green
- Audit result: 92 → 58 → 92; memory-32; five replays; reversible quarantine; eight core states
- Finished: 2026-08-21T22:14:30Z
- Elapsed: 3 minutes 57 seconds

## Step 5 — integration and rehearsal

- Started: 2026-08-21T22:15:21Z
- Budget: 30 minutes
- Scope: serve the generated core trace directly to the dashboard and rehearse twice
- Fake-source rule: dashboard may choreograph timing but may not own scores, rounds, suspect text, or recovery
- Proof command: `pnpm reset && pnpm build && pnpm proof:integration`
- Proof result: passed — dashboard loaded the disk trace exactly and completed two full rehearsals
- Fake-source check: no hardcoded poison text, score returns, or seeded bisect table remain in dashboard source
- Visual inspection: resolved frame accepted with trace-derived score, suspect, replay count, and quarantine state
- Finished: 2026-08-21T22:17:32Z
- Elapsed: 2 minutes 11 seconds

## Step 6 — render and brand polish

- Started: 2026-08-21T22:18:12Z
- Budget: 35 minutes
- Scope: cinematic motion, offline narration, burned-in captions, final render, README, contact sheet
- Offline rule: strip model credentials and abort every non-local browser request
- Proof command: `env -u OPENAI_API_KEY -u ANTHROPIC_API_KEY DEMO_OFFLINE=1 pnpm proof:video`
- Proof result: passed — two credential-free offline renders completed at 72 seconds, 1440×900, H.264 + stereo AAC
- Timing proof: seven sampled frames across both renders exceeded 0.98 SSIM; contact sheet inspected
- Muted watch: completed at 1× playback; video ended at 72 seconds
- Network proof: browser attempted zero non-local requests; source scan found zero model-call paths
- Privacy scan: no API keys, user home paths, or private data found in fixtures, narration, captions, logs, or README
- Finished: 2026-08-21T22:38:23Z
- Elapsed: 20 minutes 11 seconds

## Post-review polish — brand, safety, and reproducibility

- Finished: 2026-08-22T07:10:02Z
- Opening: moved the Git-bisect analogy into the first six seconds
- Honesty: rewrote the meta beat to identify sanitized fixtures explicitly
- Safety: escaped trace-derived memory text and added an executable-markup proof
- Legibility: added focused hunt and suspect-reveal compositions
- State clarity: removed double candidate highlighting and corrected recovery copy/release state
- Audio: two-pass normalized to -15.8 LUFS / -1.5 dBTP at 48 kHz stereo
- Distribution: made `demo/video.mp4` trackable and linked it from the README hero
- Setup: documented macOS, ffmpeg, and Playwright prerequisites
- Verification: core tests, unplugged audit, integration rehearsals, two offline renders, visual similarity, privacy scan, and muted 1× playback all passed

## Final submission pass — visible browser and natural voice

- Finished: 2026-08-22T20:54:19Z
- Narration: generated and cached through OpenRouter using Microsoft MAI-Voice-2, Harper US, speed 1.12
- Offline boundary: final render removes OpenAI, Anthropic, and OpenRouter credentials before capture
- Browser proof: drove the full state machine in visible installed Google Chrome (`headless: false`) and recorded `demo/browser-walkthrough.mp4`
- Judge docs: rewrote README to a 345-word, two-minute scan with video links, real-proof bullets, four-command run path, and explicit limitations
- Consistency: removed the stale “no other AI vendor” claim and documented narration as build-time tooling only
- Verification: core, XSS boundary, integration, human-voice render, visible-Chrome recording, audio normalization, muted playback, and link checks passed

## Hackathon live baseline

- Recorded: August 23, 2026 at 12:43:11 PM PDT
- Branch: `hackathon-2026`
- First event-time disclosure commit: `59fcd64`
- Prepared prototype baseline: `a12530b` / `pre-hackathon-prototype`
- PREWORK.md SHA-256: `19ce52182cf3846580a51b7469df36c840e529dabda546414388134e7375e9e4`
- Core: 3 tests passed; `92 → 58 → 92`; `memory-32`; five replays
- Audit: dashboard unplugged and green
- Integration: two rehearsals matched the disk trace; memory markup remained inert
- Video: 72 seconds, 1440×900 H.264, 48 kHz stereo AAC, -15.6 LUFS / -1.5 dBTP
- Baseline verdict: green before event-time product changes

## Hackathon phase 1 — core evidence receipt

- Completed: 2026-08-23 12:45:41 PDT
- Core trace version: 2
- Added: healthy, regressed, and recovered scores in one receipt
- Added: suspect ID, filename, source session, replay count, and affected eval IDs
- Added: quarantine status, reversibility, and source-preserved confirmation
- Comment added: receipt freezes only after recovery is verified
- Proof: existing three-test core suite and dashboard-unplugged audit pass

## Hackathon phase 2 — focused receipt UI

- Completed: 2026-08-23 12:47:28 PDT
- Replaced: sanitized meta ledger with a core-backed attribution receipt
- Visible fields: score path, suspect ID/file, source session, replay count, affected evals, quarantine, reversibility, and source preservation
- Focus: full-screen judge-readable composition during the existing `meta` state
- Safety: all trace-derived strings pass through the existing HTML escape boundary
- Comment added: receipt values come only from the core trace
- Proof: TypeScript build and all ten dashboard state screenshots pass

## Hackathon phase 3 — receipt trace proof

- Completed: 2026-08-23 12:48:54 PDT
- Added: machine-readable value attributes for every receipt field
- Compared: complete browser receipt against `coreTrace.evidenceReceipt`
- Rehearsed: two full state-machine runs with exact disk-trace equality
- Security: hostile memory and receipt markup rendered as inert text
- Result: receipt matches the standalone core trace field for field

## Hackathon phase 4 — fresh event media

- Completed: 2026-08-23 1:01:33 PM PDT
- Generated: new MAI-Voice-2 Harper narration from the updated event script
- Captured: fresh dashboard screenshots including the evidence receipt
- Rendered: fresh 72-second submission video with credentials removed
- Recorded: fresh visible Google Chrome walkthrough with the receipt
- Verified: two offline renders, minimum SSIM 0.975, -15.7 LUFS / -1.5 dBTP
- Inspected: updated contact sheet and visible-Chrome receipt frame
- Muted playback: completed at 1× through 72 seconds
- PREWORK.md: intentionally excluded from event implementation commits

## Hackathon final acceptance

- Completed: 2026-08-23 1:01:33 PM PDT
- Core: 3 tests pass; receipt scores and suspect evidence match
- Audit: dashboard unplugged; trace version 2; receipt included
- Integration: two rehearsals; field-for-field receipt equality; hostile markup inert
- Video: H.264 1440×900, AAC 48 kHz stereo, credentials removed, no external requests
- Browser: installed Google Chrome, visible run, `headless: false`, no external requests
- Documentation: README, specification, test guide, demo script, video contract updated
- Verdict: event branch ready for review; not merged into main

## Hackathon phase 5 — presentation and event branding

- Completed: 2026-08-23 1:23:16 PM PDT
- PREWORK.md: cleaned, shortened, and updated with prepared versus live work
- Branding: The Fast Hackathon at Y Combinator, hosted by Greptile, Stripe sponsor, August 2026
- Added: `CODE_WALKTHROUGH.md` with a function-by-function reading path
- Added: `demo/PITCH.md` with a two-minute script, close, and likely Q&A
- Rendered: fresh branded submission video and visible Chrome walkthrough
- Verified: TypeScript build, dashboard screenshots, two offline renders, audio, timing, and muted playback

## Hackathon phase 6 — video-only submission cut

- Completed: 2026-08-23 2:16:31 PM PDT
- Submission format: one standalone 72-second narrated video
- Purpose title: “Find the memory that broke your agent.”
- Method analogy: “Git bisect for learned state.”
- README: added a plain-English memory-boundary explanation
- Narration: rewrote the receipt and closing lines for natural speech
- Presentation guide: changed to speak briefly, play the video, then close
- Rendered: fresh submission video and visible Chrome backup
- Verified: 72 seconds, H.264 1440×900, AAC 48 kHz stereo, -15.5 LUFS / -1.5 dBTP
- Offline proof: credentials removed, no forbidden model calls, timing verified twice
- Muted proof: complete at 1× playback

## Hackathon phase 7 — submission video version two

- Completed: August 23, 2026 at 2:55:26 PM PDT
- Preserved: version one at Git tag `submission-video-v1`
- Opening: added a five-second full-screen problem/solution hook
- Captions: changed to larger bold amber text with a stronger border
- Voice: switched the complete narration to Deepgram Aura-2 Thalia at speed 1.08
- Receipt narration: rewritten as natural speech rather than a checklist
- Final slide: added repository URL and maps for core, dashboard, demo, and proofs
- Duration: extended from 72 to 75 seconds
- Repository docs: added a plain-English explanation of the memory boundary and Sanity score
- Verification: two offline renders, 75-second muted playback, timing comparison, audio normalization, and visible Chrome recording pass

## Hackathon phase 8 — opening synchronization fix

- Completed: August 23, 2026 at 3:47:19 PM PDT
- Preserved: previous cut at Git tag `submission-video-v2`
- Opening: extended from six to eight seconds
- Timeline: shifted poison, issue, and bisection states together to preserve later timing
- Narration: regenerated Thalia timing for the shifted early sequence
- Renderer: stopped recording on page close and trimmed from measured browser pre-roll
- Proof: compares stable, downscaled grayscale frames to ignore scanline phase
- Result: two fresh 75-second renders exceed 0.995 similarity at every sampled state
- Muted playback: completed at 1× through 75 seconds

## Hackathon phase 9 — healthy baseline hold

- Completed: August 23, 2026 at 4:14:08 PM PDT
- Preserved: prior approved cut at Git tag `submission-video-v2-approved`
- Healthy baseline: increased visible hold from roughly 0.6 to 2.6 seconds
- Regression: moved from 8 to 10 seconds
- Issue: moved from 12 to 14 seconds
- Bisection: moved from 17 to 19 seconds and compressed safely before the fixed 32-second reveal
- Narration and captions: shifted together; all later timing unchanged
- Renderer: measured pre-roll remains stable with no frozen post-roll in the final cut
- Proof: two fresh renders exceed 0.995 structural similarity at all stable checkpoints
- Audio: Thalia narration at -15.4 LUFS / -1.4 dBTP
- Muted playback: completed at 1× through 75 seconds

## Hackathon phase 10 — submission cleanup gate

- Completed: August 23, 2026 at 4:32:12 PM PDT
- Removed: macOS metadata and the obsolete 8-second timing frame
- Updated: storyboard verifier for the final purpose-first title and 75-second runtime
- Disclosure: completed event-time commit list and removed leftover draft wording
- Dependencies: production audit reports no known vulnerabilities
- Quality: both TypeScript projects compile and the dashboard builds
- Core: tests and unplugged receipt audit pass
- Browser: integration, state-machine, hostile-markup, and receipt equality proofs pass
- Media: two fresh offline renders pass at minimum 0.99 structural similarity
- Playback: final 75-second video completes muted at 1×
- Repository: docs, links, secrets, tracked-file hygiene, and Git integrity pass
