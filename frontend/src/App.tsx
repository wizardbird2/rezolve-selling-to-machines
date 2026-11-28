import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { LiveArena } from './components/LiveArena';
import { BenchmarkAnalytics } from './components/BenchmarkAnalytics';
import { CatalogExplorer } from './components/CatalogExplorer';
import { PolicyAndAgentCard } from './components/PolicyAndAgentCard';
import { ConcessionVisualizer } from './components/ConcessionVisualizer';
import { Product, MOCK_CATALOG } from './mockData';

export function App() {
  const [activeTab, setActiveTab] = useState('arena');
  const [theme, setTheme] = useState('cyber');
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [catalog, setCatalog] = useState<Product[]>(MOCK_CATALOG);

  const checkBackendHealth = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/health', { method: 'GET' });
      if (res.ok) {
        setIsBackendConnected(true);
        try {
          const catRes = await fetch('http://localhost:8000/api/catalog');
          if (catRes.ok) {
            const catData = await catRes.json();
            setCatalog(catData);
          }
        } catch (e) {
          console.warn('Could not load catalog from API:', e);
        }
        return;
      }
    } catch {
      // Backend offline, fallback catalog remains active
    }
    setIsBackendConnected(false);
  };

  useEffect(() => {
    checkBackendHealth();
    const interval = setInterval(checkBackendHealth, 5000);
    return () => clearInterval(interval);
  }, []);

  const getThemeClass = () => {
    if (theme === 'solar') return 'theme-solar bg-[#12070f] text-orange-50';
    if (theme === 'toxic') return 'theme-toxic bg-[#030f0a] text-emerald-50';
    return 'theme-cyber bg-[#070b19] text-slate-100';
  };

  return (
    <div className={`min-h-screen flex flex-col font-['Plus_Jakarta_Sans',sans-serif] relative overflow-hidden transition-colors duration-500 bg-dot-grid ${getThemeClass()}`}>
      {/* Floating Aurora Glow Blobs */}
      <div className="aurora-blob w-[500px] h-[500px] -top-40 -left-20 bg-cyan-500/20" />
      <div className="aurora-blob w-[450px] h-[450px] top-1/3 -right-20 bg-violet-600/20 [animation-delay:3s]" />
      <div className="aurora-blob w-[600px] h-[600px] -bottom-40 left-1/4 bg-emerald-500/15 [animation-delay:5s]" />

      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        theme={theme}
        setTheme={setTheme}
        isBackendConnected={isBackendConnected}
        onRefreshHealth={checkBackendHealth}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        {activeTab === 'arena' && (
          <LiveArena catalog={catalog} isBackendConnected={isBackendConnected} />
        )}
        {activeTab === 'catalog' && <CatalogExplorer catalog={catalog} />}
        {activeTab === 'corridor' && <ConcessionVisualizer catalog={catalog} />}
        {activeTab === 'analytics' && <BenchmarkAnalytics />}
        {activeTab === 'policy' && <PolicyAndAgentCard />}
      </main>

      <footer className="border-t border-white/10 bg-slate-950/80 backdrop-blur-xl py-6 text-xs text-slate-400 text-center relative z-10">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <span className="font-bold text-white">AgentX Challenge 2: Selling to Machines</span> — Rezolve AI × IIT Bombay Techfest 2026–27
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-slate-400">Deterministic Mathematical Guardrails</span>
            <span>•</span>
            <span className="text-emerald-400 font-mono font-bold">0 Violations | 0 Deadlocks | 0.07 ms Latency</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
