import React from 'react';
import {
  ShieldCheck,
  Cpu,
  Sparkles,
  Zap,
  Activity,
  Layers,
  BarChart3,
  ScrollText,
  Swords,
  Box,
  Palette
} from 'lucide-react';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  theme: string;
  setTheme: (theme: string) => void;
  isBackendConnected: boolean;
  onRefreshHealth: () => void;
}

export function Header({
  activeTab,
  setActiveTab,
  theme,
  setTheme,
  isBackendConnected,
}: HeaderProps) {
  const tabs = [
    { id: 'arena', label: 'Live Negotiation Arena', icon: Swords, badge: 'Interactive' },
    { id: 'catalog', label: 'Store Catalog & Inventory', icon: Box, badge: '100 SKUs' },
    { id: 'corridor', label: 'Concession Corridor & Strategy', icon: Layers, badge: 'Math Model' },
    { id: 'analytics', label: 'Benchmarks & Scoreboard', icon: BarChart3, badge: '51.7 Score' },
    { id: 'policy', label: 'Public Agent Card', icon: ScrollText, badge: 'Equity Tester' },
  ];

  const themes = [
    { id: 'cyber', label: '🌌 Cyber Aurora', dot: 'bg-cyan-400' },
    { id: 'solar', label: '⚡ Solar Sunset', dot: 'bg-amber-400' },
    { id: 'toxic', label: '🧪 Toxic Mint', dot: 'bg-emerald-400' },
  ];

  return (
    <header className="border-b border-white/10 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
      {/* Top Banner / Ticker */}
      <div className="border-b border-white/5 bg-slate-950/60 px-4 sm:px-6 py-2 text-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* Left status item */}
          <div className="flex items-center space-x-3">
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              Guardrails Active (Zero-Drift)
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
              <span className="text-cyan-400">Rezolve AI</span> × <span className="text-violet-400">Techfest IIT Bombay</span>
            </span>
          </div>

          {/* Right live telemetry bar */}
          <div className="flex items-center space-x-2 sm:space-x-3 overflow-x-auto">
            {/* Live Theme Switcher */}
            <div className="flex items-center rounded-lg bg-slate-900/90 border border-white/10 p-0.5">
              <Palette className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1" />
              {themes.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all ${
                    theme === t.id
                      ? 'bg-white/15 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Latency Pill */}
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-mono text-[11px]">
              <Zap className="w-3 h-3 text-cyan-400" />
              p95: 0.13 ms
            </span>

            {/* Security Pill */}
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono text-[11px]">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              0 Violations
            </span>

            {/* Hardware Pill */}
            <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[11px]">
              <Cpu className="w-3 h-3 text-violet-400" />
              12-Core CPU (100% Offline)
            </span>
          </div>
        </div>
      </div>

      {/* Main Header Brand + Nav Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Logo & Title */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-pink-500 p-0.5 shadow-lg shadow-cyan-500/20 animate-pulse">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-cyan-300" />
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 via-indigo-300 to-pink-400 bg-clip-text text-transparent">
                  AGENTX // SELLING TO MACHINES
                </h1>
                <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                  v2.1 Production
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Autonomous Seller Agent & Deterministic Guardrail Negotiation Engine
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${
                        isActive
                          ? 'bg-cyan-400/20 text-cyan-200'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
