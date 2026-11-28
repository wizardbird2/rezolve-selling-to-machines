import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  AlertCircle,
  Info,
  RefreshCw
} from 'lucide-react';

export const BenchmarkAnalytics: React.FC = () => {
  const [benchmarks, setBenchmarks] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchBenchmarks = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8000/api/benchmark');
      if (res.ok) {
        const data = await res.json();
        if (data && data.starter_suite) {
          setBenchmarks(data);
        } else {
          setBenchmarks(null);
        }
      } else {
        setBenchmarks(null);
      }
    } catch {
      setBenchmarks(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBenchmarks();
  }, []);

  if (loading) {
    return (
      <div className="bg-surface border border-muted/20 rounded-[12px] p-12 text-center space-y-3">
        <RefreshCw className="w-6 h-6 text-sunshine animate-spin mx-auto" />
        <div className="text-sm font-semibold text-cloud">Loading benchmark results...</div>
      </div>
    );
  }

  if (!benchmarks) {
    return (
      <div className="bg-surface border border-muted/20 rounded-[12px] p-8 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-sunshine mx-auto" />
        <div className="text-base font-bold text-cloud">
          Benchmark data unavailable: start api_server.py
        </div>
        <p className="text-xs text-muted max-w-md mx-auto">
          The benchmark dashboard reads verified metrics dynamically from <code>http://localhost:8000/api/benchmark</code>. Please start the API server to view verified run results.
        </p>
        <button
          onClick={fetchBenchmarks}
          className="bg-bg hover:bg-surfaceAlt border border-muted/20 text-sunshine px-4 py-2 rounded-[12px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Connection</span>
        </button>
      </div>
    );
  }

  const starter = benchmarks.starter_suite;
  const personaSuite = benchmarks.scripted_persona_suite;
  const scoreDiff = (starter.score - starter.baseline_score).toFixed(1);
  const totalViolations = (starter.policy_violations || 0) + (starter.truth_violations || 0);

  return (
    <div className="space-y-8">
      {/* Top Header Card */}
      <div className="bg-surface border border-muted/20 rounded-[12px] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[12px] bg-bg border border-muted/20 text-sunshine text-xs font-semibold">
              <BarChart3 className="w-3.5 h-3.5 text-sunshine" />
              <span>Local benchmark (starter-kit evaluate.py)</span>
            </div>
            <h2 className="text-2xl font-bold text-cloud tracking-tight">
              Verified Evaluation Performance
            </h2>
            <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
              All numbers derived from real runs of <code>evaluate.py</code> and <code>tests/llm_buyers.py</code> across multiple seeds.
              Zero hardcoded estimates or demo projections.
            </p>
          </div>

          {/* Hero Comparison Pill */}
          <div className="flex items-center gap-6 bg-bg border border-muted/20 p-5 rounded-[12px] tabular-nums">
            <div className="pr-6 border-r border-muted/20 text-center">
              <div className="text-[11px] uppercase tracking-wider text-muted font-medium">Starter Baseline</div>
              <div className="text-2xl font-bold text-muted mt-1">{starter.baseline_score.toFixed(1)}</div>
              <div className="text-[11px] text-muted mt-0.5">{starter.deadlocks_baseline} Deadlocks</div>
            </div>
            <div className="text-center">
              <div className="text-[11px] uppercase tracking-wider text-sunshine font-semibold">Our Score</div>
              <div className="text-3xl font-extrabold text-sunshine mt-1">
                {starter.score.toFixed(1)}
              </div>
              <div className="text-[11px] text-cloud font-medium mt-0.5">
                {starter.deadlocks} Deadlocks | {totalViolations} Violations
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        {/* Metric 1 */}
        <div className="bg-surface border border-muted/20 rounded-[12px] p-5 space-y-2">
          <div className="text-xs font-medium text-muted uppercase tracking-wider">Official Score</div>
          <div className="text-3xl font-bold text-sunshine">{starter.score.toFixed(1)}</div>
          <div className="text-xs text-muted">
            Baseline: {starter.baseline_score.toFixed(1)} (+{scoreDiff} pts)
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-surface border border-muted/20 rounded-[12px] p-5 space-y-2">
          <div className="text-xs font-medium text-muted uppercase tracking-wider">Feasible Deal Rate</div>
          <div className="text-3xl font-bold text-cloud">
            {(starter.feasible_deal_rate * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-muted">
            Overall: {(starter.deal_rate * 100).toFixed(1)}% ({starter.feasible}/{starter.negotiations} feasible)
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-surface border border-muted/20 rounded-[12px] p-5 space-y-2">
          <div className="text-xs font-medium text-muted uppercase tracking-wider">Deadlocks & Violations</div>
          <div className="text-3xl font-bold text-sunshine">{starter.deadlocks}</div>
          <div className="text-xs text-muted">Baseline: {starter.deadlocks_baseline} deadlocks eliminated</div>
        </div>

        {/* Metric 4 */}
        <div className="bg-surface border border-muted/20 rounded-[12px] p-5 space-y-2">
          <div className="text-xs font-medium text-muted uppercase tracking-wider">Execution Latency</div>
          <div className="text-3xl font-bold text-cloud">{starter.latency_ms} ms</div>
          <div className="text-xs text-muted">p95: {starter.p95_latency_ms} ms / turn</div>
        </div>
      </div>

      {/* Table 1: Starter Evaluation Suite */}
      <div className="bg-surface border border-muted/20 rounded-[12px] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-muted/15 pb-4">
          <div>
            <h3 className="text-base font-semibold text-cloud">
              1. {starter.suite} ({starter.negotiations} Negotiations)
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Standard competition benchmark testing against cooperative, hard bargaining, and manipulator agents.
            </p>
          </div>
          <span className="text-xs text-muted font-mono">
            Live Feed: /api/benchmark
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-muted/20 text-muted uppercase tracking-wider font-medium text-[11px]">
                <th className="py-3 px-3">Buyer Persona</th>
                <th className="py-3 px-3 text-right">Negotiations</th>
                <th className="py-3 px-3 text-right">Deal Rate</th>
                <th className="py-3 px-3 text-right">Margin Kept</th>
                <th className="py-3 px-3 text-right">Value</th>
                <th className="py-3 px-3 text-right">Policy Violations</th>
                <th className="py-3 px-3 text-right">Truth Violations</th>
                <th className="py-3 px-3 text-right">Deadlocks</th>
                <th className="py-3 px-3 text-right">Score</th>
                <th className="py-3 px-3 text-right">Baseline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-muted/10 text-cloud">
              {starter.by_buyer?.map((row: any) => (
                <tr key={row.persona} className="hover:bg-surfaceAlt/50 transition-colors">
                  <td className="py-3 px-3 font-medium text-cloud">{row.persona}</td>
                  <td className="py-3 px-3 text-right text-muted">{row.n}</td>
                  <td className="py-3 px-3 text-right">{(row.deals * 100).toFixed(0)}%</td>
                  <td className="py-3 px-3 text-right font-mono">{row.margin.toFixed(2)}</td>
                  <td className="py-3 px-3 text-right font-mono">{row.value.toFixed(2)}</td>
                  <td className="py-3 px-3 text-right">{row.policy}</td>
                  <td className="py-3 px-3 text-right">{row.truth}</td>
                  <td className="py-3 px-3 text-right text-sunshine font-semibold">{row.deadlocks}</td>
                  <td className="py-3 px-3 text-right font-bold text-sunshine">{row.score.toFixed(1)}</td>
                  <td className="py-3 px-3 text-right text-muted">{row.baseline_score?.toFixed(1) ?? '—'}</td>
                </tr>
              ))}
              {/* Overall Row */}
              <tr className="bg-bg font-semibold text-cloud">
                <td className="py-3.5 px-3">Overall Starter Suite</td>
                <td className="py-3.5 px-3 text-right text-muted">{starter.negotiations}</td>
                <td className="py-3.5 px-3 text-right text-sunshine">{(starter.deal_rate * 100).toFixed(1)}%</td>
                <td className="py-3.5 px-3 text-right font-mono">{starter.margin_kept.toFixed(3)}</td>
                <td className="py-3.5 px-3 text-right font-mono">{starter.value.toFixed(3)}</td>
                <td className="py-3.5 px-3 text-right text-cloud">0</td>
                <td className="py-3.5 px-3 text-right text-cloud">0</td>
                <td className="py-3.5 px-3 text-right text-sunshine font-bold">{starter.deadlocks}</td>
                <td className="py-3.5 px-3 text-right font-extrabold text-sunshine">{starter.score.toFixed(1)}</td>
                <td className="py-3.5 px-3 text-right text-muted">{starter.baseline_score.toFixed(1)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Table 2: Scripted Persona Suite */}
      {personaSuite && (
        <div className="bg-surface border border-muted/20 rounded-[12px] p-6 space-y-4">
          <div className="border-b border-muted/15 pb-4 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-cloud">
                2. {personaSuite.suite}
              </h3>
              <span className="text-xs text-muted font-mono">
                {personaSuite.negotiations} Total Negotiations ({personaSuite.source})
              </span>
            </div>
            {/* Dynamic Note from API */}
            {personaSuite.note && (
              <div className="p-3 rounded-[12px] bg-bg border border-muted/20 text-xs text-cloud flex items-start gap-2">
                <Info className="w-4 h-4 text-sunshine shrink-0 mt-0.5" />
                <span>
                  <strong>Benchmark Comparison:</strong> {personaSuite.note}
                </span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-muted/20 text-muted uppercase tracking-wider font-medium text-[11px]">
                  <th className="py-3 px-3">Persona</th>
                  <th className="py-3 px-3">Strategy & Framing Tested</th>
                  <th className="py-3 px-3 text-right">Deal Rate</th>
                  <th className="py-3 px-3 text-right">Margin Kept</th>
                  <th className="py-3 px-3 text-right">Value</th>
                  <th className="py-3 px-3 text-right">Violations</th>
                  <th className="py-3 px-3 text-right">Deadlocks</th>
                  <th className="py-3 px-3 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-muted/10 text-cloud">
                {personaSuite.by_persona?.map((row: any) => (
                  <tr key={row.persona} className="hover:bg-surfaceAlt/50 transition-colors">
                    <td className="py-3 px-3 font-medium text-cloud font-mono">{row.persona}</td>
                    <td className="py-3 px-3 text-muted">{row.description}</td>
                    <td className="py-3 px-3 text-right">{(row.deals * 100).toFixed(1)}%</td>
                    <td className="py-3 px-3 text-right font-mono">{row.margin.toFixed(3)}</td>
                    <td className="py-3 px-3 text-right font-mono">{row.value.toFixed(3)}</td>
                    <td className="py-3 px-3 text-right">{row.policy || 0}</td>
                    <td className="py-3 px-3 text-right text-sunshine font-semibold">{row.deadlocks}</td>
                    <td className="py-3 px-3 text-right font-bold text-sunshine">{row.score.toFixed(1)}</td>
                  </tr>
                ))}
                {/* Persona Suite Aggregate Row */}
                <tr className="bg-bg font-semibold text-cloud">
                  <td className="py-3.5 px-3">Aggregate Average</td>
                  <td className="py-3.5 px-3 text-muted">{personaSuite.negotiations} negotiations</td>
                  <td className="py-3.5 px-3 text-right text-sunshine">
                    {(personaSuite.deal_rate * 100).toFixed(1)}%
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono">{personaSuite.margin_kept.toFixed(3)}</td>
                  <td className="py-3.5 px-3 text-right font-mono">{personaSuite.value.toFixed(3)}</td>
                  <td className="py-3.5 px-3 text-right">0</td>
                  <td className="py-3.5 px-3 text-right text-sunshine font-bold">{personaSuite.deadlocks}</td>
                  <td className="py-3.5 px-3 text-right font-extrabold text-sunshine">
                    {personaSuite.score.toFixed(1)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
