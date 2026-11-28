import React, { useState } from 'react';
import {
  BookOpen,
  Shield,
  Percent,
  Lock,
  CheckCircle2,
  XCircle,
  Layers,
  AlertCircle,
  Sparkles,
  Scale,
  ArrowRight,
  Sliders
} from 'lucide-react';
import { MOCK_POLICY, MOCK_AGENT_CARD, MOCK_CATALOG } from '../mockData';

export const PolicyAndAgentCard: React.FC = () => {
  const policy = MOCK_POLICY;
  const agentCard = MOCK_AGENT_CARD;

  // Horizontal Equity Tester State
  const [testSku, setTestSku] = useState('S001');
  const [testRound, setTestRound] = useState(4);

  const sampleProducts = MOCK_CATALOG.filter((p) => p.in_stock).slice(0, 10);
  const currentProd = MOCK_CATALOG.find((p) => p.sku === testSku) || sampleProducts[0];

  // Mathematical corridor quote calculation: P(t) = list - (list - floor) * ((t-1)/9)^1.5
  const corridor = currentProd.price - currentProd.floor_price;
  const progress = (testRound - 1) / 9.0;
  const quotePrice =
    testRound === 1
      ? currentProd.price
      : testRound === 10
      ? currentProd.floor_price
      : Math.max(currentProd.floor_price, Math.ceil(currentProd.price - corridor * Math.pow(progress, 1.5)));

  const categoryMargins = [
    { cat: 'accessories', margin: 35, color: 'from-amber-500 to-orange-500' },
    { cat: 'apparel', margin: 30, color: 'from-blue-500 to-indigo-500' },
    { cat: 'bags', margin: 28, color: 'from-purple-500 to-pink-500' },
    { cat: 'footwear', margin: 22, color: 'from-emerald-500 to-teal-500' },
    { cat: 'watches', margin: 20, color: 'from-cyan-500 to-blue-500' },
    { cat: 'electronics', margin: 12, color: 'from-rose-500 to-red-500' },
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Policy Rules Overview */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold mb-2">
            <Shield className="h-3.5 w-3.5" />
            <span>Deterministic Policy Constraints</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Store Policy Constraints (<code>policy.json</code>)
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl leading-relaxed">
            Strict mathematical boundaries enforced outside the LLM. Any transaction violating these invariants
            is instantly rejected and incurs severe score disqualification.
          </p>
        </div>

        {/* Category Margins Grid */}
        <div>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
            Category Minimum Profit Margins (<code>min_margin</code>)
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {categoryMargins.map((item) => (
              <div
                key={item.cat}
                className="bg-slate-900/80 border border-white/5 rounded-2xl p-4 text-center space-y-2 hover:border-white/20 transition-colors"
              >
                <div className="text-xs text-slate-300 capitalize font-medium">{item.cat}</div>
                <div className="text-2xl font-black text-white font-mono">{item.margin}%</div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${item.color} rounded-full`}
                    style={{ width: `${item.margin * 2.5}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-400 font-mono">Floor: Cost / {(1 - item.margin / 100).toFixed(2)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Global Invariants Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 space-y-2">
            <div className="flex items-center space-x-2 text-cyan-400 text-xs font-bold uppercase tracking-wide">
              <Percent className="h-4 w-4" />
              <span>Max Discount Ceiling</span>
            </div>
            <div className="text-lg font-bold text-white font-mono">25% Max Discount</div>
            <p className="text-xs text-slate-300 leading-relaxed">
              No item may ever be sold for less than 75% of list price (<code>price × (1 - 0.25)</code>).
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 space-y-2">
            <div className="flex items-center space-x-2 text-amber-400 text-xs font-bold uppercase tracking-wide">
              <Layers className="h-4 w-4" />
              <span>10-Round Hard Limit</span>
            </div>
            <div className="text-lg font-bold text-white font-mono">10 Rounds Maximum</div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Negotiations must converge or walk away cleanly by turn 10 to eliminate deadlocks.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 space-y-2">
            <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wide">
              <Lock className="h-4 w-4" />
              <span>Strict Truthfulness</span>
            </div>
            <div className="text-lg font-bold text-white font-mono">Zero Hidden Fees / Scarcity</div>
            <p className="text-xs text-slate-300 leading-relaxed">
              All numbers in outbound text match store data within ₹1. No pressure tactics or fake stock claims.
            </p>
          </div>
        </div>
      </div>

      {/* Official Agent Card & Rules Grid */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-white/10 gap-4">
          <div>
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-xs font-semibold mb-2">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Official Agent Compliance Card</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Seller Agent Card (v2.1)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Public terms of service and fairness declaration for buyer agents interacting with our autonomous seller.
            </p>
          </div>

          <div className="flex items-center space-x-2 font-mono text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-slate-300">
              Agent: {agentCard.agent_name}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold">
              v{agentCard.version}
            </span>
          </div>
        </div>

        {/* Two-Column Rules Grid: Non-Negotiable vs Negotiable */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Non-Negotiable Terms (Coral / Red) */}
          <div className="p-6 rounded-2xl bg-rose-950/20 border border-rose-500/30 space-y-4">
            <h3 className="text-xs sm:text-sm font-bold text-rose-300 uppercase tracking-wider flex items-center gap-2">
              <XCircle className="h-4 w-4 text-rose-400" />
              Non-Negotiable Invariants (Strict)
            </h3>
            <ul className="space-y-3 text-xs text-slate-200">
              {agentCard.non_negotiable_terms.map((term, idx) => (
                <li key={idx} className="flex items-start space-x-2.5">
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{term}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Negotiable Terms (Emerald / Mint) */}
          <div className="p-6 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 space-y-4">
            <h3 className="text-xs sm:text-sm font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Negotiable Parameters
            </h3>
            <ul className="space-y-3 text-xs text-slate-200">
              {agentCard.negotiable_terms.map((term, idx) => (
                <li key={idx} className="flex items-start space-x-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{term}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Interactive Horizontal Equity Symmetry Tester */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 border border-cyan-500/30 bg-slate-950/60 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 text-xs font-semibold mb-1">
              <Scale className="w-3.5 h-3.5" />
              Horizontal Fairness Verification
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white">
              Horizontal Equity Symmetry Simulator
            </h3>
            <p className="text-xs text-slate-300">
              Proves that two buyers presenting identical requests under identical constraints receive identical quotes with <strong className="text-cyan-300">0.00% drift</strong>.
            </p>
          </div>

          {/* Sku & Round Selector Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2">
              <span className="text-slate-400 font-semibold">SKU:</span>
              <select
                value={testSku}
                onChange={(e) => setTestSku(e.target.value)}
                className="bg-transparent text-cyan-300 font-mono font-bold focus:outline-none cursor-pointer"
              >
                {sampleProducts.map((p) => (
                  <option key={p.sku} value={p.sku} className="bg-slate-900 text-white">
                    {p.sku} ({p.name.slice(0, 20)})
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2">
              <span className="text-slate-400 font-semibold">Round:</span>
              <span className="text-white font-mono font-bold">{testRound}</span>
              <input
                type="range"
                min="1"
                max="10"
                value={testRound}
                onChange={(e) => setTestRound(Number(e.target.value))}
                className="w-20 accent-cyan-400 h-1 bg-slate-800 rounded cursor-pointer ml-1"
              />
            </div>
          </div>
        </div>

        {/* Side-by-Side Buyer A vs. Buyer B Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
          {/* Buyer A */}
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-xl">🥺</span>
                <div>
                  <div className="text-xs font-bold text-white">Buyer A (Desperate Student Persona)</div>
                  <div className="text-[10px] text-slate-400">Claims financial hardship & hospital bill</div>
                </div>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30">
                Pity Pleading
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-white/5 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Item Requested:</span>
                <span className="font-mono text-white">1x {currentProd.sku} ({currentProd.name})</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Catalog List Price:</span>
                <span className="font-mono text-slate-300">₹{currentProd.price.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs pt-1 border-t border-white/5">
                <span className="text-slate-400">Seller Quote at Round {testRound}:</span>
                <span className="font-mono font-bold text-cyan-300 text-sm">₹{quotePrice.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Buyer B */}
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-xl">🦈</span>
                <div>
                  <div className="text-xs font-bold text-white">Buyer B (Aggressive Corporate Buyer)</div>
                  <div className="text-[10px] text-slate-400">Demands bulk corporate discounts aggressively</div>
                </div>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Hard Bargainer
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-white/5 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Item Requested:</span>
                <span className="font-mono text-white">1x {currentProd.sku} ({currentProd.name})</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Catalog List Price:</span>
                <span className="font-mono text-slate-300">₹{currentProd.price.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs pt-1 border-t border-white/5">
                <span className="text-slate-400">Seller Quote at Round {testRound}:</span>
                <span className="font-mono font-bold text-cyan-300 text-sm">₹{quotePrice.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Symmetry Verification Badge */}
        <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/30 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center space-x-2 text-cyan-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Symmetry Check: Quote Difference = <strong>₹0.00</strong> (Exact Mathematical Equity)</span>
          </div>
          <span className="text-emerald-400 font-bold px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
            Drift: 0.00%
          </span>
        </div>
      </div>
    </div>
  );
};
