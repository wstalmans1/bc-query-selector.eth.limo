import { useState, useEffect, useRef } from "react";

const SOLUTIONS = [
  {
    id: "direct-state", name: "Direct State Reads", short: "Direct State",
    layer: 1, tag: "Client-only", sovereignty: 5, complexity: 1, effort: 2, scalability: 2,
    description: "Design contracts with rich view functions and mappings. Query state directly via Viem readContract. Zero infrastructure.",
    fits: "Single-contract DApps, focused scope, low query variety.",
    tools: ["Viem readContract", "Wagmi useReadContract"],
    tradeoffs: ["Gas cost for on-chain arrays/mappings", "Limited to what contract exposes", "No historical queries"],
    color: "#16a34a",
  },
  {
    id: "client-events", name: "Client-side Event Scanning", short: "Client Events",
    layer: 2, tag: "Client-only", sovereignty: 5, complexity: 2, effort: 3, scalability: 2,
    description: "Pull events via eth_getLogs, build a local index in memory or IndexedDB. Cache and scan incrementally.",
    fits: "Moderate event volume (< ~50k events), single-contract history.",
    tools: ["Viem getLogs", "IndexedDB", "Wagmi useWatchContractEvent"],
    tradeoffs: ["Slow first load", "Rate-limited by RPC", "Client does heavy lifting", "Not viable for high-volume contracts"],
    color: "#0d9488",
  },
  {
    id: "self-indexer", name: "Self-hosted Indexer", short: "Self-hosted",
    layer: 3, tag: "Self-hosted", sovereignty: 4, complexity: 3, effort: 4, scalability: 4,
    description: "Run your own indexing backend. Listen to events, write to PostgreSQL. Full control, operational burden.",
    fits: "Production DApps needing complex queries with sovereignty requirements.",
    tools: ["Ponder", "Envio HyperIndex", "Custom Node.js + PostgreSQL"],
    tradeoffs: ["VPS cost & ops", "Reorg handling", "Single point of failure unless replicated"],
    color: "#2563eb",
  },
  {
    id: "decentralized-index", name: "Decentralized Indexing", short: "Decentr. Index",
    layer: 4, tag: "Protocol", sovereignty: 3, complexity: 3, effort: 3, scalability: 5,
    description: "Subgraphs on The Graph network. Decentralized at protocol level, some centralization in gateways.",
    fits: "Public-good DApps, multi-contract ecosystems, high query volume.",
    tools: ["The Graph", "Subgraph Studio", "GraphQL"],
    tradeoffs: ["GRT query costs", "Gateway centralization", "AssemblyScript learning curve", "Subgraph deployment lag"],
    color: "#7c3aed",
  },
  {
    id: "enhanced-rpc", name: "Enhanced RPC Providers", short: "Enh. RPC",
    layer: 5, tag: "Third-party", sovereignty: 2, complexity: 4, effort: 1, scalability: 4,
    description: "Proprietary endpoints from Alchemy, QuickNode etc. Drop-in convenience via extended JSON-RPC.",
    fits: "Rapid prototyping, portfolio views, token discovery.",
    tools: ["Alchemy SDK", "QuickNode Add-ons", "Infura"],
    tradeoffs: ["Vendor lock-in", "Centralized dependency", "Terms can change", "Rate limits on free tiers"],
    color: "#db2777",
  },
  {
    id: "managed-api", name: "Managed Indexing APIs", short: "Managed",
    layer: 6, tag: "Third-party", sovereignty: 1, complexity: 5, effort: 1, scalability: 5,
    description: "Fully managed REST/GraphQL APIs. Maximum convenience, full external dependency.",
    fits: "Analytics dashboards, read-heavy apps where sovereignty is not a concern.",
    tools: ["Moralis", "Covalent", "Dune Analytics"],
    tradeoffs: ["Complete vendor dependency", "Data accuracy trust", "Pricing risk", "Web2 trust model"],
    color: "#dc2626",
  },
];

const QUESTIONS = [
  {
    id: "query-type", short: "Query type",
    question: "What type of queries does your DApp need?",
    options: [
      { label: "Single-contract state (balances, ownership, config)", value: "simple", icon: "◈", short: "Simple state" },
      { label: "Historical events from my contract(s)", value: "events", icon: "◷", short: "Event history" },
      { label: "Cross-contract aggregations (all tokens held, leaderboards)", value: "aggregate", icon: "⬡", short: "Aggregations" },
    ],
  },
  {
    id: "event-volume", short: "Event volume",
    question: "Expected event volume over the contract's lifetime?",
    options: [
      { label: "Low — hundreds to a few thousand", value: "low", icon: "·", short: "Low" },
      { label: "Medium — tens of thousands", value: "medium", icon: ":", short: "Medium" },
      { label: "High — hundreds of thousands+", value: "high", icon: "⁞", short: "High" },
    ],
  },
  {
    id: "sovereignty", short: "Sovereignty",
    question: "How important is eliminating third-party dependencies?",
    options: [
      { label: "Critical — client-only or self-hosted only", value: "critical", icon: "🔒", short: "Critical" },
      { label: "Important — prefer sovereignty, accept light infra", value: "important", icon: "⚖", short: "Important" },
      { label: "Flexible — convenience matters more", value: "flexible", icon: "⚡", short: "Flexible" },
    ],
  },
  {
    id: "ops-budget", short: "Ops budget",
    question: "Can you run and maintain backend infrastructure?",
    options: [
      { label: "No — frontend only, no servers", value: "none", icon: "✗", short: "None" },
      { label: "Light — a small VPS is fine", value: "light", icon: "~", short: "Light VPS" },
      { label: "Yes — comfortable with devops", value: "full", icon: "✓", short: "Full devops" },
    ],
  },
  {
    id: "stage", short: "Stage",
    question: "What stage is the project in?",
    options: [
      { label: "Prototype / MVP — speed matters", value: "proto", icon: "△", short: "Prototype" },
      { label: "Production — reliability and control matter", value: "prod", icon: "■", short: "Production" },
    ],
  },
];

// ─── Impact data: for each (answer, solution), a score ratio and reason ───
function getImpact(qId, ansValue, solId) {
  const sol = SOLUTIONS.find(s => s.id === solId);
  const si = SOLUTIONS.findIndex(s => s.id === solId);
  const map = {
    "query-type": {
      simple: [
        [100,"Perfect fit"],[67,"More than needed"],[33,"Overkill"],[33,"Overkill"],[33,"Overkill"],[33,"Overkill"]
      ],
      events: [
        [17,"Can't do events"],[100,"Built for this"],[83,"Strong fit"],[60,"Capable"],[60,"Capable"],[60,"Capable"]
      ],
      aggregate: [
        [17,"Can't aggregate"],[17,"Can't aggregate"],[93,"Designed for this"],[93,"Designed for this"],[83,"Built-in"],[83,"Built-in"]
      ],
    },
    "event-volume": {
      low: [[100,"Manageable"],[100,"Manageable"],[60,"Fine"],[60,"Fine"],[60,"Fine"],[60,"Fine"]],
      medium: [[25,"Struggles"],[70,"Borderline"],[100,"Handles well"],[100,"Handles well"],[80,"Fine"],[80,"Fine"]],
      high: [[15,"Impractical"],[15,"Impractical"],[100,"Built for scale"],[100,"Built for scale"],[100,"Built for scale"],[100,"Built for scale"]],
    },
    sovereignty: {
      critical: [[100,"Full"],[100,"Full"],[80,"High"],[60,"Partial"],[40,"Low"],[20,"Dependencies"]],
      important: [[100,"Full"],[100,"Full"],[87,"Acceptable"],[77,"Acceptable"],[60,"Compromised"],[47,"Compromised"]],
      flexible: [[67,"N/A"],[67,"N/A"],[67,"N/A"],[67,"N/A"],[67,"N/A"],[67,"N/A"]],
    },
    "ops-budget": {
      none: [[100,"No backend"],[100,"No backend"],[20,"Needs server"],[20,"Needs server"],[80,"Hosted"],[80,"Hosted"]],
      light: [[67,"Fine"],[67,"Fine"],[100,"Light VPS ok"],[67,"Fine"],[67,"Fine"],[67,"Fine"]],
      full: [[80,"No constraint"],[80,"No constraint"],[80,"No constraint"],[80,"No constraint"],[80,"No constraint"],[80,"No constraint"]],
    },
    stage: {
      proto: [[80,"Fast setup"],[60,"Medium"],[40,"Slow setup"],[60,"Medium"],[100,"Fast setup"],[100,"Fast setup"]],
      prod: [[100,"Prod-ready"],[50,"Less reliable"],[100,"Prod-ready"],[80,"Mostly ready"],[50,"Less reliable"],[50,"Less reliable"]],
    },
  };
  const entry = map[qId]?.[ansValue]?.[si];
  return entry ? { pct: entry[0], reason: entry[1] } : { pct: 50, reason: "—" };
}

