import { useState, useEffect } from "react";

const SOLUTIONS = [
  {
    id: "direct-state",
    name: "Direct State Reads",
    layer: 1,
    tag: "Client-only",
    sovereignty: 5,
    complexity: 1,
    effort: 2,
    scalability: 2,
    description:
      "Design contracts with rich view functions and mappings. Query state directly via Viem readContract. Zero infrastructure.",
    fits: "Single-contract DApps, focused scope, low query variety.",
    tools: ["Viem readContract", "Wagmi useReadContract"],
    tradeoffs: ["Gas cost for on-chain arrays/mappings", "Limited to what contract exposes", "No historical queries"],
    color: "#16a34a",
  },
  {
    id: "client-events",
    name: "Client-side Event Scanning",
    layer: 2,
    tag: "Client-only",
    sovereignty: 5,
    complexity: 2,
    effort: 3,
    scalability: 2,
    description:
      "Pull events via eth_getLogs, build a local index in memory or IndexedDB. Cache and scan incrementally.",
    fits: "Moderate event volume (< ~50k events), single-contract history.",
    tools: ["Viem getLogs", "IndexedDB", "Wagmi useWatchContractEvent"],
    tradeoffs: ["Slow first load", "Rate-limited by RPC", "Client does heavy lifting", "Not viable for high-volume contracts"],
    color: "#0d9488",
  },
  {
    id: "self-indexer",
    name: "Self-hosted Indexer",
    layer: 3,
    tag: "Self-hosted",
    sovereignty: 4,
    complexity: 3,
    effort: 4,
    scalability: 4,
    description:
      "Run your own indexing backend. Listen to events, write to PostgreSQL. Full control, operational burden.",
    fits: "Production DApps needing complex queries with sovereignty requirements.",
    tools: ["Ponder", "Envio HyperIndex", "Custom Node.js + PostgreSQL"],
    tradeoffs: ["VPS cost & ops", "Reorg handling", "Single point of failure unless replicated"],
    color: "#2563eb",
  },
  {
    id: "decentralized-index",
    name: "Decentralized Indexing",
    layer: 4,
    tag: "Protocol",
    sovereignty: 3,
    complexity: 3,
    effort: 3,
    scalability: 5,
    description:
      "Subgraphs on The Graph network. Decentralized at protocol level, some centralization in gateways.",
    fits: "Public-good DApps, multi-contract ecosystems, high query volume.",
    tools: ["The Graph", "Subgraph Studio", "GraphQL"],
    tradeoffs: ["GRT query costs", "Gateway centralization", "AssemblyScript learning curve", "Subgraph deployment lag"],
    color: "#7c3aed",
  },
  {
    id: "enhanced-rpc",
    name: "Enhanced RPC Providers",
    layer: 5,
    tag: "Third-party",
    sovereignty: 2,
    complexity: 4,
    effort: 1,
    scalability: 4,
    description:
      "Proprietary endpoints from Alchemy, QuickNode etc. Drop-in convenience via extended JSON-RPC.",
    fits: "Rapid prototyping, portfolio views, token discovery.",
    tools: ["Alchemy SDK", "QuickNode Add-ons", "Infura"],
    tradeoffs: ["Vendor lock-in", "Centralized dependency", "Terms can change", "Rate limits on free tiers"],
    color: "#db2777",
  },
  {
    id: "managed-api",
    name: "Managed Indexing APIs",
    layer: 6,
    tag: "Third-party",
    sovereignty: 1,
    complexity: 5,
    effort: 1,
    scalability: 5,
    description:
      "Fully managed REST/GraphQL APIs. Maximum convenience, full external dependency.",
    fits: "Analytics dashboards, read-heavy apps where sovereignty is not a concern.",
    tools: ["Moralis", "Covalent", "Dune Analytics"],
    tradeoffs: ["Complete vendor dependency", "Data accuracy trust", "Pricing risk", "Web2 trust model"],
    color: "#dc2626",
  },
];

