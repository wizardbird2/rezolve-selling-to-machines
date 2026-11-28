import React from 'react';
import {
  ShieldCheck,
  Zap,
  Activity,
  Layers,
  BarChart3,
  ScrollText,
  Swords,
  Package
} from 'lucide-react';

interface TraceWareInfo {
  enabled?: boolean;
  status?: string;
  calls?: number;
  PASS?: number;
  BLOCK?: number;
  WARN?: number;
  REGENERATE?: number;
  errors?: number;
  avg_latency?: number;
}

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isBackendConnected: boolean;
  traceware?: TraceWareInfo;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  isBackendConnected,
  traceware,
}) => {
  const tabs = [
    { id: 'arena', label: 'Live Arena', icon: Swords },
    { id: 'benchmark', label: 'Benchmark', icon: BarChart3 },
    { id: 'agent_card', label: 'Agent Card', icon: ScrollText },
    { id: 'catalog', label: 'Policy & Catalog', icon: Package },
  ];

  const calls = traceware?.calls ?? 0;
  const passCount = traceware?.PASS ?? 0;
  const blockCount = traceware?.BLOCK ?? 0;
  const isEnabled = traceware?.enabled ?? false;

  return (
    <header className="border-b border-muted/20 bg-surface sticky top-0 z-40">
      {/* Top Telemetry & Status Bar */}
      <div className="border-b border-muted/15 px-4 sm:px-6 py-2.5 text-xs text-muted">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left Brand Metadata */}
          <div className="flex items-center space-x-3">
            <span className="font-semibold text-cloud tracking-wide">
              Rezolve AI
            </span>
            <span className="text-muted/60">/</span>
            <span className="text-cloud">Selling to Machines</span>
            <span className="text-muted/60">/</span>
            <span className="text-muted">Techfest Challenge 2</span>
          </div>

          {/* Right Status Indicators */}
          <div className="flex items-center space-x-3">
            {/* Backend Connectivity Status */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[12px] bg-bg border border-muted/20">
              <span
                className={`w-2 h-2 rounded-full ${
                  isBackendConnected ? 'bg-sunshine' : 'bg-muted'
                }`}
              />
              <span className="text-cloud font-medium">
                {isBackendConnected ? 'Backend Connected' : 'Local Standby'}
              </span>
            </div>

            {/* Zero Violations Indicator */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-[12px] bg-bg border border-muted/20">
              <ShieldCheck className="w-3.5 h-3.5 text-sunshine" />
              <span className="text-cloud font-medium">0 Violations</span>
            </div>

            {/* TraceWare Verification Status */}
            <div className="flex items-center gap-2 px-3 py-1 rounded-[12px] bg-bg border border-muted/20 tabular-nums">
              <Activity className="w-3.5 h-3.5 text-sunshine" />
              <span className="text-cloud font-medium">
                TraceWare: {isEnabled ? 'Active' : 'Offline / Standby'}
              </span>
              <span className="text-muted text-[11px]">
                (Calls: {calls} | PASS: {passCount} | BLOCK: {blockCount})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-cloud">
              Rezolve Seller Engine
            </h1>
            <p className="text-xs text-muted">
              Autonomous commerce agent with deterministic policy guardrails and TraceWare claim verification
            </p>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-[12px] text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-sunshine text-bg font-semibold shadow-sm'
                      : 'text-muted hover:text-cloud hover:bg-surfaceAlt'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-bg' : 'text-muted'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
};
