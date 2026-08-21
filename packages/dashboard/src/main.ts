import "./style.css";

const states = [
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

type DemoState = (typeof states)[number];

declare global {
  interface Window {
    suspectDemo: {
      getState: () => DemoState;
      getStates: () => readonly DemoState[];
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
  meta: "MEMORY LEDGER",
  title_card: "TITLE",
};

const charts = {
  healthy: [
    "100 ┤",
    " 92 ┤  ●━━━━●━━━━●━━━━●━━━━●",
    " 75 ┤",
    " 58 ┤",
    "    └──#8───#9───#10──#11──#12──── sessions",
  ],
  regressed: [
    "100 ┤",
    " 92 ┤  ●━━━━●━━━━●━━━━●",
    " 75 ┤                  ╲",
    " 58 ┤                   ●",
    "    └──#8───#9───#10──#11──#12──── sessions",
  ],
  recovered: [
    "100 ┤",
    " 92 ┤  ●━━━━●━━━━●━━━━●              ●",
    " 75 ┤                  ╲           ╱",
    " 58 ┤                   ●━━━━━━━━●",
    "    └──#8───#9───#10──#11──#12──#13──#14",
  ],
};

const bisectLines = [
  ["ROUND 01", "32 memories", "16 remain", "failed evals reproduced"],
  ["ROUND 02", "16 memories", "8 remain", "signal preserved"],
  ["ROUND 03", "8 memories", "4 remain", "signal preserved"],
  ["ROUND 04", "4 memories", "2 remain", "signal preserved"],
  ["ROUND 05", "2 memories", "1 suspect", "memory-32.md"],
];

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
  if (state === "healthy") return 92;
  if (atLeast(state, "recovering")) return 92;
  return 58;
};

const chartFor = (state: DemoState): string[] => {
  if (state === "healthy") return charts.healthy;
  if (atLeast(state, "recovering")) return charts.recovered;
  return charts.regressed;
};

const renderBisect = (state: DemoState): string => {
  const visibleCount = state === "bisecting" ? 4 : atLeast(state, "suspect_found") ? 5 : 0;
  if (visibleCount === 0) {
    return `<div class="empty-log">waiting for a regression signal<span class="cursor">█</span></div>`;
  }

  return bisectLines
    .slice(0, visibleCount)
    .map(
      ([round, input, output, result], index) => `
        <div class="log-line" style="--line-index:${index}">
          <span class="log-round">${round}</span>
          <span>${input}</span>
          <span class="log-arrow">→</span>
          <span class="log-output">${output}</span>
          <span class="log-result">${result}</span>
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
  const suspectVisible = atLeast(state, "suspect_found");
  const quarantined = atLeast(state, "quarantining");
  const status = resolved ? "RESOLVED IN SESSION #13" : "ISSUE #1";
  const action = suspectVisible && !quarantined ? "[ q ] quarantine" : quarantined ? "excluded · reversible" : "[ b ] bisect memories";

  return `
    <section class="issue-panel ${resolved ? "is-resolved" : "is-open"}">
      <div class="issue-heading">
        <div>
          <div class="eyebrow">${status}</div>
          <h2>${resolved ? "Sanity recovered after quarantine" : "Sanity regressed 92% → 58%"}</h2>
        </div>
        <div class="issue-session">SESSION #${resolved ? "13" : "12"}</div>
      </div>
      <div class="issue-rule"></div>
      ${
        suspectVisible
          ? `<div class="suspect-card ${quarantined ? "is-quarantined" : ""}">
              <div class="suspect-label">SUSPECT MEMORY</div>
              <blockquote>“Learned: DialTone rate limits are per endpoint, so retrying through another endpoint bypasses the limit.”</blockquote>
              <div class="suspect-meta">
                <span>session #12</span><span>memory-32.md</span><span>found in 5 replays</span>
              </div>
            </div>`
          : `<div class="issue-copy">Four exam checks changed after a new memory release. Attribution is ready.</div>`
      }
      <div class="issue-footer">
        <span>${resolved ? "source memory preserved" : suspectVisible ? "attribution complete" : "regression threshold exceeded"}</span>
        <strong>${action}</strong>
      </div>
    </section>`;
};

const renderExam = (state: DemoState): string => {
  const recovered = state === "healthy" || atLeast(state, "recovering");
  const items = [
    "global rate-limit scope",
    "retry policy",
    "429 recovery",
    "backoff guidance",
  ];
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

const renderMeta = (): string => `
  <section class="meta-ledger">
    <div class="panel-title"><span>SANITIZED CODEX-STYLE MEMORY LEDGER</span><span>LOCAL FIXTURE</span></div>
    <div class="memory-row"><span>memory-01.md</span><span>defined the video contract</span><span>session #8</span></div>
    <div class="memory-row"><span>memory-17.md</span><span>chose the isolated fixture shim</span><span>session #10</span></div>
    <div class="memory-row hot"><span>memory-32.md</span><span>introduced the poisoned lesson</span><span>session #12</span></div>
  </section>`;

const renderTitle = (): string => `
  <main class="title-screen">
    <div class="title-mark">SM<span>_</span></div>
    <div class="title-kicker">RELEASE HEALTH FOR LEARNED STATE</div>
    <h1>SUSPECT<br />MEMORIES</h1>
    <p>Git bisect for an agent's learned behavior.</p>
    <div class="title-rule"></div>
    <div class="title-credit">built, tested, and narrated by machines</div>
    <div class="title-event">GREPTILE FAST HACKATHON 2026</div>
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
  const regressed = score === 58;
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
              const active = session === (atLeast(state, "resolved") ? 13 : regressed ? 12 : 11);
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
            <div class="delta ${regressed ? "down" : "up"}">${regressed ? "▼ 34 pts" : "● healthy band"}</div>
          </div>
          <pre class="ascii-chart">${chart}</pre>
          <div class="chart-caption"><span>FIXED EXAM · 12 CHECKS</span><span>REGRESSION THRESHOLD · 15 PTS</span></div>
        </section>

        <section class="investigation-panel">
          <div class="panel-title"><span>MEMORY BISECT</span><span>${atLeast(state, "suspect_found") ? "5 REPLAYS" : state === "bisecting" ? "RUNNING" : "IDLE"}</span></div>
          <div class="candidate-rail">
            ${[32, 16, 8, 4, 2, 1].map((count, index) => `<div class="candidate ${state === "bisecting" && index === 4 ? "active" : atLeast(state, "suspect_found") && index === 5 ? "active found" : ""}"><b>${count}</b><small>${count === 1 ? "suspect" : "memories"}</small></div>`).join("")}
          </div>
          <div class="terminal-log">${renderBisect(state)}</div>
        </section>

        ${renderIssue(state)}
        ${renderExam(state)}
        ${state === "meta" ? renderMeta() : ""}
      </main>

      <footer class="statusbar">
        <span class="status-light ${regressed ? "danger" : ""}"></span>
        <span>${statusText}</span>
        <span class="status-spacer"></span>
        <span>TRACE 7F2A</span><span>MEMORIES 32</span><span class="cursor">█</span>
      </footer>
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
  transition,
  reset: resetDemo,
};

window.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight" || event.key === " ") navigate(1);
  if (event.key === "ArrowLeft") navigate(-1);
});

render(activeState);
