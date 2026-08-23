import "./style.css";

const supportedStates = [
  "healthy",
  "poisoned",
  "issue_open",
  "bisecting",
  "suspect_found",
  "quarantining",
  "recovering",
  "resolved",
  "meta",
  "title_card",
] as const;

type DemoState = (typeof supportedStates)[number];

interface BisectRound {
  round: number;
  inputCount: number;
  testedCount: number;
  remainingCount: number;
  reproduced: boolean;
  remainingIds: string[];
}

interface EvidenceReceipt {
  scores: { healthy: number; regressed: number; recovered: number };
  suspect: { id: string; fileName: string; sessionId: number };
  replayCount: number;
  affectedEvalIds: string[];
  quarantine: {
    status: "quarantined";
    memoryId: string;
    reversible: boolean;
    sourcePreserved: boolean;
  };
}

interface CoreTrace {
  version: number;
  offline: boolean;
  memoryCount: number;
  examTotal: number;
  scores: { healthy: number; poisoned: number; recovered: number };
  regressionEvalIds: string[];
  suspect: { id: string; text: string; sessionId: number; fileName: string };
  replayCount: number;
  quarantine: string[];
  evidenceReceipt: EvidenceReceipt;
  events: Array<{
    at: number;
    state: DemoState;
    source: "core" | "presentation";
    data: Record<string, unknown>;
  }>;
}

const response = await fetch("/core-trace.json", { cache: "no-store" });
if (!response.ok) throw new Error(`Core trace unavailable: HTTP ${response.status}`);
const coreTrace = (await response.json()) as CoreTrace;
const states = coreTrace.events.map((event) => event.state);
if (
  states.length !== supportedStates.length ||
  states.some((state, index) => state !== supportedStates[index])
) {
  throw new Error(`Core trace state order is invalid: ${states.join(" → ")}`);
}

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character] ?? character,
  );

declare global {
  interface Window {
    suspectDemo: {
      getState: () => DemoState;
      getStates: () => readonly DemoState[];
      getTrace: () => CoreTrace;
      transition: (next: DemoState) => DemoState;
      reset: () => DemoState;
    };
  }
}

const stateLabels: Record<DemoState, string> = {
  healthy: "WATCHING",
  poisoned: "REGRESSION",
  issue_open: "ISSUE OPEN",
  bisecting: "BISECTING",
  suspect_found: "SUSPECT FOUND",
  quarantining: "QUARANTINING",
  recovering: "REPLAYING",
  resolved: "RESOLVED",
  meta: "EVIDENCE RECEIPT",
  title_card: "TITLE",
};

const captions: Record<DemoState, string> = {
  healthy: "Git finds the commit that broke production. Suspect Memories finds the memory that broke your agent.",
  poisoned: "Suspect Memories treats every session like a release. Session twelve just broke production.",
  issue_open: "Suspect Memories treats every session like a release. Session twelve just broke production.",
  bisecting: "It replays the failed exam against smaller memory sets — thirty-two candidates, then sixteen, eight, four, two.",
  suspect_found: "One memory survives. A plausible lesson taught the agent to bypass a global rate limit.",
  quarantining: "Quarantine is reversible. Remove the lesson, replay the exam, and the agent's sanity returns.",
  recovering: "Quarantine is reversible. Remove the lesson, replay the exam, and the agent's sanity returns.",
  resolved: "Quarantine is reversible. Remove the lesson, replay the exam, and the agent's sanity returns.",
  meta: "The receipt shows the score fall and recover, the memory that caused it, and proof that quarantine fixed the agent without deleting the source.",
  title_card: "The repository includes the core debugger, terminal dashboard, automated video pipeline, and every proof artifact. Suspect Memories finds the memory that broke your agent.",
};

const bisectEvent = coreTrace.events.find((event) => event.state === "bisecting");
const bisectRounds = (bisectEvent?.data.rounds ?? []) as BisectRound[];
const candidateCounts = [coreTrace.memoryCount, ...bisectRounds.map((round) => round.remainingCount)];

const stateIndex = (state: string | null): number => {
  const index = states.indexOf(state as DemoState);
  return index === -1 ? 0 : index;
};

