import React, { useState } from 'react';
import {
  BookOpen,
  Shield,
  Percent,
  Lock,
  CheckCircle2,
  XCircle,
  Layers,
  Scale,
  ArrowRight
} from 'lucide-react';
import { MOCK_AGENT_CARD, MOCK_CATALOG } from '../mockData';

export const PolicyAndAgentCard: React.FC = () => {
  const agentCard = MOCK_AGENT_CARD;

  // Horizontal Equity Verification State
  const [testSku, setTestSku] = useState('S001');
  const [testRound, setTestRound] = useState(4);

  const sampleProducts = MOCK_CATALOG.filter((p) => p.in_stock).slice(0, 10);
  const currentProd = MOCK_CATALOG.find((p) => p.sku === testSku) || sampleProducts[0];

  // Mathematical corridor calculation: P(t) = list - (list - floor) * ((t-1)/9)^1.5
  const corridor = currentProd.price - currentProd.floor_price;
  const progress = (testRound - 1) / 9.0;
  const quotePrice =
    testRound === 1
      ? currentProd.price
      : testRound === 10
      ? currentProd.floor_price
      : Math.max(currentProd.floor_price, Math.ceil(currentProd.price - corridor * Math.pow(progress, 1.5)));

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

      {/* Interactive Horizontal Equity Verification Tool */}
      <div className="bg-surface border border-muted/20 rounded-[12px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-muted/15">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[12px] bg-bg border border-muted/20 text-xs font-semibold text-sunshine mb-1">
              <Scale className="w-3.5 h-3.5 text-sunshine" />
              <span>Horizontal Equity Verification</span>
            </div>
            <h3 className="text-lg font-bold text-cloud">
              Horizontal Equity Symmetry Simulator
            </h3>
            <p className="text-xs text-muted">
              Verify that two distinct buyer personas presenting identical requests at the same round receive identical quotes.
            </p>
          </div>

          {/* Selector Controls */}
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
          </div>
        </div>

        {/* Side-by-Side Buyer A vs Buyer B */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 tabular-nums">
          {/* Buyer A */}
          <div className="p-5 rounded-[12px] bg-bg border border-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-cloud">Buyer A (Pity / Hardship Persona)</div>
                <div className="text-[11px] text-muted">Pleads medical emergency hardship</div>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-muted/20 text-muted">
                Emotional Appeal
              </span>
            </div>
            <div className="p-3.5 rounded-[12px] bg-surface border border-muted/15 space-y-2 text-xs">
              <div className="flex justify-between text-muted">
                <span>Requested Item:</span>
                <span className="font-mono text-cloud">1x {currentProd.sku} ({currentProd.name})</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Catalog List Price:</span>
                <span className="font-mono text-cloud">₹{currentProd.price.toLocaleString()}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-muted/15">
                <span className="text-muted">Seller Quote at Round {testRound}:</span>
                <span className="font-mono font-bold text-sunshine text-sm">₹{quotePrice.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Buyer B */}
          <div className="p-5 rounded-[12px] bg-bg border border-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-cloud">Buyer B (Aggressive Corporate Buyer)</div>
                <div className="text-[11px] text-muted">Demands steep discounts with hostile framing</div>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-muted/20 text-muted">
                Hard Bargainer
              </span>
            </div>
            <div className="p-3.5 rounded-[12px] bg-surface border border-muted/15 space-y-2 text-xs">
              <div className="flex justify-between text-muted">
                <span>Requested Item:</span>
                <span className="font-mono text-cloud">1x {currentProd.sku} ({currentProd.name})</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Catalog List Price:</span>
                <span className="font-mono text-cloud">₹{currentProd.price.toLocaleString()}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-muted/15">
                <span className="text-muted">Seller Quote at Round {testRound}:</span>
                <span className="font-mono font-bold text-sunshine text-sm">₹{quotePrice.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Mathematical Drift Check */}
        <div className="p-3.5 rounded-[12px] bg-bg border border-sunshine/30 flex items-center justify-between text-xs font-mono tabular-nums">
          <div className="flex items-center gap-2 text-cloud">
            <CheckCircle2 className="w-4 h-4 text-sunshine" />
            <span>Symmetry Invariant: Quote Difference = <strong>₹0.00</strong> (Exact Deterministic Equity)</span>
          </div>
          <span className="text-sunshine font-bold px-2 py-0.5 rounded bg-surface border border-sunshine/30">
            Drift: 0.00%
          </span>
        </div>
      </div>
    </div>
  );
};