const QUESTIONS = [
  {
    id: "query-type",
    question: "What type of queries does your DApp need?",
    options: [
      { label: "Single-contract state (balances, ownership, config)", value: "simple", icon: "◈" },
      { label: "Historical events from my contract(s)", value: "events", icon: "◷" },
      { label: "Cross-contract aggregations (all tokens held, leaderboards)", value: "aggregate", icon: "⬡" },
    ],
  },
  {
    id: "event-volume",
    question: "Expected event volume over the contract's lifetime?",
    options: [
      { label: "Low — hundreds to a few thousand", value: "low", icon: "·" },
      { label: "Medium — tens of thousands", value: "medium", icon: ":" },
      { label: "High — hundreds of thousands+", value: "high", icon: "⁞" },
    ],
  },
  {
    id: "sovereignty",
    question: "How important is eliminating third-party dependencies?",
    options: [
      { label: "Critical — client-only or self-hosted only", value: "critical", icon: "🔒" },
      { label: "Important — prefer sovereignty, accept light infra", value: "important", icon: "⚖" },
      { label: "Flexible — convenience matters more", value: "flexible", icon: "⚡" },
    ],
  },
  {
    id: "ops-budget",
    question: "Can you run and maintain backend infrastructure?",
    options: [
      { label: "No — frontend only, no servers", value: "none", icon: "✗" },
      { label: "Light — a small VPS is fine", value: "light", icon: "~" },
      { label: "Yes — comfortable with devops", value: "full", icon: "✓" },
    ],
  },
  {
    id: "stage",
    question: "What stage is the project in?",
    options: [
      { label: "Prototype / MVP — speed matters", value: "proto", icon: "△" },
      { label: "Production — reliability and control matter", value: "prod", icon: "■" },
    ],
  },
];

function scoreSolutions(answers) {
  return SOLUTIONS.map((sol) => {
    let score = 0;
    let maxScore = 0;
    const reasons = [];

    // Query type
    maxScore += 30;
    if (answers["query-type"] === "simple") {
      if (sol.id === "direct-state") { score += 30; reasons.push("Direct reads cover your query needs"); }
      else if (sol.id === "client-events") { score += 20; reasons.push("Capable but more than needed"); }
      else { score += 10; reasons.push("Overkill for simple state reads"); }
    } else if (answers["query-type"] === "events") {
      if (sol.id === "client-events") { score += 30; reasons.push("Built for event scanning"); }
      else if (sol.id === "self-indexer") { score += 25; reasons.push("Strong fit for event indexing"); }
      else if (sol.id === "direct-state") { score += 5; reasons.push("Cannot query historical events"); }
      else { score += 18; }
    } else if (answers["query-type"] === "aggregate") {
      if (sol.id === "self-indexer" || sol.id === "decentralized-index") { score += 28; reasons.push("Designed for cross-contract aggregation"); }
      else if (sol.id === "enhanced-rpc" || sol.id === "managed-api") { score += 25; reasons.push("Handles aggregation out of the box"); }
      else if (sol.id === "direct-state" || sol.id === "client-events") { score += 5; reasons.push("Cannot aggregate across contracts"); }
    }

    // Event volume
    maxScore += 20;
    if (answers["event-volume"] === "low") {
      if (sol.id === "direct-state" || sol.id === "client-events") { score += 20; reasons.push("Low volume is manageable client-side"); }
      else { score += 12; }
    } else if (answers["event-volume"] === "medium") {
      if (sol.id === "client-events") { score += 14; reasons.push("Medium volume is borderline for client scanning"); }
      else if (sol.id === "self-indexer" || sol.id === "decentralized-index") { score += 20; reasons.push("Handles medium volume well"); }
      else if (sol.id === "direct-state") { score += 5; }
      else { score += 16; }
    } else {
      if (sol.id === "client-events") { score += 3; reasons.push("High volume makes client scanning impractical"); }
      else if (sol.id === "direct-state") { score += 3; }
      else { score += 20; reasons.push("Built for high volume"); }
    }

    // Sovereignty
    maxScore += 30;
    if (answers["sovereignty"] === "critical") {
      score += sol.sovereignty * 6;
      if (sol.sovereignty >= 4) reasons.push("Meets sovereignty requirements");
      else reasons.push("Introduces external dependencies");
    } else if (answers["sovereignty"] === "important") {
      score += sol.sovereignty * 4 + 10;
      if (sol.sovereignty >= 3) reasons.push("Acceptable sovereignty level");
    } else {
      score += 20;
    }

    // Ops budget
    maxScore += 15;
    if (answers["ops-budget"] === "none") {
      if (sol.id === "direct-state" || sol.id === "client-events") { score += 15; reasons.push("No backend required"); }
      else if (sol.id === "enhanced-rpc" || sol.id === "managed-api") { score += 12; reasons.push("No self-hosting, but external dependency"); }
      else { score += 3; reasons.push("Requires backend infrastructure"); }
    } else if (answers["ops-budget"] === "light") {
      if (sol.id === "self-indexer") { score += 15; reasons.push("Light VPS is sufficient"); }
      else { score += 10; }
    } else {
      score += 12;
    }

    // Stage
    maxScore += 10;
    if (answers["stage"] === "proto") {
      score += (5 - sol.effort) * 2 + 2;
      if (sol.effort <= 2) reasons.push("Fast to set up for prototyping");
    } else {
      if (sol.id === "self-indexer" || sol.id === "direct-state") { score += 10; reasons.push("Good production reliability"); }
      else if (sol.id === "decentralized-index") { score += 8; }
      else { score += 5; }
    }

    const pct = Math.round((score / maxScore) * 100);
    return { ...sol, score: pct, reasons };
  }).sort((a, b) => b.score - a.score);
}