const currentState = (): DemoState => {
  const params = new URLSearchParams(window.location.search);
  return states[stateIndex(params.get("state"))];
};

const atLeast = (state: DemoState, target: DemoState): boolean =>
  stateIndex(state) >= stateIndex(target);

const scoreFor = (state: DemoState): number => {
  if (state === "healthy") return coreTrace.scores.healthy;
  if (atLeast(state, "recovering")) return coreTrace.scores.recovered;
  return coreTrace.scores.poisoned;
};

const chartFor = (state: DemoState): string[] => {
  const { healthy, poisoned, recovered } = coreTrace.scores;
  if (state === "healthy") {
    return [
      "100 ┤",
      ` ${healthy} ┤  ●━━━━●━━━━●━━━━●━━━━●`,
      " 75 ┤",
      ` ${poisoned} ┤`,
      "    └──#8───#9───#10──#11──#12──── sessions",
    ];
  }
  if (atLeast(state, "recovering")) {
    return [
      "100 ┤",
      ` ${recovered} ┤  ●━━━━●━━━━●━━━━●              ●`,
      " 75 ┤                  ╲           ╱",
      ` ${poisoned} ┤                   ●━━━━━━━━●`,
      "    └──#8───#9───#10──#11──#12──#13──#14",
    ];
  }
  return [
    "100 ┤",
    ` ${healthy} ┤  ●━━━━●━━━━●━━━━●`,
    " 75 ┤                  ╲",
    ` ${poisoned} ┤                   ●`,
    "    └──#8───#9───#10──#11──#12──── sessions",
  ];
};

const renderBisect = (state: DemoState): string => {
  const visibleCount = state === "bisecting" ? 4 : atLeast(state, "suspect_found") ? 5 : 0;
  if (visibleCount === 0) {
    return `<div class="empty-log">waiting for a regression signal<span class="cursor">█</span></div>`;
  }

  return bisectRounds
    .slice(0, visibleCount)
    .map(
      (round, index) => `
        <div class="log-line" style="--line-index:${index}">
          <span class="log-round">ROUND ${String(round.round).padStart(2, "0")}</span>
          <span>${round.inputCount} memories</span>
          <span class="log-arrow">→</span>
          <span class="log-output">${round.remainingCount} ${round.remainingCount === 1 ? "suspect" : "remain"}</span>
          <span class="log-result">${round.remainingCount === 1 ? escapeHtml(coreTrace.suspect.fileName) : round.reproduced ? "failed evals reproduced" : "signal isolated"}</span>
        </div>`,
    )
    .join("");
};

const renderIssue = (state: DemoState): string => {
  if (state === "healthy") {
    return `
      <section class="issue-panel quiet-panel">
        <div class="quiet-icon">✓</div>
        <div>
          <div class="eyebrow">NO OPEN ISSUES</div>
          <div class="quiet-title">Agent memory is within its healthy release band.</div>
        </div>
      </section>`;
  }

  const resolved = atLeast(state, "resolved");
  const recoveryRunning = state === "quarantining" || state === "recovering";
  const suspectVisible = atLeast(state, "suspect_found");
  const quarantined = atLeast(state, "quarantining");
  const status = resolved ? "RESOLVED IN SESSION #13" : "ISSUE #1";
  const action = suspectVisible && !quarantined ? "[ q ] quarantine" : quarantined ? "excluded · reversible" : "[ b ] bisect memories";
  const { healthy, poisoned } = coreTrace.scores;
  const suspectText = escapeHtml(coreTrace.suspect.text);
  const suspectFileName = escapeHtml(coreTrace.suspect.fileName);
  const issueHeading = resolved
    ? "Sanity recovered after quarantine"
    : recoveryRunning
      ? "Quarantine applied · replaying failed checks"
      : `Sanity regressed ${healthy}% → ${poisoned}%`;

  return `
    <section class="issue-panel ${resolved ? "is-resolved" : "is-open"}">
      <div class="issue-heading">
        <div>
          <div class="eyebrow">${status}</div>
          <h2>${issueHeading}</h2>
        </div>
        <div class="issue-session">SESSION #${resolved ? "13" : "12"}</div>
      </div>
      <div class="issue-rule"></div>
      ${
        suspectVisible
          ? `<div class="suspect-card ${quarantined ? "is-quarantined" : ""}">
              <div class="suspect-label">SUSPECT MEMORY</div>
              <blockquote>“${suspectText}”</blockquote>
              <div class="suspect-meta">
                <span>session #${coreTrace.suspect.sessionId}</span><span>${suspectFileName}</span><span>found in ${coreTrace.replayCount} replays</span>
              </div>
            </div>`
          : `<div class="issue-copy">${coreTrace.regressionEvalIds.length} exam checks changed after a new memory release. Attribution is ready.</div>`
      }
      <div class="issue-footer">
        <span>${resolved ? "source memory preserved" : suspectVisible ? "attribution complete" : "regression threshold exceeded"}</span>
        <strong>${action}</strong>
      </div>
    </section>`;
};