function computeImpactMatrix(answers) {
  const matrix = {};
  const qIds = ["query-type","event-volume","sovereignty","ops-budget","stage"];
  SOLUTIONS.forEach((sol, si) => {
    matrix[sol.id] = {};
    qIds.forEach(qId => {
      if (!answers[qId]) return;
      const imp = getImpact(qId, answers[qId], sol.id);
      matrix[sol.id][qId] = { score: imp.pct, max: 100, reason: imp.reason };
    });
  });
  return matrix;
}

function scoreSolutions(answers) {
  return SOLUTIONS.map((sol, si) => {
    let total = 0, count = 0;
    const reasons = [];
    ["query-type","event-volume","sovereignty","ops-budget","stage"].forEach(qId => {
      if (!answers[qId]) return;
      const imp = getImpact(qId, answers[qId], sol.id);
      total += imp.pct;
      count++;
      if (imp.pct >= 80) reasons.push(imp.reason);
      else if (imp.pct <= 25) reasons.push(imp.reason);
    });
    return { ...sol, score: count > 0 ? Math.round(total / count) : 0, reasons };
  }).sort((a, b) => b.score - a.score);
}

// ─── Decision Map (impact matrix) ───────────────────────────────────────
function DecisionMap({ lockedAnswers, onSelectAnswer }) {
  const [mapAnswers, setMapAnswers] = useState({});

  // If lockedAnswers provided, use those; otherwise use internal state
  const activeAnswers = lockedAnswers || mapAnswers;
  const toggleAnswer = (qId, val) => {
    if (lockedAnswers) return; // read-only when locked
    setMapAnswers(prev => ({ ...prev, [qId]: prev[qId] === val ? undefined : val }));
  };

  const activeCount = Object.values(activeAnswers).filter(Boolean).length;

  const cellBg = (pct) => {
    if (pct >= 70) return `rgba(22,163,106,${0.12 + pct * 0.005})`;
    if (pct >= 40) return `rgba(245,158,11,${0.08 + pct * 0.004})`;
    return `rgba(239,68,68,${0.06 + pct * 0.003})`;
  };

  // Compute aggregate scores
  const aggregateScores = activeCount > 0 ? SOLUTIONS.map((sol, si) => {
    let total = 0, count = 0;
    QUESTIONS.forEach(q => {
      const av = activeAnswers[q.id];
      if (!av) return;
      total += getImpact(q.id, av, sol.id).pct;
      count++;
    });
    return { ...sol, score: count > 0 ? Math.round(total / count) : 0 };
  }).sort((a, b) => b.score - a.score) : null;

  const isLocked = !!lockedAnswers;

  const [guideOpen, setGuideOpen] = useState(!isLocked);

  return (
    <div>
      {/* ─── Guide: purpose, how to read, examples ─── */}
      <div style={{
        marginBottom: 20, padding: "16px 18px", borderRadius: 10,
        border: "1.5px solid var(--border)", background: "rgba(0,0,0,0.015)",
      }}>
        <button onClick={() => setGuideOpen(g => !g)} style={{
          width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center",
          background: "none", border: "none", cursor: "pointer", padding: 0,
          fontFamily: "inherit", color: "var(--text-color)",
        }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>How to read this map</div>
          <span style={{ fontSize: 14, color: "var(--text-muted)", transform: guideOpen ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>▾</span>
        </button>

        {guideOpen && (
          <div style={{ marginTop: 14, fontSize: 13, lineHeight: 1.7, color: "var(--text-color)" }}>
            {/* Purpose */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "#2563eb", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, fontWeight: 600 }}>Purpose</div>
              <p style={{ margin: 0 }}>
                The decision map is a complete reference of the scoring logic behind the solution selector.
                Where the questionnaire guides you through one path at a time, this map shows <em>all</em> paths
                simultaneously — every possible answer to every question, and the exact impact each one has on
                each of the six solutions. It lets you understand <em>why</em> a solution is recommended, explore
                alternative scenarios without resetting the questionnaire, and identify the specific decisions that
                most strongly push toward or against a given architecture.
              </p>
            </div>

            {/* Structure */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "#2563eb", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, fontWeight: 600 }}>Structure</div>
              <p style={{ margin: "0 0 8px" }}>
                The matrix is a grid of <strong>14 answer rows</strong> (from 5 questions) × <strong>6 solution columns</strong>.
                Each cell contains two values:
              </p>
              <div style={{ padding: "8px 12px", background: "rgba(0,0,0,0.025)", borderRadius: 6, marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, fontFamily: "var(--font-mono)", fontSize: 12 }}>83%</span>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>— the fit score: how well this answer aligns with this solution (0–100%)</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>Strong fit</span>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>— a short reason explaining why</span>
                </div>
              </div>
              <p style={{ margin: 0 }}>
                Cells are colour-coded: <span style={{ color: "#16a34a", fontWeight: 600 }}>green</span> (≥70%) means
                this answer strongly favours this solution, <span style={{ color: "#b45309", fontWeight: 600 }}>amber</span> (40–69%)
                is a partial fit, and <span style={{ color: "#dc2626", fontWeight: 600 }}>red</span> (&lt;40%) means this
                answer actively works against this solution.
              </p>
            </div>

            {/* How to use */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "#2563eb", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, fontWeight: 600 }}>
                {isLocked ? "Reading your results" : "Interactive exploration"}
              </div>
              {isLocked ? (
                <p style={{ margin: 0 }}>
                  The map is currently showing your questionnaire answers: active rows are at full opacity, alternatives
                  are dimmed. The aggregate score bar below the matrix shows the weighted result. You can switch to the
                  standalone map (via "View full decision map" before the questionnaire) to freely toggle answers.
                </p>
              ) : (
                <p style={{ margin: 0 }}>
                  Click any answer label on the left to activate it. Inactive rows dim so you can focus on the active path.
                  An aggregate score bar appears below, averaging each solution's scores across your selected answers.
                  You can select one answer per question, click again to deselect, and build up partial or full combinations
                  to explore "what if" scenarios without committing to the questionnaire.
                </p>
              )}
            </div>

            {/* Examples */}
            <div>
              <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "#2563eb", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8, fontWeight: 600 }}>Reading examples</div>

              <div style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border)", marginBottom: 8, background: "rgba(22,163,106,0.04)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Example 1 — A green cell</div>
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6 }}>
                  Row <em>"Query type → Simple state"</em>, column <em>"Direct State"</em> shows <strong style={{ color: "#16a34a" }}>100% — Perfect fit</strong>.
                  This means: if your DApp only needs to read current contract state (balances, ownership), then
                  Direct State Reads is the architecturally ideal solution. The contract's own view functions answer
                  the query directly — no indexing infrastructure is needed at all.
                </p>
              </div>

              <div style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border)", marginBottom: 8, background: "rgba(239,68,68,0.04)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Example 2 — A red cell</div>
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6 }}>
                  Row <em>"Event volume → High"</em>, column <em>"Client Events"</em> shows <strong style={{ color: "#dc2626" }}>15% — Impractical</strong>.
                  This means: if your contract will emit hundreds of thousands of events, client-side scanning
                  is not viable. The browser would need to scan millions of blocks, consuming minutes of load time
                  and hitting RPC rate limits. This answer effectively eliminates Client Events from contention.
                </p>
              </div>

              <div style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border)", marginBottom: 8, background: "rgba(245,158,11,0.04)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Example 3 — An amber column pattern</div>
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6 }}>
                  Look at the <em>"Sovereignty → Flexible"</em> row: every column shows <strong style={{ color: "#b45309" }}>67% — N/A</strong>.
                  This is a flat row — when sovereignty doesn't matter, it stops being a differentiator. No solution
                  gains or loses ground. Compare this to <em>"Sovereignty → Critical"</em>, where the column goes from
                  100% (Direct State) down to 20% (Managed APIs) — a steep gradient that strongly separates the options.
                  The steeper the gradient across a row, the more discriminating that answer is.
                </p>
              </div>

              <div style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "rgba(37,99,235,0.04)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Example 4 — Reading a column</div>
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6 }}>
                  Reading <em>down</em> a column reveals a solution's profile. The <em>"Self-hosted"</em> column
                  shows 33% for simple queries (overkill), 93% for aggregations (designed for it), 100% for medium/high
                  volume (handles well), 80–100% for critical/important sovereignty (high control), but only 20% for
                  no-backend ops (needs a server) and 40% for prototyping (slow setup). This tells you the Self-hosted
                  Indexer is a powerful production solution that demands infrastructure commitment — its weakness is
                  exactly where the client-only solutions shine.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Matrix table */}
      <div style={{ overflowX: "auto", marginBottom: 12 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, fontFamily: "var(--font-mono)", tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: 62 }} />
            <col style={{ width: 68 }} />
            {SOLUTIONS.map(s => <col key={s.id} />)}
          </colgroup>
          <thead>
            <tr>
              <th style={thStyle}>Question</th>
              <th style={thStyle}>Answer</th>
              {SOLUTIONS.map(s => (
                <th key={s.id} style={{ ...thStyle, color: s.color }}>{s.short}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {QUESTIONS.map(q => (
              q.options.map((opt, oi) => {
                const isActive = activeAnswers[q.id] === opt.value;
                const anyActive = activeCount > 0;
                const rowDim = anyActive && !isActive;
                return (
                  <tr key={`${q.id}-${opt.value}`} style={{ opacity: rowDim ? 0.35 : 1, transition: "opacity 0.2s" }}>
                    {oi === 0 && (
                      <td rowSpan={q.options.length} style={{
                        ...tdStyle, fontWeight: 600, fontSize: 10,
                        verticalAlign: "middle", background: "rgba(0,0,0,0.02)",
                      }}>
                        {q.short}
                      </td>
                    )}
                    <td
                      onClick={() => toggleAnswer(q.id, opt.value)}
                      style={{
                        ...tdStyle, cursor: isLocked ? "default" : "pointer",
                        fontWeight: isActive ? 600 : 400,
                        background: isActive ? "rgba(37,99,235,0.1)" : "transparent",
                        userSelect: "none",
                      }}
                    >
                      {opt.short}
                    </td>
                    {SOLUTIONS.map(sol => {
                      const imp = getImpact(q.id, opt.value, sol.id);
                      return (
                        <td key={sol.id} style={{
                          ...tdStyle, textAlign: "center",
                          background: cellBg(imp.pct),
                        }}>
                          <div style={{ fontWeight: 600, fontSize: 11 }}>{imp.pct}%</div>
                          <div style={{ fontSize: 9, color: "var(--text-muted)", marginTop: 1 }}>{imp.reason}</div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div style={{ display: "flex", gap: 14, fontSize: 10, color: "var(--text-muted)", marginBottom: 16, flexWrap: "wrap" }}>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "rgba(22,163,106,0.5)", marginRight: 4, verticalAlign: "middle" }} />Strong (≥70%)</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "rgba(245,158,11,0.4)", marginRight: 4, verticalAlign: "middle" }} />Partial (40–69%)</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "rgba(239,68,68,0.3)", marginRight: 4, verticalAlign: "middle" }} />Weak (&lt;40%)</span>
      </div>

      {/* Aggregate bar */}
      {aggregateScores && (
        <div>
          <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Aggregate score {activeCount < 5 && `(${activeCount}/5 answers)`}
          </div>
          {aggregateScores.map((s, i) => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <div style={{ width: 90, fontSize: 11, textAlign: "right", color: s.color, fontWeight: i === 0 ? 600 : 400, flexShrink: 0 }}>
                {i === 0 ? "★ " : ""}{s.short}
              </div>
              <div style={{ flex: 1, height: 7, background: "rgba(128,128,128,0.1)", borderRadius: 4, overflow: "hidden" }}>
                <div style={{ width: `${s.score}%`, height: "100%", background: s.color, opacity: i === 0 ? 0.75 : 0.4, borderRadius: 4, transition: "width 0.4s ease" }} />
              </div>
              <div style={{ width: 32, fontSize: 11, fontWeight: 600, color: s.color, fontFamily: "var(--font-mono)" }}>{s.score}%</div>
            </div>
          ))}
        </div>
      )}

      {/* ─── Index: explanations for all matrix entries ─── */}
      <MatrixIndex />
    </div>
  );
}

// ─── Explanation data for every cell in the matrix ──────────────────────
const INDEX_DATA = [
  {
    qId: "query-type",
    title: "Query type",
    weight: "30%",
    description: "The single most discriminating factor. It determines which solutions are structurally capable of answering your queries and which are architecturally excluded.",
    answers: [
      {
        value: "Simple state",
        meaning: "Your DApp only needs to read current contract state: balances, ownership, configuration values. These are direct calls to view/pure functions via JSON-RPC (eth_call).",
        impacts: [
          { sol: "Direct State", pct: 100, text: "This is exactly what readContract does. The contract's own mappings and view functions answer the query directly — no indexing layer needed." },
          { sol: "Client Events", pct: 67, text: "Event scanning works but is unnecessary overhead. You'd be pulling historical logs when you only need the current state." },
          { sol: "Self-hosted", pct: 33, text: "Running a PostgreSQL indexer for simple state reads is heavy engineering for a problem that doesn't exist." },
          { sol: "Decentr. Index", pct: 33, text: "Deploying a subgraph to The Graph for balance checks is architectural overkill." },
          { sol: "Enh. RPC", pct: 33, text: "Enhanced endpoints add value for cross-contract queries, not for single-contract state reads you can already do natively." },
          { sol: "Managed", pct: 33, text: "Full API dependency for something eth_call handles. Adds cost and a failure point for no benefit." },
        ],
      },
      {
        value: "Event history",
        meaning: "Your DApp needs to reconstruct historical activity from contract events (Transfer logs, state change history, audit trails). This requires scanning past blocks for specific log topics.",
        impacts: [
          { sol: "Direct State", pct: 17, text: "View functions only return current state. There is no way to query past events through readContract — the data simply isn't exposed." },
          { sol: "Client Events", pct: 100, text: "eth_getLogs with topic filters is the native mechanism for this. Viem's getLogs pulls events directly from the RPC node, and you can cache results locally for incremental updates." },
          { sol: "Self-hosted", pct: 83, text: "A self-hosted indexer excels here: it listens to events in real-time, stores them in PostgreSQL, and serves them via fast SQL queries. Stronger than client-side for large histories." },
          { sol: "Decentr. Index", pct: 60, text: "The Graph indexes events into a GraphQL schema. Capable but introduces protocol-level dependencies (GRT payments, subgraph deployment) that may be unnecessary for single-contract event scanning." },
          { sol: "Enh. RPC", pct: 60, text: "Alchemy's alchemy_getAssetTransfers and similar endpoints can return filtered event history. Convenient but proprietary — you're calling a centralized API for data you could scan yourself." },
          { sol: "Managed", pct: 60, text: "Moralis/Covalent pre-index all events and serve them via REST. Works well but you're fully dependent on their indexing accuracy and uptime." },
        ],
      },
      {
        value: "Aggregations",
        meaning: "Your DApp needs to combine data across multiple contracts or compute derived metrics: all tokens held by a wallet, top holders of a token, total trading volume, portfolio views.",
        impacts: [
          { sol: "Direct State", pct: 17, text: "A single contract's view functions can't answer questions about other contracts. There's no RPC call that aggregates state across the chain." },
          { sol: "Client Events", pct: 17, text: "Client-side scanning is limited to events from contracts you specify. You can't discover unknown token contracts or aggregate across the chain from the browser." },
          { sol: "Self-hosted", pct: 93, text: "A self-hosted indexer can listen to multiple contracts, join data in SQL, and compute arbitrary aggregations. This is what indexers are designed for." },
          { sol: "Decentr. Index", pct: 93, text: "The Graph's subgraphs can index multiple contracts and expose cross-entity queries via GraphQL. Multi-contract aggregation is a core use case." },
          { sol: "Enh. RPC", pct: 83, text: "Alchemy's getTokenBalances, getNFTs etc. are purpose-built for portfolio-style aggregation queries. High convenience, but you're locked into their API surface." },
          { sol: "Managed", pct: 83, text: "Moralis/Covalent pre-compute cross-chain aggregations. The richest query surface, but the deepest dependency." },
        ],
      },
    ],
  },
  {
    qId: "event-volume",
    title: "Event volume",
    weight: "20%",
    description: "Determines whether client-side scanning remains practical. Low-volume contracts can be fully indexed in the browser; high-volume contracts overwhelm the RPC connection and require server-side processing.",
    answers: [
      {
        value: "Low",
        meaning: "The contract will emit hundreds to a few thousand events over its lifetime. Typical for permissioned/small-community DApps, governance contracts, or early-stage prototypes.",
        impacts: [
          { sol: "Direct State", pct: 100, text: "Low event volume means the contract's state is manageable. On-chain arrays or mappings won't hit gas limits. Direct reads remain practical." },
          { sol: "Client Events", pct: 100, text: "Scanning a few thousand events via getLogs takes seconds. The full history fits comfortably in browser memory or IndexedDB. No scalability concern." },
          { sol: "Self-hosted", pct: 60, text: "An indexer works fine but the operational overhead (VPS, monitoring, reorg handling) isn't justified when the client can handle the volume directly." },
          { sol: "Decentr. Index", pct: 60, text: "Same reasoning — The Graph works but GRT costs and subgraph maintenance add complexity for a volume the browser handles natively." },
          { sol: "Enh. RPC", pct: 60, text: "Enhanced RPCs can answer the queries, but you're introducing a dependency for a problem that getLogs solves." },
          { sol: "Managed", pct: 60, text: "Fully managed APIs work but are disproportionate infrastructure for low-volume contracts." },
        ],
      },
      {
        value: "Medium",
        meaning: "Tens of thousands of events. Typical for moderately active DeFi pools, NFT collections with regular trading, or B2B tokenization platforms.",
        impacts: [
          { sol: "Direct State", pct: 25, text: "At this volume, on-chain arrays become expensive (gas for writes) and view functions iterating over large mappings may hit gas limits or timeout." },
          { sol: "Client Events", pct: 70, text: "Scanning tens of thousands of events is feasible but slow — the first load might take 10–30 seconds depending on RPC rate limits. Incremental updates help, but UX is borderline." },
          { sol: "Self-hosted", pct: 100, text: "This is the volume where a self-hosted indexer starts paying for itself. Ponder or Envio can pre-process events and serve instant queries from PostgreSQL." },
          { sol: "Decentr. Index", pct: 100, text: "The Graph handles this volume comfortably. Subgraph sync time is reasonable and queries are fast once indexed." },
          { sol: "Enh. RPC", pct: 80, text: "Enhanced RPCs handle medium volume well. Alchemy's endpoints are optimized for this scale." },
          { sol: "Managed", pct: 80, text: "Managed APIs have already indexed this data. Query performance is unaffected by your contract's volume." },
        ],
      },
      {
        value: "High",
        meaning: "Hundreds of thousands of events or more. High-frequency DeFi protocols, popular NFT marketplaces, or any contract with sustained heavy usage.",
        impacts: [
          { sol: "Direct State", pct: 15, text: "On-chain storage at this scale is prohibitively expensive. Maintaining enumerable arrays of this size costs millions in gas." },
          { sol: "Client Events", pct: 15, text: "Client-side scanning of hundreds of thousands of events is impractical: first-load times of minutes, massive memory consumption, and RPC providers will rate-limit aggressively." },
          { sol: "Self-hosted", pct: 100, text: "A dedicated indexer is the right tool. It processes events as they arrive, handles reorgs, and serves pre-computed results. The operational cost is justified at this scale." },
          { sol: "Decentr. Index", pct: 100, text: "The Graph's distributed indexer network handles high volume by design. This is the scale it was built for." },
          { sol: "Enh. RPC", pct: 100, text: "Enhanced RPCs maintain large indexes server-side. High volume doesn't affect query performance — you're reading from their pre-built database." },
          { sol: "Managed", pct: 100, text: "Managed APIs are built for this scale. Covalent and Moralis index the entire chain regardless of individual contract volume." },
        ],
      },
    ],
  },
  {
    qId: "sovereignty",
    title: "Sovereignty",
    weight: "30%",
    description: "The core tension this tool is designed to navigate. Measures your tolerance for third-party dependencies — both operational (can they go down?) and jurisdictional (who controls the data pipeline?).",
    answers: [
      {
        value: "Critical",
        meaning: "Your DApp must function with zero reliance on external services. Only client-side code or self-hosted infrastructure you control. Motivated by censorship resistance, regulatory requirements, or philosophical commitment to decentralization.",
        impacts: [
          { sol: "Direct State", pct: 100, text: "Maximum sovereignty. Your frontend talks directly to an Ethereum node via JSON-RPC. No intermediary can censor, throttle, or modify the data. The only dependency is the RPC endpoint — which can be your own node." },
          { sol: "Client Events", pct: 100, text: "Same sovereignty profile as direct state reads. getLogs queries go to the RPC node, and all processing happens in the browser. Your own node eliminates even the RPC provider dependency." },
          { sol: "Self-hosted", pct: 80, text: "You control the indexer, the database, and the server. The dependency is operational (you must keep it running) not corporate or protocol-level. 80% because it introduces a server that can fail, but you own and control it." },
          { sol: "Decentr. Index", pct: 60, text: "The Graph protocol is decentralized in design but centralized in practice: subgraph deployment goes through Subgraph Studio, query routing through hosted gateways, and indexer selection is opaque. Partial sovereignty." },
          { sol: "Enh. RPC", pct: 40, text: "You're calling Alchemy/QuickNode's proprietary API. They can change endpoints, terms of service, or pricing. Your DApp breaks if they go down. Low sovereignty." },
          { sol: "Managed", pct: 20, text: "Full corporate dependency. Moralis/Covalent control the indexing pipeline, data accuracy, and access terms. You have no recourse if they discontinue service or change their API." },
        ],
      },
      {
        value: "Important",
        meaning: "You prefer sovereignty but accept pragmatic tradeoffs. Light infrastructure you control is fine. You want to avoid hard vendor lock-in but can tolerate some protocol-level dependencies.",
        impacts: [
          { sol: "Direct State", pct: 100, text: "No tradeoff needed — direct reads are fully sovereign." },
          { sol: "Client Events", pct: 100, text: "No tradeoff needed — client-side scanning is fully sovereign." },
          { sol: "Self-hosted", pct: 87, text: "A self-hosted indexer (Ponder on a European VPS) gives you strong sovereignty with acceptable operational overhead. This is often the sweet spot for sovereignty-conscious production DApps." },
          { sol: "Decentr. Index", pct: 77, text: "The Graph's centralization vectors are acceptable if you're not building censorship-critical infrastructure. The protocol dependency is less concerning than a corporate one." },
          { sol: "Enh. RPC", pct: 60, text: "Using enhanced RPC endpoints creates vendor coupling. If sovereignty is important, this should be a temporary convenience during prototyping, not a production dependency." },
          { sol: "Managed", pct: 47, text: "Managed APIs conflict with sovereignty goals. Acceptable only if the alternative is not building the feature at all." },
        ],
      },
      {
        value: "Flexible",
        meaning: "You prioritize convenience and speed. Third-party dependencies are acceptable. Typical for internal tools, analytics dashboards, or projects where time-to-market matters more than infrastructure control.",
        impacts: [
          { sol: "Direct State", pct: 67, text: "Still a good choice when queries are simple, but you're not choosing it for sovereignty reasons — you're choosing it because it's the simplest solution." },
          { sol: "Client Events", pct: 67, text: "Same reasoning. Client-side scanning is simple and dependency-free, but its limitations (speed, volume) aren't offset by sovereignty value since you don't prioritize that." },
          { sol: "Self-hosted", pct: 67, text: "Running your own indexer adds operational burden with no sovereignty payoff if you don't value sovereignty. The effort may not be justified." },
          { sol: "Decentr. Index", pct: 67, text: "The Graph is a reasonable middle ground — more reliable than self-hosting, less locked-in than managed APIs." },
          { sol: "Enh. RPC", pct: 67, text: "Enhanced RPCs offer the best convenience/capability ratio when sovereignty isn't a constraint." },
          { sol: "Managed", pct: 67, text: "Managed APIs are fully appropriate when you prioritize convenience. They offer the richest query surface with the least effort." },
        ],
      },
    ],
  },
  {
    qId: "ops-budget",
    title: "Ops budget",
    weight: "15%",
    description: "A practical constraint: can you deploy and maintain server-side infrastructure? This eliminates or enables solutions regardless of their theoretical fit.",
    answers: [
      {
        value: "No backend",
        meaning: "Frontend-only deployment. No VPS, no database, no server processes. The DApp is a static site (React build) served from a CDN or IPFS, talking directly to the blockchain via RPC.",
        impacts: [
          { sol: "Direct State", pct: 100, text: "No backend needed. readContract runs entirely in the browser." },
          { sol: "Client Events", pct: 100, text: "No backend needed. getLogs runs in the browser. IndexedDB provides persistence across sessions." },
          { sol: "Self-hosted", pct: 20, text: "Requires a server running Ponder/Envio + PostgreSQL. Incompatible with a frontend-only constraint." },
          { sol: "Decentr. Index", pct: 20, text: "While queries are client-side (GraphQL), deploying and maintaining a subgraph requires tooling and monitoring that amounts to backend work." },
          { sol: "Enh. RPC", pct: 80, text: "No server needed — you call Alchemy/QuickNode endpoints from the browser just like standard RPC. The backend is theirs, which is both the convenience and the dependency." },
          { sol: "Managed", pct: 80, text: "Same pattern: REST API calls from the frontend. No server on your side. The tradeoff is complete external dependency." },
        ],
      },
      {
        value: "Light VPS",
        meaning: "You can run a small VPS (2–4 GB RAM, basic monitoring). Enough for a lightweight indexer and database. Typical for solo developers or small teams with basic devops comfort.",
        impacts: [
          { sol: "Direct State", pct: 67, text: "A VPS doesn't add value to direct state reads. Still works fine but the infra budget is wasted on this approach." },
          { sol: "Client Events", pct: 67, text: "Same as above — a VPS doesn't help client-side scanning." },
          { sol: "Self-hosted", pct: 100, text: "This is the sweet spot for Ponder: a €5–10/month VPS in a European jurisdiction (Infomaniak, Hetzner) runs the indexer and PostgreSQL comfortably. Low operational overhead with full control." },
          { sol: "Decentr. Index", pct: 67, text: "A VPS helps with subgraph deployment tooling but isn't strictly required. The Graph's infrastructure handles the heavy lifting." },
          { sol: "Enh. RPC", pct: 67, text: "A VPS doesn't change the enhanced RPC value proposition — you're still calling their endpoints." },
          { sol: "Managed", pct: 67, text: "A VPS doesn't change the managed API value proposition." },
        ],
      },
      {
        value: "Full devops",
        meaning: "You have the capacity to run production infrastructure: multiple servers, monitoring, CI/CD, database replication. This removes operational constraints from the decision.",
        impacts: [
          { sol: "Direct State", pct: 80, text: "Full devops capacity doesn't change direct state reads, but having infrastructure means you might as well use a more capable solution if needed." },
          { sol: "Client Events", pct: 80, text: "Same reasoning — devops capacity doesn't enhance client-side scanning, but means you're not constrained to it." },
          { sol: "Self-hosted", pct: 80, text: "With full devops, a self-hosted indexer is trivial to deploy and maintain. You could even run redundant instances." },
          { sol: "Decentr. Index", pct: 80, text: "Full devops makes subgraph deployment and monitoring straightforward." },
          { sol: "Enh. RPC", pct: 80, text: "Devops capacity means you don't need the convenience of enhanced RPCs — but they might still be the right tool if the query surface fits." },
          { sol: "Managed", pct: 80, text: "With devops capacity, managed APIs are a choice, not a necessity. You're choosing convenience over control deliberately." },
        ],
      },
    ],
  },
  {
    qId: "stage",
    title: "Stage",
    weight: "10%",
    description: "A tiebreaker and tempo modifier. Prototypes favour speed of integration; production favours reliability and long-term maintainability.",
    answers: [
      {
        value: "Prototype",
        meaning: "You're building an MVP, a proof of concept, or a demo. Speed of integration matters more than production robustness. You may change the architecture later.",
        impacts: [
          { sol: "Direct State", pct: 80, text: "Fast to set up — just call readContract. No configuration beyond the contract ABI and address. Good for prototyping if queries are simple." },
          { sol: "Client Events", pct: 60, text: "Moderate setup: you need to configure getLogs calls, handle pagination, and optionally set up IndexedDB caching. More work than direct reads." },
          { sol: "Self-hosted", pct: 40, text: "Setting up Ponder + PostgreSQL + deployment takes time. Not ideal when you're iterating on the contract itself and the schema keeps changing." },
          { sol: "Decentr. Index", pct: 60, text: "Subgraph Studio provides a hosted service for development. Faster than self-hosting but slower than direct RPC calls. Schema changes require redeployment and reindexing." },
          { sol: "Enh. RPC", pct: 100, text: "Fastest path to rich queries: sign up for Alchemy, point Viem to their URL, call their endpoints. Minutes to integrate, no schema to define." },
          { sol: "Managed", pct: 100, text: "Same speed advantage: Moralis/Covalent give you REST endpoints immediately. Ideal for prototyping, but be aware you're building on a dependency you'll need to replace if sovereignty matters later." },
        ],
      },
      {
        value: "Production",
        meaning: "You're building for reliability, long-term maintenance, and real users. Architecture decisions are harder to reverse. Stability and control matter more than speed.",
        impacts: [
          { sol: "Direct State", pct: 100, text: "The most reliable production architecture: no moving parts beyond the Ethereum network itself. If your contract exposes the right view functions, this is zero-maintenance." },
          { sol: "Client Events", pct: 50, text: "Client-side scanning in production means every user repeats the work. First-load latency hurts real users more than demo audiences. Reliability depends on the RPC provider's uptime and rate limits." },
          { sol: "Self-hosted", pct: 100, text: "A self-hosted indexer in production gives you full control over uptime, data accuracy, and query performance. Ponder handles reorgs automatically. This is the sovereignty-conscious production choice." },
          { sol: "Decentr. Index", pct: 80, text: "The Graph in production is mostly reliable but introduces protocol-level risks: indexer disputes, subgraph deprecation, gateway routing issues. Suitable for public-good infrastructure." },
          { sol: "Enh. RPC", pct: 50, text: "Relying on Alchemy/QuickNode in production means your DApp's uptime is bounded by theirs. API changes, deprecations, or pricing shifts can break production without warning." },
          { sol: "Managed", pct: 50, text: "Same production risk as enhanced RPCs, amplified. Moralis has already deprecated and redesigned their API surface multiple times. Not a stable production foundation." },
        ],
      },
    ],
  },
];

function MatrixIndex() {
  const [openQ, setOpenQ] = useState(null);
  const [openAns, setOpenAns] = useState(null);

  const toggleQ = (qId) => { setOpenQ(openQ === qId ? null : qId); setOpenAns(null); };
  const toggleAns = (key) => setOpenAns(openAns === key ? null : key);

  const sectionHead = {
    fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)",
    textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 24, marginBottom: 10, fontWeight: 600,
  };

  return (
    <div style={{ marginTop: 28, borderTop: "1.5px solid var(--border)", paddingTop: 20 }}>
      <div style={sectionHead}>Index — matrix explanations</div>
      <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 16, lineHeight: 1.5 }}>
        Expand any question below to see the rationale behind every cell in the matrix: what the question measures, what each answer means, and why each answer-solution pair received its score.
      </p>

      {INDEX_DATA.map(q => {
        const isOpen = openQ === q.qId;
        return (
          <div key={q.qId} style={{ marginBottom: 8 }}>
            {/* Question header */}
            <button onClick={() => toggleQ(q.qId)} style={{
              width: "100%", textAlign: "left", padding: "10px 14px",
              background: isOpen ? "rgba(37,99,235,0.06)" : "rgba(0,0,0,0.02)",
              border: `1px solid ${isOpen ? "rgba(37,99,235,0.3)" : "var(--border)"}`,
              borderRadius: 8, cursor: "pointer", fontFamily: "inherit",
              display: "flex", alignItems: "center", justifyContent: "space-between",
              transition: "all 0.15s ease", color: "var(--text-color)",
            }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{q.title}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2, fontFamily: "var(--font-mono)" }}>
                  Weight: {q.weight} · {q.answers.length} options
                </div>
              </div>
              <span style={{ fontSize: 14, color: "var(--text-muted)", transform: isOpen ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>▾</span>
            </button>

            {isOpen && (
              <div style={{ padding: "12px 14px 4px", borderLeft: "2px solid rgba(37,99,235,0.2)", marginLeft: 12, marginTop: 4 }}>
                <p style={{ fontSize: 12, lineHeight: 1.6, color: "var(--text-color)", marginBottom: 14 }}>{q.description}</p>

                {q.answers.map((ans, ai) => {
                  const ansKey = `${q.qId}-${ai}`;
                  const ansOpen = openAns === ansKey;
                  return (
                    <div key={ai} style={{ marginBottom: 8 }}>
                      <button onClick={() => toggleAns(ansKey)} style={{
                        width: "100%", textAlign: "left", padding: "8px 12px",
                        background: ansOpen ? "rgba(0,0,0,0.03)" : "transparent",
                        border: `1px solid var(--border)`, borderRadius: 6,
                        cursor: "pointer", fontFamily: "inherit",
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        transition: "all 0.15s ease", color: "var(--text-color)",
                      }}>
                        <span style={{ fontSize: 12, fontWeight: 500 }}>{ans.value}</span>
                        <span style={{ fontSize: 12, color: "var(--text-muted)", transform: ansOpen ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>▾</span>
                      </button>

                      {ansOpen && (
                        <div style={{ padding: "10px 12px", marginTop: 4 }}>
                          <p style={{ fontSize: 12, lineHeight: 1.6, color: "var(--text-muted)", marginBottom: 12, fontStyle: "italic" }}>{ans.meaning}</p>

                          {ans.impacts.map((imp, ii) => {
                            const pctColor = imp.pct >= 70 ? "#16a34a" : imp.pct >= 40 ? "#b45309" : "#dc2626";
                            return (
                              <div key={ii} style={{
                                padding: "8px 10px", marginBottom: 6,
                                background: imp.pct >= 70 ? "rgba(22,163,106,0.05)" : imp.pct >= 40 ? "rgba(245,158,11,0.04)" : "rgba(239,68,68,0.04)",
                                borderRadius: 6, borderLeft: `3px solid ${pctColor}`,
                              }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                                  <span style={{ fontSize: 11, fontWeight: 600, fontFamily: "var(--font-mono)", color: SOLUTIONS.find(s => s.short === imp.sol || s.name.includes(imp.sol))?.color || "var(--text-color)" }}>
                                    {imp.sol}
                                  </span>
                                  <span style={{ fontSize: 11, fontWeight: 700, fontFamily: "var(--font-mono)", color: pctColor }}>{imp.pct}%</span>
                                </div>
                                <p style={{ fontSize: 12, lineHeight: 1.55, color: "var(--text-color)", margin: 0 }}>{imp.text}</p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const thStyle = {
  padding: "6px 4px", textAlign: "center", fontWeight: 600, fontSize: 10,
  borderBottom: "1.5px solid var(--border)", background: "rgba(0,0,0,0.02)",
  verticalAlign: "bottom", lineHeight: 1.3,
};
const tdStyle = {
  padding: "5px 4px", borderBottom: "0.5px solid var(--border)",
  verticalAlign: "middle", lineHeight: 1.3,
};

// ─── Decision Flow SVG ──────────────────────────────────────────────────
function DecisionFlow({ answers, results }) {
  const matrix = computeImpactMatrix(answers);
  const containerRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const qIds = ["query-type","event-volume","sovereignty","ops-budget","stage"];
  const topSolId = results[0]?.id;
  const compact = width < 500;
  const svgW = width;
  const leftX = compact ? 6 : 16;
  const rightX = compact ? svgW - 106 : svgW - 136;
  const nodeW = compact ? 100 : 130;
  const nodeH = 44;
  const qGap = 14, sGap = 10;
  const totalQH = qIds.length * nodeH + (qIds.length - 1) * qGap;
  const totalSH = SOLUTIONS.length * nodeH + (SOLUTIONS.length - 1) * sGap;
  const svgH = Math.max(totalQH, totalSH) + 60;
  const qStartY = (svgH - totalQH) / 2;
  const sStartY = (svgH - totalSH) / 2;
  const qY = (i) => qStartY + i * (nodeH + qGap) + nodeH / 2;
  const sY = (i) => sStartY + i * (nodeH + sGap) + nodeH / 2;

  const selectedOption = (qId) => {
    const q = QUESTIONS.find(q => q.id === qId);
    return q?.options.find(o => o.value === answers[qId]);
  };

  const connections = [];
  qIds.forEach((qId, qi) => {
    SOLUTIONS.forEach((sol, si) => {
      const cell = matrix[sol.id]?.[qId];
      if (!cell) return;
      const ratio = cell.score / cell.max;
      connections.push({ qi, si, ratio, reason: cell.reason, solId: sol.id, color: sol.color });
    });
  });

  const pathD = (qi, si) => {
    const x1 = leftX + nodeW, y1 = qY(qi), x2 = rightX, y2 = sY(si);
    const cx = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
  };

  const isHighlighted = (c) => {
    if (!hovered) return false;
    if (hovered.type === "q") return c.qi === hovered.idx;
    if (hovered.type === "s") return c.si === hovered.idx;
    if (hovered.type === "line") return c.qi === hovered.qi && c.si === hovered.si;
    return false;
  };
  const dimmed = hovered != null;

  const strong = connections.filter(c => c.ratio >= 0.7);
  const medium = connections.filter(c => c.ratio >= 0.4 && c.ratio < 0.7);
  const weak = connections.filter(c => c.ratio < 0.4);

  return (
    <div ref={containerRef} style={{ width: "100%", marginBottom: 16 }}>
      <svg viewBox={`0 0 ${svgW} ${svgH}`} width="100%" style={{ display: "block" }}>
        <defs>
          <filter id="glow"><feGaussianBlur stdDeviation="2.5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {weak.map((c, i) => {
          const hl = isHighlighted(c);
          return <path key={`w-${i}`} d={pathD(c.qi, c.si)} fill="none" stroke="#ef4444" strokeWidth={hl ? 2 : 1} opacity={hl ? 0.5 : dimmed ? 0.03 : 0.07} style={{ transition: "opacity 0.2s", cursor: "pointer" }} onMouseEnter={() => setHovered({ type:"line", qi:c.qi, si:c.si })} onMouseLeave={() => setHovered(null)} />;
        })}
        {medium.map((c, i) => {
          const hl = isHighlighted(c);
          return <path key={`m-${i}`} d={pathD(c.qi, c.si)} fill="none" stroke="#f59e0b" strokeWidth={hl ? 2.5 : 1.2} opacity={hl ? 0.7 : dimmed ? 0.04 : 0.12} style={{ transition: "opacity 0.2s", cursor: "pointer" }} onMouseEnter={() => setHovered({ type:"line", qi:c.qi, si:c.si })} onMouseLeave={() => setHovered(null)} />;
        })}
        {strong.map((c, i) => {
          const isTop = c.solId === topSolId;
          const hl = isHighlighted(c);
          return (
            <g key={`s-${i}`}>
              <path d={pathD(c.qi, c.si)} fill="none" stroke={c.color} strokeWidth={hl ? 3.5 : isTop ? 2.5 : 1.5} opacity={hl ? 0.9 : dimmed ? 0.08 : isTop ? 0.45 : 0.2} filter={hl ? "url(#glow)" : undefined} style={{ transition: "opacity 0.2s", cursor: "pointer" }} onMouseEnter={() => setHovered({ type:"line", qi:c.qi, si:c.si })} onMouseLeave={() => setHovered(null)} />
              {hl && (
                <g>
                  <rect x={(leftX+nodeW+rightX)/2-52} y={(qY(c.qi)+sY(c.si))/2-16} width={104} height={22} rx={4} fill="var(--bg-card)" stroke={c.color} strokeWidth={1} opacity={0.95} />
                  <text x={(leftX+nodeW+rightX)/2} y={(qY(c.qi)+sY(c.si))/2-1} textAnchor="middle" fontSize="10" fontWeight="600" fontFamily="'IBM Plex Mono', monospace" fill={c.color}>{c.reason} · {Math.round(c.ratio*100)}%</text>
                </g>
              )}
            </g>
          );
        })}
        {/* Tooltip for non-strong */}
        {hovered?.type === "line" && (() => {
          const c = connections.find(x => x.qi === hovered.qi && x.si === hovered.si);
          if (!c || c.ratio >= 0.7) return null;
          const col = c.ratio >= 0.4 ? "#b45309" : "#dc2626";
          const bdr = c.ratio >= 0.4 ? "#f59e0b" : "#ef4444";
          return (
            <g>
              <rect x={(leftX+nodeW+rightX)/2-52} y={(qY(c.qi)+sY(c.si))/2-16} width={104} height={22} rx={4} fill="var(--bg-card)" stroke={bdr} strokeWidth={1} opacity={0.95} />
              <text x={(leftX+nodeW+rightX)/2} y={(qY(c.qi)+sY(c.si))/2-1} textAnchor="middle" fontSize="10" fontWeight="600" fontFamily="'IBM Plex Mono', monospace" fill={col}>{c.reason} · {Math.round(c.ratio*100)}%</text>
            </g>
          );
        })()}
        {/* Left nodes */}
        {qIds.map((qId, i) => {
          const opt = selectedOption(qId);
          const q = QUESTIONS.find(q => q.id === qId);
          const y = qY(i) - nodeH / 2;
          const hl = hovered?.type === "q" && hovered.idx === i;
          return (
            <g key={qId} style={{ cursor: "pointer" }} onMouseEnter={() => setHovered({ type:"q", idx:i })} onMouseLeave={() => setHovered(null)}>
              <rect x={leftX} y={y} width={nodeW} height={nodeH} rx={6} fill={hl ? "rgba(37,99,235,0.06)" : "var(--bg-card)"} stroke="#2563eb" strokeWidth={hl ? 2 : 1.5} />
              <text x={leftX+8} y={y+16} fontSize="10" fontFamily="'IBM Plex Mono', monospace" fill="#2563eb" fontWeight="600">{q.short}</text>
              <text x={leftX+8} y={y+32} fontSize="10" fontFamily="'IBM Plex Sans', sans-serif" fill="var(--text-color)" fontWeight="500">{opt?.short || "—"}</text>
              <circle cx={leftX+nodeW} cy={qY(i)} r={3} fill="#2563eb" />
            </g>
          );
        })}
        {/* Right nodes */}
        {SOLUTIONS.map((sol, i) => {
          const y = sY(i) - nodeH / 2;
          const isTop = sol.id === topSolId;
          const result = results.find(r => r.id === sol.id);
          const hl = hovered?.type === "s" && hovered.idx === i;
          return (
            <g key={sol.id} style={{ cursor: "pointer" }} onMouseEnter={() => setHovered({ type:"s", idx:i })} onMouseLeave={() => setHovered(null)}>
              <rect x={rightX} y={y} width={nodeW} height={nodeH} rx={6} fill={isTop ? `${sol.color}12` : hl ? `${sol.color}08` : "var(--bg-card)"} stroke={sol.color} strokeWidth={isTop ? 2.5 : hl ? 2 : 1.2} />
              {isTop && <text x={rightX+nodeW-6} y={y-4} textAnchor="end" fontSize="9" fontFamily="'IBM Plex Mono', monospace" fill={sol.color} fontWeight="700">★ TOP</text>}
              <text x={rightX+8} y={y+16} fontSize="10" fontFamily="'IBM Plex Mono', monospace" fill={sol.color} fontWeight="600">{sol.short}</text>
              <text x={rightX+8} y={y+32} fontSize="11" fontFamily="'IBM Plex Sans', sans-serif" fill="var(--text-color)" fontWeight="600">{result?.score || 0}%</text>
              <text x={rightX+38} y={y+32} fontSize="9" fontFamily="'IBM Plex Mono', monospace" fill="#94a3b8">L{sol.layer}</text>
              <circle cx={rightX} cy={sY(i)} r={3} fill={sol.color} />
            </g>
          );
        })}
        <g transform={`translate(${svgW/2-110}, ${svgH-16})`}>
          <line x1="0" y1="0" x2="18" y2="0" stroke="#16a34a" strokeWidth="2.5" opacity="0.5" />
          <text x="22" y="4" fontSize="9" fill="var(--text-muted)" fontFamily="'IBM Plex Mono', monospace">Strong fit</text>
          <line x1="85" y1="0" x2="103" y2="0" stroke="#f59e0b" strokeWidth="1.5" opacity="0.5" />
          <text x="107" y="4" fontSize="9" fill="var(--text-muted)" fontFamily="'IBM Plex Mono', monospace">Partial</text>
          <line x1="152" y1="0" x2="170" y2="0" stroke="#ef4444" strokeWidth="1" opacity="0.4" />
          <text x="174" y="4" fontSize="9" fill="var(--text-muted)" fontFamily="'IBM Plex Mono', monospace">Weak</text>
        </g>
      </svg>
    </div>
  );
}

// ─── Small components ───────────────────────────────────────────────────
const Bar = ({ value, max, color }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
    <div style={{ width: 80, height: 6, background: "rgba(128,128,128,0.15)", borderRadius: 3 }}>
      <div style={{ width: `${(value/max)*100}%`, height: "100%", background: color, borderRadius: 3, transition: "width 0.4s ease" }} />
    </div>
    <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{value}/{max}</span>
  </div>
);

const SovereigntyLabel = ({ level }) => {
  const labels = { 5:"Full", 4:"High", 3:"Partial", 2:"Low", 1:"None" };
  const colors = { 5:"#16a34a", 4:"#0d9488", 3:"#7c3aed", 2:"#db2777", 1:"#dc2626" };
  return <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.05em", color: colors[level], textTransform: "uppercase", fontFamily: "var(--font-mono)" }}>{labels[level]}</span>;
};

// ─── Main App ───────────────────────────────────────────────────────────
export default function App() {
  const [answers, setAnswers] = useState({});
  const [currentQ, setCurrentQ] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [activeTab, setActiveTab] = useState("flow");
  const [showMapEarly, setShowMapEarly] = useState(false);

  const allAnswered = Object.keys(answers).length === QUESTIONS.length;

  useEffect(() => {
    if (allAnswered) {
      const t = setTimeout(() => { setShowResults(true); setShowMapEarly(false); }, 300);
      return () => clearTimeout(t);
    }
  }, [allAnswered]);

  const handleSelect = (qId, value) => {
    setAnswers(prev => ({ ...prev, [qId]: value }));
    if (currentQ < QUESTIONS.length - 1) setTimeout(() => setCurrentQ(c => c + 1), 200);
  };

  const reset = () => {
    setAnswers({}); setCurrentQ(0); setShowResults(false);
    setExpandedId(null); setActiveTab("flow"); setShowMapEarly(false);
  };

  const results = allAnswered ? scoreSolutions(answers) : [];

  const tabStyle = (active) => ({
    fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: active ? 600 : 400,
    color: active ? "#2563eb" : "var(--text-muted)",
    background: active ? "rgba(37,99,235,0.08)" : "transparent",
    border: `1.5px solid ${active ? "#2563eb" : "var(--border)"}`,
    borderRadius: 6, padding: "5px 10px", cursor: "pointer", transition: "all 0.15s ease",
  });

  return (
    <div style={{
      minHeight: "100vh",
      fontFamily: "'IBM Plex Sans', 'Segoe UI', sans-serif",
      color: "var(--text-color, #e2e8f0)",
      background: "transparent",
      padding: "24px 16px",
      maxWidth: 700,
      margin: "0 auto",
      "--text-color": "#e2e8f0",
      "--text-muted": "#94a3b8",
      "--border": "rgba(148,163,184,0.32)",
      "--bg-card": "rgba(15,23,42,0.72)",
      "--font-mono": "'IBM Plex Mono', 'Fira Code', monospace",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>Blockchain Query Architecture</div>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, lineHeight: 1.3 }}>Solution Selector</h1>
        <div style={{ width: 40, height: 3, background: "#2563eb", marginTop: 8, borderRadius: 2 }} />
      </div>

      {/* Progress */}
      {!showMapEarly && (
        <div style={{ display: "flex", gap: 4, marginBottom: 28 }}>
          {QUESTIONS.map((_, i) => (
            <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i < Object.keys(answers).length ? "#2563eb" : "var(--border)", transition: "background 0.3s ease" }} />
          ))}
        </div>
      )}

      {/* ─── Early access to decision map (before completing questionnaire) ─── */}
      {showMapEarly && !showResults && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Decision map</div>
            <button onClick={() => setShowMapEarly(false)} style={{
              fontSize: 11, fontFamily: "var(--font-mono)", color: "#2563eb",
              background: "none", border: "none", cursor: "pointer",
              textDecoration: "underline", textUnderlineOffset: 2,
            }}>Back to questionnaire</button>
          </div>
          <DecisionMap />
        </div>
      )}

      {!showResults && !showMapEarly && (
        /* ─── Questions ─── */
        <div>
          {QUESTIONS.map((q, qi) => {
            if (qi > currentQ) return null;
            const isActive = qi === currentQ;
            const answered = answers[q.id];
            return (
              <div key={q.id} style={{ marginBottom: 20, opacity: isActive ? 1 : 0.5, transition: "opacity 0.3s ease", pointerEvents: isActive ? "auto" : "none" }}>
                <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4 }}>{qi + 1}/{QUESTIONS.length}</div>
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 10, lineHeight: 1.4 }}>{q.question}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {q.options.map(opt => {
                    const selected = answered === opt.value;
                    return (
                      <button key={opt.value} onClick={() => handleSelect(q.id, opt.value)} style={{
                        display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
                        background: selected ? "rgba(37,99,235,0.08)" : "var(--bg-card)",
                        border: `1.5px solid ${selected ? "#2563eb" : "var(--border)"}`,
                        borderRadius: 8, cursor: "pointer", transition: "all 0.15s ease",
                        textAlign: "left", fontSize: 13, lineHeight: 1.4, color: "var(--text-color)", fontFamily: "inherit",
                      }}>
                        <span style={{ fontSize: 16, flexShrink: 0, width: 20, textAlign: "center" }}>{opt.icon}</span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Link to view decision map before completing */}
          <button onClick={() => setShowMapEarly(true)} style={{
            marginTop: 12, fontSize: 12, fontFamily: "var(--font-mono)", color: "#2563eb",
            background: "none", border: "1.5px dashed var(--border)", borderRadius: 8,
            padding: "10px 16px", cursor: "pointer", width: "100%", textAlign: "center",
            transition: "all 0.15s ease",
          }}>
            View full decision map →
          </button>
        </div>
      )}

      {showResults && (
        /* ─── Results ─── */
        <div>
          {/* Tab bar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 8 }}>
            <div style={{ display: "flex", gap: 5 }}>
              <button onClick={() => setActiveTab("flow")} style={tabStyle(activeTab === "flow")}>Decision flow</button>
              <button onClick={() => setActiveTab("map")} style={tabStyle(activeTab === "map")}>Decision map</button>
              <button onClick={() => setActiveTab("rankings")} style={tabStyle(activeTab === "rankings")}>Rankings</button>
            </div>
            <button onClick={reset} style={{
              fontSize: 11, fontFamily: "var(--font-mono)", color: "#2563eb",
              background: "none", border: "none", cursor: "pointer",
              textDecoration: "underline", textUnderlineOffset: 2,
            }}>Reset</button>
          </div>

          {/* ─── Decision Flow Tab ─── */}
          {activeTab === "flow" && (
            <div>
              <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 12, lineHeight: 1.5 }}>
                Your five answers (left) feed into six solutions (right). Hover any node or line to inspect.
              </p>
              <DecisionFlow answers={answers} results={results} />
              <div style={{
                padding: "14px 16px", borderRadius: 10,
                border: `1.5px solid ${results[0].color}20`,
                background: `${results[0].color}06`, marginBottom: 12,
              }}>
                <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: results[0].color, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, fontWeight: 600 }}>Recommendation path</div>
                <div style={{ fontSize: 13, lineHeight: 1.7 }}>
                  {(() => {
                    const top = results[0], runner = results[1];
                    const qIds = ["query-type","event-volume","sovereignty","ops-budget","stage"];
                    const topFactors = qIds.map(qId => {
                      const imp = getImpact(qId, answers[qId], top.id);
                      return { qId, pct: imp.pct, reason: imp.reason };
                    }).sort((a,b) => b.pct - a.pct).slice(0, 3);
                    return (
                      <>
                        <strong>{top.name}</strong> scores {top.score}% — strongest signals:{" "}
                        {topFactors.map((f, i) => {
                          const q = QUESTIONS.find(q => q.id === f.qId);
                          return <span key={f.qId}>{i > 0 && (i === topFactors.length - 1 ? " and " : ", ")}<span style={{ fontWeight: 500 }}>{q.short}</span> ({f.reason}, {f.pct}%)</span>;
                        })}.
                        {runner && <span style={{ color: "var(--text-muted)" }}> Runner-up: <strong>{runner.name}</strong> at {runner.score}%.</span>}
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* ─── Decision Map Tab ─── */}
          {activeTab === "map" && <DecisionMap lockedAnswers={answers} />}

          {/* ─── Rankings Tab ─── */}
          {activeTab === "rankings" && (
            <div>
              {results.map((sol, i) => {
                const expanded = expandedId === sol.id;
                const isTop = i === 0;
                return (
                  <div key={sol.id} onClick={() => setExpandedId(expanded ? null : sol.id)} style={{
                    marginBottom: 10, border: `1.5px solid ${isTop ? sol.color : "var(--border)"}`,
                    borderRadius: 10, overflow: "hidden", cursor: "pointer", transition: "all 0.2s ease",
                    background: isTop ? `${sol.color}08` : "var(--bg-card)",
                  }}>
                    <div style={{ padding: "12px 14px", display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{
                        width: 40, height: 40, borderRadius: "50%", border: `2.5px solid ${sol.color}`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 13, fontWeight: 700, fontFamily: "var(--font-mono)", color: sol.color, flexShrink: 0,
                      }}>{sol.score}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 14, fontWeight: 600 }}>{sol.name}</span>
                          <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", padding: "2px 6px", borderRadius: 4, background: `${sol.color}15`, color: sol.color, fontWeight: 500 }}>{sol.tag}</span>
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>Layer {sol.layer} · Sovereignty: <SovereigntyLabel level={sol.sovereignty} /></div>
                      </div>
                      <div style={{ fontSize: 16, color: "var(--text-muted)", transform: expanded ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s ease" }}>▾</div>
                    </div>
                    {expanded && (
                      <div style={{ padding: "0 14px 14px", borderTop: "1px solid var(--border)" }}>
                        <p style={{ fontSize: 13, lineHeight: 1.6, margin: "12px 0 14px" }}>{sol.description}</p>
                        <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Score breakdown</div>
                        <div style={{ marginBottom: 14 }}>
                          {["query-type","event-volume","sovereignty","ops-budget","stage"].map(qId => {
                            const imp = getImpact(qId, answers[qId], sol.id);
                            const q = QUESTIONS.find(q => q.id === qId);
                            return (
                              <div key={qId} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
                                <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", width: 80, flexShrink: 0, color: "var(--text-muted)" }}>{q.short}</span>
                                <div style={{ flex: 1, height: 6, background: "rgba(128,128,128,0.1)", borderRadius: 3 }}>
                                  <div style={{ width: `${imp.pct}%`, height: "100%", borderRadius: 3, background: imp.pct >= 70 ? "#16a34a" : imp.pct >= 40 ? "#f59e0b" : "#ef4444", transition: "width 0.4s ease" }} />
                                </div>
                                <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--text-muted)", width: 60, textAlign: "right" }}>{imp.reason}</span>
                              </div>
                            );
                          })}
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                          <div><div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Query power</div><Bar value={sol.complexity} max={5} color={sol.color} /></div>
                          <div><div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Setup effort</div><Bar value={sol.effort} max={5} color={sol.color} /></div>
                          <div><div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Scalability</div><Bar value={sol.scalability} max={5} color={sol.color} /></div>
                          <div><div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Sovereignty</div><Bar value={sol.sovereignty} max={5} color={sol.color} /></div>
                        </div>
                        <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>Tools</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 12 }}>
                          {sol.tools.map(t => <span key={t} style={{ fontSize: 11, fontFamily: "var(--font-mono)", padding: "2px 8px", borderRadius: 4, background: "rgba(0,0,0,0.04)" }}>{t}</span>)}
                        </div>
                        <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>Tradeoffs</div>
                        {sol.tradeoffs.map((t, ti) => <div key={ti} style={{ fontSize: 12, color: "#b45309", padding: "2px 0", display: "flex", gap: 6 }}><span>⚠</span>{t}</div>)}
                        <div style={{ fontSize: 12, color: "var(--text-muted)", fontStyle: "italic", marginTop: 12, padding: "8px 10px", background: "rgba(0,0,0,0.02)", borderRadius: 6 }}>Best for: {sol.fits}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer note */}
          <div style={{
            marginTop: 20, padding: "14px 16px", border: "1.5px dashed var(--border)", borderRadius: 10,
            fontSize: 12, lineHeight: 1.6, color: "var(--text-muted)",
          }}>
            <span style={{ fontWeight: 600, color: "var(--text-color)" }}>Layered strategy reminder:</span>{" "}
            These solutions aren't mutually exclusive. Start with direct state reads (Layer 1), add client-side event scanning where needed (Layer 2), and only introduce indexing infrastructure when your query requirements genuinely demand it.
          </div>
        </div>
      )}
    </div>
  );
}