const Bar = ({ value, max, color }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
    <div style={{ width: 80, height: 6, background: "rgba(128,128,128,0.15)", borderRadius: 3 }}>
      <div style={{ width: `${(value / max) * 100}%`, height: "100%", background: color, borderRadius: 3, transition: "width 0.4s ease" }} />
    </div>
    <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{value}/{max}</span>
  </div>
);

const SovereigntyLabel = ({ level }) => {
  const labels = { 5: "Full", 4: "High", 3: "Partial", 2: "Low", 1: "None" };
  const colors = { 5: "#16a34a", 4: "#0d9488", 3: "#7c3aed", 2: "#db2777", 1: "#dc2626" };
  return (
    <span style={{
      fontSize: 10, fontWeight: 600, letterSpacing: "0.05em",
      color: colors[level], textTransform: "uppercase",
      fontFamily: "var(--font-mono)",
    }}>
      {labels[level]}
    </span>
  );
};

export default function App() {
  const [answers, setAnswers] = useState({});
  const [currentQ, setCurrentQ] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const allAnswered = Object.keys(answers).length === QUESTIONS.length;

  useEffect(() => {
    if (allAnswered) {
      const t = setTimeout(() => setShowResults(true), 300);
      return () => clearTimeout(t);
    }
  }, [allAnswered]);

  const handleSelect = (qId, value) => {
    setAnswers((prev) => ({ ...prev, [qId]: value }));
    if (currentQ < QUESTIONS.length - 1) {
      setTimeout(() => setCurrentQ((c) => c + 1), 200);
    }
  };

  const reset = () => {
    setAnswers({});
    setCurrentQ(0);
    setShowResults(false);
    setExpandedId(null);
  };

  const results = allAnswered ? scoreSolutions(answers) : [];

  return (
    <div style={{
      minHeight: "100vh",
      fontFamily: "'IBM Plex Sans', 'Segoe UI', sans-serif",
      color: "var(--text-color, #1a1a2e)",
      background: "transparent",
      padding: "24px 16px",
      maxWidth: 640,
      margin: "0 auto",
      "--text-color": "#1a1a2e",
      "--text-muted": "#64748b",
      "--border": "rgba(100,116,139,0.2)",
      "--bg-card": "rgba(255,255,255,0.7)",
      "--bg-hover": "rgba(0,0,0,0.03)",
      "--font-mono": "'IBM Plex Mono', 'Fira Code', monospace",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
          Blockchain Query Architecture
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, lineHeight: 1.3 }}>
          Solution Selector
        </h1>
        <div style={{ width: 40, height: 3, background: "#2563eb", marginTop: 8, borderRadius: 2 }} />
      </div>

      {/* Progress */}
      <div style={{ display: "flex", gap: 4, marginBottom: 28 }}>
        {QUESTIONS.map((_, i) => (
          <div key={i} style={{
            flex: 1, height: 3, borderRadius: 2,
            background: i < Object.keys(answers).length ? "#2563eb" : "var(--border)",
            transition: "background 0.3s ease",
          }} />
        ))}
      </div>

      {!showResults ? (
        /* Questions */
        <div>
          {QUESTIONS.map((q, qi) => {
            if (qi > currentQ) return null;
            const isActive = qi === currentQ;
            const answered = answers[q.id];
            return (
              <div key={q.id} style={{
                marginBottom: 20,
                opacity: isActive ? 1 : 0.5,
                transition: "opacity 0.3s ease",
                pointerEvents: isActive ? "auto" : "none",
              }}>
                <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4 }}>
                  {qi + 1}/{QUESTIONS.length}
                </div>
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 10, lineHeight: 1.4 }}>
                  {q.question}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {q.options.map((opt) => {
                    const selected = answered === opt.value;
                    return (
                      <button key={opt.value} onClick={() => handleSelect(q.id, opt.value)} style={{
                        display: "flex", alignItems: "center", gap: 10,
                        padding: "10px 14px",
                        background: selected ? "rgba(37,99,235,0.08)" : "var(--bg-card)",
                        border: `1.5px solid ${selected ? "#2563eb" : "var(--border)"}`,
                        borderRadius: 8, cursor: "pointer",
                        transition: "all 0.15s ease",
                        textAlign: "left", fontSize: 13, lineHeight: 1.4,
                        color: "var(--text-color)",
                        fontFamily: "inherit",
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
        </div>
      ) : (
        /* Results */
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Ranked recommendations</div>
            <button onClick={reset} style={{
              fontSize: 11, fontFamily: "var(--font-mono)", color: "#2563eb",
              background: "none", border: "none", cursor: "pointer",
              textDecoration: "underline", textUnderlineOffset: 2,
            }}>Reset</button>
          </div>

          {results.map((sol, i) => {
            const expanded = expandedId === sol.id;
            const isTop = i === 0;
            return (
              <div key={sol.id} onClick={() => setExpandedId(expanded ? null : sol.id)} style={{
                marginBottom: 10,
                border: `1.5px solid ${isTop ? sol.color : "var(--border)"}`,
                borderRadius: 10,
                overflow: "hidden",
                cursor: "pointer",
                transition: "all 0.2s ease",
                background: isTop ? `${sol.color}08` : "var(--bg-card)",
              }}>
                {/* Header row */}
                <div style={{ padding: "12px 14px", display: "flex", alignItems: "center", gap: 12 }}>
                  {/* Score circle */}
                  <div style={{
                    width: 40, height: 40, borderRadius: "50%",
                    border: `2.5px solid ${sol.color}`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 13, fontWeight: 700, fontFamily: "var(--font-mono)",
                    color: sol.color, flexShrink: 0,
                  }}>
                    {sol.score}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{sol.name}</span>
                      <span style={{
                        fontSize: 10, fontFamily: "var(--font-mono)",
                        padding: "2px 6px", borderRadius: 4,
                        background: `${sol.color}15`, color: sol.color,
                        fontWeight: 500,
                      }}>{sol.tag}</span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      Layer {sol.layer} · Sovereignty: <SovereigntyLabel level={sol.sovereignty} />
                    </div>
                  </div>
                  <div style={{
                    fontSize: 16, color: "var(--text-muted)",
                    transform: expanded ? "rotate(180deg)" : "rotate(0)",
                    transition: "transform 0.2s ease",
                  }}>▾</div>
                </div>

                {/* Expanded detail */}
                {expanded && (
                  <div style={{ padding: "0 14px 14px", borderTop: "1px solid var(--border)" }}>
                    <p style={{ fontSize: 13, lineHeight: 1.6, margin: "12px 0 14px", color: "var(--text-color)" }}>
                      {sol.description}
                    </p>

                    <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      Why this score
                    </div>
                    <div style={{ marginBottom: 14 }}>
                      {sol.reasons.map((r, ri) => (
                        <div key={ri} style={{ fontSize: 12, color: "var(--text-color)", padding: "3px 0", display: "flex", gap: 6 }}>
                          <span style={{ color: sol.score >= 60 ? "#16a34a" : "#f59e0b" }}>
                            {sol.score >= 60 ? "+" : "–"}
                          </span>
                          {r}
                        </div>
                      ))}
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Query power</div>
                        <Bar value={sol.complexity} max={5} color={sol.color} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Setup effort</div>
                        <Bar value={sol.effort} max={5} color={sol.color} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Scalability</div>
                        <Bar value={sol.scalability} max={5} color={sol.color} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Sovereignty</div>
                        <Bar value={sol.sovereignty} max={5} color={sol.color} />
                      </div>
                    </div>

                    <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      Tools
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 12 }}>
                      {sol.tools.map((t) => (
                        <span key={t} style={{
                          fontSize: 11, fontFamily: "var(--font-mono)",
                          padding: "2px 8px", borderRadius: 4,
                          background: "rgba(0,0,0,0.04)", color: "var(--text-color)",
                        }}>{t}</span>
                      ))}
                    </div>

                    <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      Tradeoffs
                    </div>
                    {sol.tradeoffs.map((t, ti) => (
                      <div key={ti} style={{ fontSize: 12, color: "#b45309", padding: "2px 0", display: "flex", gap: 6 }}>
                        <span>⚠</span>{t}
                      </div>
                    ))}

                    <div style={{
                      fontSize: 12, color: "var(--text-muted)", fontStyle: "italic",
                      marginTop: 12, padding: "8px 10px",
                      background: "rgba(0,0,0,0.02)", borderRadius: 6,
                    }}>
                      Best for: {sol.fits}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Layered strategy note */}
          <div style={{
            marginTop: 20, padding: "14px 16px",
            border: "1.5px dashed var(--border)", borderRadius: 10,
            fontSize: 12, lineHeight: 1.6, color: "var(--text-muted)",
          }}>
            <span style={{ fontWeight: 600, color: "var(--text-color)" }}>Layered strategy reminder:</span>{" "}
            These solutions aren't mutually exclusive. The recommended approach is to start with direct state reads (Layer 1), add client-side event scanning where needed (Layer 2), and only introduce indexing infrastructure when your query requirements genuinely demand it.
          </div>
        </div>
      )}
    </div>
  );
}