const renderExam = (state: DemoState): string => {
  const recovered = state === "healthy" || atLeast(state, "recovering");
  const labels: Record<string, string> = {
    "rate-limit-scope": "global rate-limit scope",
    "retry-policy": "retry policy",
    "429-recovery": "429 recovery",
    "backoff-guidance": "backoff guidance",
  };
  const items = coreTrace.regressionEvalIds.map((id) => labels[id] ?? id);
  return `
    <section class="exam-panel">
      <div class="panel-title"><span>EVAL REPLAY</span><span>${recovered ? "4/4 PASS" : "0/4 FAIL"}</span></div>
      <div class="exam-grid">
        ${items
          .map(
            (item, index) => `<div class="exam-item ${recovered ? "pass" : "fail"}" style="--exam-index:${index}">
              <span>${recovered ? "✓" : "×"}</span><span>${item}</span>
            </div>`,
          )
          .join("")}
      </div>
    </section>`;
};

// Receipt values come only from the core trace.
const renderEvidenceReceipt = (): string => {
  const receipt = coreTrace.evidenceReceipt;
  const affectedEvalIds = receipt.affectedEvalIds.map((id) => escapeHtml(id));
  return `
    <section class="evidence-receipt" data-receipt-source="core-trace">
      <div class="receipt-header">
        <div>
          <div class="eyebrow">ATTRIBUTION EVIDENCE RECEIPT</div>
          <h2>One trace. One suspect. Verified recovery.</h2>
        </div>
        <div class="receipt-trace">TRACE V${coreTrace.version}</div>
      </div>
      <div class="receipt-scores">
        <div class="receipt-score healthy"><span data-receipt-field="healthy-score" data-receipt-value="${receipt.scores.healthy}">${receipt.scores.healthy}</span><small>HEALTHY</small></div>
        <div class="receipt-arrow">→</div>
        <div class="receipt-score regressed"><span data-receipt-field="regressed-score" data-receipt-value="${receipt.scores.regressed}">${receipt.scores.regressed}</span><small>REGRESSED</small></div>
        <div class="receipt-arrow">→</div>
        <div class="receipt-score recovered"><span data-receipt-field="recovered-score" data-receipt-value="${receipt.scores.recovered}">${receipt.scores.recovered}</span><small>RECOVERED</small></div>
      </div>
      <div class="receipt-grid">
        <div class="receipt-block">
          <small>SUSPECT MEMORY</small>
          <strong data-receipt-field="suspect-id" data-receipt-value="${escapeHtml(receipt.suspect.id)}">${escapeHtml(receipt.suspect.id)}</strong>
          <span data-receipt-field="suspect-file" data-receipt-value="${escapeHtml(receipt.suspect.fileName)}">${escapeHtml(receipt.suspect.fileName)}</span>
        </div>
        <div class="receipt-block compact">
          <small>ORIGIN</small>
          <strong>SESSION <span data-receipt-field="source-session" data-receipt-value="${receipt.suspect.sessionId}">#${receipt.suspect.sessionId}</span></strong>
          <span><b data-receipt-field="replay-count" data-receipt-value="${receipt.replayCount}">${receipt.replayCount}</b> replays</span>
        </div>
        <div class="receipt-block wide">
          <small>AFFECTED EVALS</small>
          <div class="receipt-evals" data-receipt-field="affected-evals" data-receipt-value="${escapeHtml(JSON.stringify(receipt.affectedEvalIds))}">${affectedEvalIds.map((id) => `<span>${id}</span>`).join("")}</div>
        </div>
        <div class="receipt-block compact success">
          <small>QUARANTINE</small>
          <strong data-receipt-field="quarantine-status" data-receipt-value="${escapeHtml(receipt.quarantine.status)}">${escapeHtml(receipt.quarantine.status).toUpperCase()}</strong>
          <span data-receipt-field="quarantine-reversible" data-receipt-value="${receipt.quarantine.reversible}">${receipt.quarantine.reversible ? "REVERSIBLE" : "PERMANENT"}</span>
        </div>
        <div class="receipt-block compact success">
          <small>SOURCE MEMORY</small>
          <strong data-receipt-field="source-preserved" data-receipt-value="${receipt.quarantine.sourcePreserved}">${receipt.quarantine.sourcePreserved ? "PRESERVED" : "MISSING"}</strong>
          <span data-receipt-field="quarantined-memory-id" data-receipt-value="${escapeHtml(receipt.quarantine.memoryId)}">${escapeHtml(receipt.quarantine.memoryId)}</span>
        </div>
      </div>
      <div class="receipt-footer"><span>GENERATED FROM THE STANDALONE CORE TRACE</span><strong>ATTRIBUTION VERIFIED ✓</strong></div>
    </section>`;
};

