"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Editor from "@monaco-editor/react";

const DEFAULT_CODE = `# Elo rating implementation on synthetic data
# This script generates synthetic match results among players, updates Elo ratings,
# and prints standings and a simple accuracy check.

from dataclasses import dataclass
import math
import random

random.seed(42)

@dataclass
class Match:
    player_a: str
    player_b: str
    winner: str  # either player_a or player_b


def expected_score(r_a: float, r_b: float) -> float:
    return 1.0 / (1.0 + 10 ** ((r_b - r_a) / 400.0))


def update_elo(rating: float, expected: float, actual: float, k: float = 32.0) -> float:
    return rating + k * (actual - expected)


def simulate_synthetic_matches(players, true_strength, num_rounds=200):
    matches = []
    ids = list(players)
    for _ in range(num_rounds):
        a, b = random.sample(ids, 2)
        # Probability that a beats b according to true underlying skill
        p_a = 1.0 / (1.0 + math.exp(-(true_strength[a] - true_strength[b]) / 200.0))
        winner = a if random.random() < p_a else b
        matches.append(Match(a, b, winner))
    return matches


def run_elo():
    players = ["Alice", "Bob", "Carol", "Dave", "Eve"]
    # Underlying latent strengths (higher = better). Not visible to the Elo system.
    true_strength = {
        "Alice": 1700,
        "Bob": 1550,
        "Carol": 1850,
        "Dave": 1500,
        "Eve": 1750,
    }

    # Initialize everyone at 1500
    ratings = {p: 1500.0 for p in players}

    matches = simulate_synthetic_matches(players, true_strength, num_rounds=400)

    for m in matches:
        r_a = ratings[m.player_a]
        r_b = ratings[m.player_b]
        e_a = expected_score(r_a, r_b)
        e_b = 1.0 - e_a
        actual_a = 1.0 if m.winner == m.player_a else 0.0
        actual_b = 1.0 - actual_a
        ratings[m.player_a] = update_elo(r_a, e_a, actual_a)
        ratings[m.player_b] = update_elo(r_b, e_b, actual_b)

    # Print standings
    print("Final Elo ratings (higher is better):")
    for name, r in sorted(ratings.items(), key=lambda kv: kv[1], reverse=True):
        print(f"  {name:>5}: {r:.1f}")

    # Quick sanity check: compare ordering to true_strength
    predicted = [n for n, _ in sorted(ratings.items(), key=lambda kv: kv[1], reverse=True)]
    ground_truth = [n for n, _ in sorted(true_strength.items(), key=lambda kv: kv[1], reverse=True)]
    # Score = fraction of correctly ordered adjacent pairs
    correct_pairs = 0
    total_pairs = 0
    for i in range(len(predicted)):
        for j in range(i + 1, len(predicted)):
            total_pairs += 1
            if ground_truth.index(predicted[i]) < ground_truth.index(predicted[j]):
                correct_pairs += 1
    print(f"Rank correlation (pairwise): {correct_pairs/total_pairs:.2%}")


if __name__ == "__main__":
    run_elo()
`;

export default function EditorRunner() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [output, setOutput] = useState("");
  const [status, setStatus] = useState("Loading Python runtime...");
  const pyodideRef = useRef(null);
  const [editorReady, setEditorReady] = useState(false);

  // Load Pyodide from CDN once on mount
  useEffect(() => {
    let cancelled = false;

    async function loadPy() {
      try {
        // Inject script tag if not present
        if (typeof globalThis.loadPyodide === "undefined") {
          await new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = "https://cdn.jsdelivr.net/pyodide/v0.26.2/full/pyodide.js";
            s.async = true;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
          });
        }
        const py = await globalThis.loadPyodide({
          indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.2/full",
        });
        if (cancelled) return;
        // Hook stdout/stderr to capture prints
        py.setStdout({
          batched: (s) => setOutput((prev) => prev + s),
        });
        py.setStderr({
          batched: (s) => setOutput((prev) => prev + s),
        });
        pyodideRef.current = py;
        setStatus("Ready");
      } catch (err) {
        console.error(err);
        setStatus("Failed to load Python runtime");
      }
    }

    loadPy();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRun = async () => {
    const py = pyodideRef.current;
    if (!py) return;
    setOutput("");
    setStatus("Running...");
    try {
      // Run asynchronously to avoid UI blocking
      if (py.runPythonAsync) {
        await py.runPythonAsync(code);
      } else {
        py.runPython(code);
      }
      setStatus("Done");
    } catch (e) {
      setStatus("Error");
      setOutput((prev) => prev + "\n" + String(e));
    }
  };

  return (
    <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, minHeight: 500 }}>
      <div style={{ display: 'flex', flexDirection: 'column', borderRadius: 8, overflow: 'hidden', border: '1px solid #2a2f45' }}>
        <div style={{ padding: '8px 12px', background: '#12172b', color: '#cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>Python Editor</span>
          <span style={{ fontSize: 12, color: '#9aa0a6' }}>{status}</span>
        </div>
        <div style={{ height: 480 }}>
          <Editor
            height="100%"
            defaultLanguage="python"
            theme="vs-dark"
            value={code}
            onChange={(v) => setCode(v ?? "")}
            options={{ fontSize: 14, minimap: { enabled: false }, scrollBeyondLastLine: false }}
            onMount={() => setEditorReady(true)}
          />
        </div>
        <div style={{ padding: 8, background: '#0f1426', borderTop: '1px solid #222844', display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={handleRun} disabled={!pyodideRef.current} style={{ background: '#3b82f6', color: 'white', border: 'none', padding: '8px 12px', borderRadius: 6, cursor: pyodideRef.current ? 'pointer' : 'not-allowed' }}>
            Run ?
          </button>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', borderRadius: 8, overflow: 'hidden', border: '1px solid #2a2f45' }}>
        <div style={{ padding: '8px 12px', background: '#12172b', color: '#cbd5e1' }}>Output</div>
        <pre style={{ margin: 0, padding: 12, background: '#0f1426', color: '#e5e7eb', whiteSpace: 'pre-wrap', wordBreak: 'break-word', flex: 1, overflow: 'auto' }}>
{output || 'Output will appear here...'}
        </pre>
      </div>
    </section>
  );
}
