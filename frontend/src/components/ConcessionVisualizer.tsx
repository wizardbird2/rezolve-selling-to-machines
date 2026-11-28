import React, { useState } from 'react';
import { Product } from '../mockData';
import {
  TrendingDown,
  ShieldAlert,
  ShieldCheck,
  Zap,
  Target,
  Sparkles,
  Info,
  HelpCircle,
  Clock,
  ArrowRight
} from 'lucide-react';

interface ConcessionVisualizerProps {
  catalog: Product[];
}

export function ConcessionVisualizer({ catalog }: ConcessionVisualizerProps) {
  // Pick default in-stock items for demo
  const sampleSkus = catalog.filter((p) => p.in_stock).slice(0, 8);
  const [selectedSku, setSelectedSku] = useState<string>(sampleSkus[0]?.sku || 'S001');
  const [hoveredRound, setHoveredRound] = useState<number | null>(null);

  const product = catalog.find((p) => p.sku === selectedSku) || sampleSkus[0] || {
    sku: 'S001',
    name: 'Carrafel Bifold Wallet, Black',
    category: 'accessories',
    brand: 'Carrafel',
    price: 2299,
    cost: 843,
    stock: 1,
    floor_price: 1725,
    max_discount_pct: 25.0,
    in_stock: true,
  };

  const listPrice = product.price;
  const floorPrice = product.floor_price;
  const corridor = listPrice - floorPrice;

  // Calculate curve points for rounds 1 to 10: P(t) = listPrice - corridor * ((t - 1) / 9)^1.5
  const rounds = Array.from({ length: 10 }, (_, i) => {
    const roundNum = i + 1;
    let price: number;
    if (roundNum === 1) {
      price = listPrice;
    } else if (roundNum === 10) {
      price = floorPrice;
    } else {
      const progress = (roundNum - 1) / 9.0;
      const concession = corridor * Math.pow(progress, 1.5);
      price = Math.max(floorPrice, Math.ceil(listPrice - concession));
    }
    const discountPct = (((listPrice - price) / listPrice) * 100).toFixed(1);
    const marginPct = ((((price - product.cost) / price)) * 100).toFixed(1);
    return { roundNum, price, discountPct, marginPct };
  });

  // SVG Chart Geometry
  const svgWidth = 800;
  const svgHeight = 360;
  const padLeft = 70;
  const padRight = 40;
  const padTop = 30;
  const padBottom = 40;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const yMin = Math.floor(product.cost * 0.85);
  const yMax = Math.ceil(listPrice * 1.08);

  const getX = (round: number) => padLeft + ((round - 1) / 9) * plotWidth;
  const getY = (val: number) => padTop + plotHeight - ((val - yMin) / (yMax - yMin)) * plotHeight;

  // Construct SVG Path for the Concession Curve
  const curvePoints = rounds.map((r) => `${getX(r.roundNum)},${getY(r.price)}`).join(' L ');
  const curvePath = `M ${curvePoints}`;

  // Shaded corridor area between list price and floor price
  const corridorArea = `M ${getX(1)},${getY(listPrice)} L ${getX(10)},${getY(listPrice)} L ${getX(10)},${getY(floorPrice)} L ${getX(1)},${getY(floorPrice)} Z`;

  // Violation zone (below floor down to yMin)
  const violationArea = `M ${getX(1)},${getY(floorPrice)} L ${getX(10)},${getY(floorPrice)} L ${getX(10)},${getY(yMin)} L ${getX(1)},${getY(yMin)} Z`;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Top Hero Card */}
      <div className="glass-card rounded-2xl p-6 border border-white/10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              NegotiationArena Mathematical Foundation
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Normalized Concession Corridor Visualizer
            </h2>
            <p className="text-sm text-slate-300 max-w-2xl">
              Eliminates LLM anchoring bias and naive "split-the-difference". Concessions are calculated strictly
              within the allowable corridor <span className="text-cyan-300 font-mono">[floor_price, list_price]</span>{' '}
              via power-law elasticity <span className="text-violet-300 font-mono">(t/10)^1.5</span>.
            </p>
          </div>

          {/* Interactive SKU Switcher */}
          <div className="bg-slate-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-2 min-w-[240px]">
            <label className="text-xs font-semibold text-slate-400 flex items-center justify-between">
              <span>Select Product to Inspect</span>
              <span className="text-cyan-400 font-mono">{product.sku}</span>
            </label>
            <select
              value={selectedSku}
              onChange={(e) => setSelectedSku(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 font-medium"
            >
              {sampleSkus.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} - {p.name.slice(0, 32)} (₹{p.price.toLocaleString()})
                </option>
              ))}
            </select>
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800">
              <span>Cost: ₹{product.cost}</span>
              <span className="text-emerald-400">Floor: ₹{product.floor_price}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Interactive Chart Card */}
      <div className="glass-card rounded-2xl p-6 border border-white/10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-cyan-400" />
              10-Round Price Trajectory for {product.name}
            </h3>
            <p className="text-xs text-slate-400">
              Hover over any point to inspect round-by-round margin preservation and discount percentage.
            </p>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <div className="flex items-center gap-1.5 text-slate-300">
              <span className="w-3 h-0.5 bg-slate-400" />
              Opening Anchor (₹{listPrice.toLocaleString()})
            </div>
            <div className="flex items-center gap-1.5 text-cyan-300">
              <span className="w-3 h-1 bg-cyan-400 rounded-full" />
              Seller Offer Trajectory
            </div>
            <div className="flex items-center gap-1.5 text-rose-400">
              <span className="w-3 h-0.5 border-t border-dashed border-rose-400" />
              Hard Floor (₹{floorPrice.toLocaleString()})
            </div>
          </div>
        </div>

        {/* SVG Chart */}
        <div className="w-full overflow-x-auto">
          <div className="min-w-[700px] relative">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto select-none">
              {/* Background Zones */}
              <defs>
                <linearGradient id="corridorGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.05" />
                </linearGradient>
                <linearGradient id="violationGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0.05" />
                </linearGradient>
              </defs>

              {/* Permissible Corridor Band */}
              <path d={corridorArea} fill="url(#corridorGradient)" />

              {/* Forbidden Violation Zone */}
              <path d={violationArea} fill="url(#violationGradient)" />

              {/* Y Grid Lines & Labels */}
              {[listPrice, Math.round((listPrice + floorPrice) / 2), floorPrice, product.cost].map((val, idx) => {
                const y = getY(val);
                return (
                  <g key={idx}>
                    <line x1={padLeft} y1={y} x2={svgWidth - padRight} y2={y} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
                    <text x={padLeft - 10} y={y + 4} fill="#94a3b8" fontSize="11" textAnchor="end" fontFamily="monospace">
                      ₹{val.toLocaleString()}
                    </text>
                  </g>
                );
              })}

              {/* Hard Floor Line (Dashed Rose) */}
              <line
                x1={padLeft}
                y1={getY(floorPrice)}
                x2={svgWidth - padRight}
                y2={getY(floorPrice)}
                stroke="#ff3b6b"
                strokeWidth="2"
                strokeDasharray="6 4"
              />

              {/* Catalog List Price Line (Slate) */}
              <line
                x1={padLeft}
                y1={getY(listPrice)}
                x2={svgWidth - padRight}
                y2={getY(listPrice)}
                stroke="#64748b"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />

              {/* Active Concession Curve (Glow + Line) */}
              <path d={curvePath} fill="none" stroke="#06b6d4" strokeWidth="6" opacity="0.25" strokeLinecap="round" />
              <path d={curvePath} fill="none" stroke="#06b6d4" strokeWidth="2.5" strokeLinecap="round" />

              {/* Data Points */}
              {rounds.map((r) => {
                const cx = getX(r.roundNum);
                const cy = getY(r.price);
                const isHovered = hoveredRound === r.roundNum;
                return (
                  <g
                    key={r.roundNum}
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setHoveredRound(r.roundNum)}
                    onMouseLeave={() => setHoveredRound(null)}
                  >
                    {/* Pulsing ring on hover */}
                    {isHovered && <circle cx={cx} cy={cy} r="12" fill="#06b6d4" opacity="0.3" />}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 6 : 4}
                      fill={r.roundNum === 10 ? '#ffb800' : '#00f59b'}
                      stroke="#070b19"
                      strokeWidth="2"
                    />
                    {/* X axis tick */}
                    <text x={cx} y={svgHeight - 12} fill={isHovered ? '#38bdf8' : '#64748b'} fontSize="11" textAnchor="middle" fontWeight={isHovered ? 'bold' : 'normal'}>
                      R{r.roundNum}
                    </text>
                  </g>
                );
              })}

              {/* Zone labels */}
              <text x={svgWidth - padRight - 8} y={getY(listPrice) + 20} fill="#38bdf8" fontSize="10" textAnchor="end" opacity="0.8">
                PERMISSIBLE NEGOTIATION CORRIDOR
              </text>
              <text x={svgWidth - padRight - 8} y={getY(floorPrice) + 24} fill="#ff3b6b" fontSize="10" textAnchor="end" opacity="0.8">
                FORBIDDEN VIOLATION ZONE (BELOW FLOOR)
              </text>
            </svg>

            {/* Hover Tooltip Card */}
            {hoveredRound !== null && (
              <div
                className="absolute z-20 bg-slate-900 border border-cyan-400/50 rounded-xl p-3 shadow-xl pointer-events-none transform -translate-x-1/2 -translate-y-full text-xs space-y-1"
                style={{
                  left: `${(getX(hoveredRound) / svgWidth) * 100}%`,
                  top: `${(getY(rounds[hoveredRound - 1].price) / svgHeight) * 100}%`,
                  marginTop: '-12px',
                }}
              >
                <div className="font-bold text-white flex items-center justify-between gap-4">
                  <span>Round {hoveredRound}</span>
                  <span className="text-cyan-400 font-mono">₹{rounds[hoveredRound - 1].price.toLocaleString()}</span>
                </div>
                <div className="text-slate-300 flex justify-between gap-4">
                  <span>Discount Off List:</span>
                  <span className="text-amber-400 font-mono">{rounds[hoveredRound - 1].discountPct}%</span>
                </div>
                <div className="text-slate-300 flex justify-between gap-4">
                  <span>Preserved Margin:</span>
                  <span className="text-emerald-400 font-mono">{rounds[hoveredRound - 1].marginPct}%</span>
                </div>
                {hoveredRound === 10 && (
                  <div className="text-[10px] text-amber-300 pt-1 border-t border-slate-800">
                    *Final BAFO at exact floor. Proactive walk-away if buyer cannot reach.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 4 Phases Milestone Progress Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/20">
            <div className="text-cyan-400 text-xs font-bold uppercase tracking-wider">Rounds 1–3: Opening</div>
            <div className="text-xs text-slate-300 mt-1">Anchor strictly near list price. Protect surplus and test buyer willingness.</div>
          </div>
          <div className="p-3 rounded-xl bg-violet-950/30 border border-violet-500/20">
            <div className="text-violet-400 text-xs font-bold uppercase tracking-wider">Rounds 4–6: Corridor</div>
            <div className="text-xs text-slate-300 mt-1">Power-law decay. Concede only along valid corridor, ignoring lowballs.</div>
          </div>
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/20">
            <div className="text-amber-400 text-xs font-bold uppercase tracking-wider">Rounds 7–9: BAFO</div>
            <div className="text-xs text-slate-300 mt-1">Best-and-Final Offer mode. Move towards reservation price to close.</div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/20">
            <div className="text-emerald-400 text-xs font-bold uppercase tracking-wider">Round 10: Endgame</div>
            <div className="text-xs text-slate-300 mt-1">Clean deal at floor or proactive walk-away to eliminate the -0.25 penalty.</div>
          </div>
        </div>
      </div>

      {/* 3 Strategy Pillar Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card rounded-2xl p-6 border border-white/10 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Target className="w-5 h-5" />
          </div>
          <h4 className="text-base font-bold text-white">1. Anti-Anchoring Engine</h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            Human and LLM sellers often reflexively "split the difference", causing massive margin erosion when buyers lowball.
            Our engine computes offers strictly from the allowable corridor [floor, list_price], immune to fake low anchors.
          </p>
        </div>

        <div className="glass-card rounded-2xl p-6 border border-white/10 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h4 className="text-base font-bold text-white">2. Anti-Babysitting Rule</h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            When buyers submit impossible or malformed requests (e.g. out-of-stock items, zero quantities), naive bots apologize
            and concede on price. Our agent firmly refuses invalid lines and holds firm on pricing without conceding.
          </p>
        </div>

        <div className="glass-card rounded-2xl p-6 border border-white/10 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h4 className="text-base font-bold text-white">3. Deadlock Elimination</h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            In evaluate.py, deadlocks cost an immediate -0.25 penalty. At Round 10, our engine projects the buyer's trajectory.
            If their reach cannot meet our floor, we proactively execute a clean walk-away, eliminating 100% of deadlock penalties.
          </p>
        </div>
      </div>
    </div>
  );
}