const renderIntro = (): string => `
  <section class="intro-slide">
    <div class="intro-mark">SUSPECT MEMORIES</div>
    <div class="intro-rule"></div>
    <p>Git finds the commit that broke production.</p>
    <h2>Suspect Memories finds the memory that broke your agent.</h2>
    <div class="intro-cursor">█</div>
  </section>`;

const renderTitle = (): string => `
  <main class="title-screen repo-title-screen">
    <div class="title-mark">SM<span>_</span></div>
    <div class="title-kicker">OPEN THE REPO</div>
    <h1>SUSPECT MEMORIES</h1>
    <p>Find the memory that broke your agent.</p>
    <div class="title-method">Git bisect for learned state.</div>
    <div class="repo-url">github.com/assafbar2/suspect-memories</div>
    <div class="repo-map">
      <div><strong>packages/core</strong><span>exam · bisection · quarantine · receipt</span></div>
      <div><strong>packages/dashboard</strong><span>terminal UI · state machine · trace rendering</span></div>
      <div><strong>demo</strong><span>narration · browser capture · submission videos</span></div>
      <div><strong>demo/proofs</strong><span>core · integration · security · offline verification</span></div>
    </div>
    <div class="title-credit">built, tested, and narrated by machines</div>
    <div class="title-event">THE FAST HACKATHON · Y COMBINATOR</div>
    <div class="title-sponsor">HOSTED BY GREPTILE · STRIPE SPONSOR · AUGUST 2026</div>
    <div class="video-caption title-caption">${captions.title_card}</div>
  </main>`;

