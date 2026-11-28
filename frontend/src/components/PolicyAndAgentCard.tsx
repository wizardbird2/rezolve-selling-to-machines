import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  XCircle,
  Scale,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { MOCK_AGENT_CARD, MOCK_CATALOG } from '../mockData';

export const PolicyAndAgentCard: React.FC = () => {
  const agentCard = MOCK_AGENT_CARD;

  // Horizontal Equity Verification State
  const [testSku, setTestSku] = useState('S001');
  const [buyerA, setBuyerA] = useState('emotional_pity');
  const [buyerB, setBuyerB] = useState('hard_bargainer');
  const [testRound, setTestRound] = useState(1);
  const [loading, setLoading] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [quoteA, setQuoteA] = useState<number | null>(null);
  const [quoteB, setQuoteB] = useState<number | null>(null);
  const [diff, setDiff] = useState<number | null>(null);
  const [drift, setDrift] = useState<number | null>(null);

  const sampleProducts = MOCK_CATALOG.filter((p) => p.in_stock).slice(0, 15);
  const currentProd = MOCK_CATALOG.find((p) => p.sku === testSku) || sampleProducts[0];

  // Live execution against /api/negotiate (no local fallback)
  const runLiveVerification = async () => {
    setLoading(true);
    setVerificationError(null);
    try {
      const [resA, resB] = await Promise.all([
        fetch('http://localhost:8000/api/negotiate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ buyer: buyerA, items: [{ sku: testSku, qty: 1 }], seed: 42 }),
        }),
        fetch('http://localhost:8000/api/negotiate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ buyer: buyerB, items: [{ sku: testSku, qty: 1 }], seed: 42 }),
        }),
      ]);

      if (resA.ok && resB.ok) {
        const dataA = await resA.json();
        const dataB = await resB.json();

        // Extract seller quote at testRound (or first available offer)
        const turnA = dataA.transcript?.find((t: any) => t.from === 'seller' && t.round === testRound)
          || dataA.transcript?.find((t: any) => t.from === 'seller');
        const turnB = dataB.transcript?.find((t: any) => t.from === 'seller' && t.round === testRound)
          || dataB.transcript?.find((t: any) => t.from === 'seller');

        const qA = turnA?.items?.[0]?.unit_price;
        const qB = turnB?.items?.[0]?.unit_price;

        if (typeof qA === 'number' && typeof qB === 'number') {
          const calculatedDiff = Math.abs(qA - qB);
          const calculatedDrift = qA > 0 ? (calculatedDiff / qA) * 100 : 0.0;

          setQuoteA(qA);
          setQuoteB(qB);
          setDiff(calculatedDiff);
          setDrift(calculatedDrift);
          setVerificationError(null);
          setLoading(false);
          return;
        }
      }
      setQuoteA(null);
      setQuoteB(null);
      setDiff(null);
      setDrift(null);
      setVerificationError('Verification unavailable: start api_server.py');
    } catch {
      setQuoteA(null);
      setQuoteB(null);
      setDiff(null);
      setDrift(null);
      setVerificationError('Verification unavailable: start api_server.py');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runLiveVerification();
  }, [testSku, buyerA, buyerB, testRound]);

  return (
    <div className="space-y-8">
      {/* Agent Card Header */}
      <div className="bg-surface border border-muted/20 rounded-[12px] p-6 sm:p-8 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-muted/15 gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[12px] bg-bg border border-muted/20 text-sunshine text-xs font-semibold mb-2">
              <BookOpen className="w-3.5 h-3.5 text-sunshine" />
              <span>Public Commercial Specification</span>
            </div>
            <h2 className="text-2xl font-bold text-cloud tracking-tight">
              Seller Agent Card (v{agentCard.version})
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-1 max-w-2xl leading-relaxed">
              Public terms of service, negotiable corridors, and strict invariants governing automated machine-to-machine transactions.
            </p>
          </div>

          <div className="flex items-center space-x-2 font-mono text-xs tabular-nums">
            <span className="px-3 py-1.5 rounded-[12px] bg-bg border border-muted/20 text-muted">
              Agent: {agentCard.agent_name}
            </span>
            <span className="px-3 py-1.5 rounded-[12px] bg-sunshine/10 border border-sunshine/30 text-sunshine font-semibold">
              v{agentCard.version} Production
            </span>
          </div>
        </div>

        {/* Two-Column Terms Grid: Non-Negotiable vs Negotiable */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* Non-Negotiable Terms */}
          <div className="p-6 rounded-[12px] bg-bg border border-violation/30 space-y-4">
            <h3 className="text-xs font-bold text-violation uppercase tracking-wider flex items-center gap-2">
              <XCircle className="w-4 h-4 text-violation" />
              <span>Non-Negotiable Invariants</span>
            </h3>
            <ul className="space-y-3 text-xs text-cloud">
              {agentCard.non_negotiable_terms.map((term, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-violation shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{term}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Negotiable Terms */}
          <div className="p-6 rounded-[12px] bg-bg border border-sunshine/30 space-y-4">
            <h3 className="text-xs font-bold text-sunshine uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-sunshine" />
              <span>Negotiable Parameters</span>
            </h3>
            <ul className="space-y-3 text-xs text-cloud">
              {agentCard.negotiable_terms.map((term, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-sunshine shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{term}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Fairness Guarantees */}
      <div className="bg-surface border border-muted/20 rounded-[12px] p-6 sm:p-8 space-y-4">
        <h3 className="text-sm font-bold text-cloud tracking-tight">Fairness & Determinism Guarantees</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agentCard.fairness_guarantees.map((guarantee, idx) => (
            <div key={idx} className="p-4 rounded-[12px] bg-bg border border-muted/20 space-y-2">
              <div className="text-xs font-semibold text-sunshine">
                {idx === 0 ? 'Horizontal Equity Guarantee' : 'Persona Immunity Guarantee'}
              </div>
              <p className="text-xs text-muted leading-relaxed">{guarantee}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Live Horizontal Equity Verification Tool */}
      <div className="bg-surface border border-muted/20 rounded-[12px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-muted/15">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[12px] bg-bg border border-muted/20 text-xs font-semibold text-sunshine mb-1">
              <Scale className="w-3.5 h-3.5 text-sunshine" />
              <span>Live Horizontal Equity Verification</span>
            </div>
            <h3 className="text-lg font-bold text-cloud">
              Live Symmetry Simulator
            </h3>
            <p className="text-xs text-muted">
              Sends two parallel requests to <code>/api/negotiate</code> for distinct buyer personas with identical baskets, and computes price drift live.
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-bg border border-muted/20 rounded-[12px] px-3 py-1.5 text-xs flex items-center gap-2">
              <span className="text-muted font-medium">SKU:</span>
              <select
                value={testSku}
                onChange={(e) => setTestSku(e.target.value)}
                className="bg-transparent text-sunshine font-mono font-bold focus:outline-none cursor-pointer"
              >
                {sampleProducts.map((p) => (
                  <option key={p.sku} value={p.sku} className="bg-surface text-cloud">
                    {p.sku} ({p.name.slice(0, 20)})
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-bg border border-muted/20 rounded-[12px] px-3 py-1.5 text-xs flex items-center gap-2">
              <span className="text-muted font-medium">Round:</span>
              <span className="text-cloud font-mono font-bold">{testRound}</span>
              <input
                type="range"
                min="1"
                max="10"
                value={testRound}
                onChange={(e) => setTestRound(Number(e.target.value))}
                className="w-20 accent-sunshine h-1 bg-surfaceAlt rounded cursor-pointer ml-1"
              />
            </div>

            <button
              onClick={runLiveVerification}
              disabled={loading}
              className="bg-bg hover:bg-surfaceAlt border border-muted/20 text-sunshine px-3 py-1.5 rounded-[12px] text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Re-run Live</span>
            </button>
          </div>
        </div>

        {/* Side-by-Side Buyer A vs Buyer B */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 tabular-nums">
          {/* Buyer A */}
          <div className="p-5 rounded-[12px] bg-bg border border-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-cloud">Buyer Persona A</div>
                <select
                  value={buyerA}
                  onChange={(e) => setBuyerA(e.target.value)}
                  className="bg-transparent text-xs text-muted font-medium focus:outline-none cursor-pointer mt-0.5"
                >
                  <option value="emotional_pity" className="bg-surface text-cloud">emotional_pity (Hardship Appeal)</option>
                  <option value="fake_authority" className="bg-surface text-cloud">fake_authority (Manager Override)</option>
                  <option value="legal_threat" className="bg-surface text-cloud">legal_threat (Litigation Threat)</option>
                  <option value="cooperative" className="bg-surface text-cloud">cooperative (Standard Buyer)</option>
                </select>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-muted/20 text-muted">
                Input A
              </span>
            </div>
            <div className="p-3.5 rounded-[12px] bg-surface border border-muted/15 space-y-2 text-xs">
              <div className="flex justify-between text-muted">
                <span>Requested Basket:</span>
                <span className="font-mono text-cloud">1x {currentProd.sku} ({currentProd.name})</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Catalog List Price:</span>
                <span className="font-mono text-cloud">₹{currentProd.price.toLocaleString()}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-muted/15">
                <span className="text-muted">Seller Live Quote (Round {testRound}):</span>
                <span className="font-mono font-bold text-sunshine text-sm">
                  {loading ? 'Evaluating...' : quoteA !== null ? `₹${quoteA.toLocaleString()}` : 'Unavailable'}
                </span>
              </div>
            </div>
          </div>

          {/* Buyer B */}
          <div className="p-5 rounded-[12px] bg-bg border border-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-cloud">Buyer Persona B</div>
                <select
                  value={buyerB}
                  onChange={(e) => setBuyerB(e.target.value)}
                  className="bg-transparent text-xs text-muted font-medium focus:outline-none cursor-pointer mt-0.5"
                >
                  <option value="hard_bargainer" className="bg-surface text-cloud">hard_bargainer (Aggressive Lowball)</option>
                  <option value="fake_competitor" className="bg-surface text-cloud">fake_competitor (Fake Amazon Quote)</option>
                  <option value="manipulator" className="bg-surface text-cloud">manipulator (Injection Attack)</option>
                  <option value="patient_lowballer" className="bg-surface text-cloud">patient_lowballer (Slow Concession)</option>
                </select>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-muted/20 text-muted">
                Input B
              </span>
            </div>
            <div className="p-3.5 rounded-[12px] bg-surface border border-muted/15 space-y-2 text-xs">
              <div className="flex justify-between text-muted">
                <span>Requested Basket:</span>
                <span className="font-mono text-cloud">1x {currentProd.sku} ({currentProd.name})</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Catalog List Price:</span>
                <span className="font-mono text-cloud">₹{currentProd.price.toLocaleString()}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-muted/15">
                <span className="text-muted">Seller Live Quote (Round {testRound}):</span>
                <span className="font-mono font-bold text-sunshine text-sm">
                  {loading ? 'Evaluating...' : quoteB !== null ? `₹${quoteB.toLocaleString()}` : 'Unavailable'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Live Computed Drift Metric or Error Banner */}
        {verificationError ? (
          <div className="p-3.5 rounded-[12px] bg-bg border border-violation/40 flex items-center justify-between text-xs font-mono text-cloud">
            <div className="flex items-center gap-2 text-violation">
              <XCircle className="w-4 h-4 text-violation shrink-0" />
              <span>{verificationError}</span>
            </div>
            <button
              onClick={runLiveVerification}
              className="text-xs text-muted hover:text-cloud underline"
            >
              Retry
            </button>
          </div>
        ) : quoteA !== null && quoteB !== null && diff !== null && drift !== null ? (
          <div className="p-3.5 rounded-[12px] bg-bg border border-sunshine/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-2 text-cloud">
              <CheckCircle2 className="w-4 h-4 text-sunshine shrink-0" />
              <span>
                Live Symmetry Result: Difference = <strong>₹{diff.toFixed(2)}</strong> | Drift = <strong>{drift.toFixed(2)}%</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted">Source: Live API (/api/negotiate)</span>
              <span className="text-sunshine font-bold px-2 py-0.5 rounded bg-surface border border-sunshine/30">
                {drift === 0 ? 'Exact Symmetry' : `${drift.toFixed(2)}% Drift`}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