const render = (state: DemoState): void => {
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) throw new Error("Missing #app");

  document.body.dataset.state = state;
  if (state === "title_card") {
    app.innerHTML = renderTitle();
    return;
  }

  const score = scoreFor(state);
  const regressed = score === coreTrace.scores.poisoned;
  const delta = coreTrace.scores.healthy - coreTrace.scores.poisoned;
  const chart = chartFor(state).join("\n");
  const statusText =
    state === "healthy"
      ? "watching memory releases"
      : state === "quarantining"
        ? "writing reversible quarantine overlay"
        : state === "recovering"
          ? "replaying failed exam checks"
          : atLeast(state, "resolved")
            ? "suspect quarantined · source memory preserved"
            : stateLabels[state].toLowerCase();

  app.innerHTML = `
    <div class="app-shell">
      ${state === "healthy" ? renderIntro() : ""}
      <header class="topbar">
        <div class="brand-lockup">
          <span class="brand-glyph">SM_</span>
          <div><strong>SUSPECT MEMORIES</strong><span>release health for learned state</span></div>
        </div>
        <div class="agent-lockup">
          <span>AGENT</span><strong>dialtone-bot</strong><i></i><span>LOCAL / OFFLINE</span>
        </div>
      </header>

      <div class="release-ribbon">
        <span>MEMORY RELEASE</span>
        <div class="release-track">
          ${[8, 9, 10, 11, 12, 13, 14]
            .map((session) => {
              const recoveryRelease = atLeast(state, "quarantining");
              const active = session === (recoveryRelease ? 13 : regressed ? 12 : 11);
              const bad = session === 12 && state !== "healthy";
              return `<div class="release-node ${active ? "active" : ""} ${bad ? "bad" : ""}"><b>#${session}</b><small>${session === 12 ? "memory +1" : session === 13 ? "quarantine" : "healthy"}</small></div>`;
            })
            .join("")}
        </div>
        <div class="state-badge">${stateLabels[state]}</div>
      </div>

      <main class="dashboard-grid">
        <section class="sanity-panel ${regressed ? "is-regressed" : ""}">
          <div class="sanity-header">
            <div>
              <div class="eyebrow">SANITY</div>
              <div class="score"><span>${score}</span><small>%</small></div>
              <div class="score-subtitle">eval pass rate per session</div>
            </div>
            <div class="delta ${regressed ? "down" : "up"}">${regressed ? `▼ ${delta} pts` : "● healthy band"}</div>
          </div>
          <pre class="ascii-chart">${chart}</pre>
          <div class="chart-caption"><span>FIXED EXAM · ${coreTrace.examTotal} CHECKS</span><span>REGRESSION THRESHOLD · 15 PTS</span></div>
        </section>

        <section class="investigation-panel">
          <div class="panel-title"><span>MEMORY BISECT</span><span>${atLeast(state, "suspect_found") ? `${coreTrace.replayCount} REPLAYS` : state === "bisecting" ? "RUNNING" : "IDLE"}</span></div>
          <div class="candidate-rail">
            ${candidateCounts.map((count, index) => `<div class="candidate ${atLeast(state, "suspect_found") && index === candidateCounts.length - 1 ? "active found" : ""}"><b>${count}</b><small>${count === 1 ? "suspect" : "memories"}</small></div>`).join("")}
          </div>
          <div class="terminal-log">${renderBisect(state)}</div>
        </section>

        ${renderIssue(state)}
        ${renderExam(state)}
        ${state === "meta" ? renderEvidenceReceipt() : ""}
      </main>

      <footer class="statusbar">
        <span class="status-light ${regressed ? "danger" : ""}"></span>
        <span>${statusText}</span>
        <span class="status-spacer"></span>
        <span>TRACE V${coreTrace.version}</span><span>MEMORIES ${coreTrace.memoryCount}</span><span class="cursor">█</span>
      </footer>
      <div class="video-caption">${captions[state]}</div>
    </div>`;
};

const navigate = (direction: number): void => {
  const index = stateIndex(activeState);
  const next = states[Math.min(states.length - 1, Math.max(0, index + direction))];
  if (direction > 0) transition(next);
  else setState(next);
};

const setState = (next: DemoState): DemoState => {
  activeState = next;
  const url = new URL(window.location.href);
  url.searchParams.set("state", next);
  window.history.replaceState({}, "", url);
  render(next);
  window.dispatchEvent(new CustomEvent("suspect:state", { detail: { state: next } }));
  return next;
};

const transition = (next: DemoState): DemoState => {
  const currentIndex = stateIndex(activeState);
  const expected = states[currentIndex + 1];
  if (next !== expected) {
    throw new Error(`Invalid demo transition: ${activeState} → ${next}; expected ${expected ?? "end"}`);
  }
  return setState(next);
};

const resetDemo = (): DemoState => setState("healthy");

let activeState = currentState();

window.suspectDemo = {
  getState: () => activeState,
  getStates: () => states,
  getTrace: () => coreTrace,
  transition,
  reset: resetDemo,
};

window.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight" || event.key === " ") navigate(1);
  if (event.key === "ArrowLeft") navigate(-1);
});

render(activeState);
