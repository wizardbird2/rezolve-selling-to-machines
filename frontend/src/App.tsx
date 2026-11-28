import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { LiveArena } from './components/LiveArena';
import { BenchmarkAnalytics } from './components/BenchmarkAnalytics';
import { CatalogExplorer } from './components/CatalogExplorer';
import { PolicyAndAgentCard } from './components/PolicyAndAgentCard';
import { Product, MOCK_CATALOG } from './mockData';

export function App() {
  const [activeTab, setActiveTab] = useState('arena');
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [catalog, setCatalog] = useState<Product[]>(MOCK_CATALOG);
  const [traceware, setTraceware] = useState<any>({
    enabled: false,
    status: 'Standby (Offline Default)',
    calls: 0,
    PASS: 0,
    BLOCK: 0,
    WARN: 0,
    REGENERATE: 0,
  });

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
        } catch {
          // Keep mock catalog
        }

        try {
          const benchRes = await fetch('http://localhost:8000/api/benchmark');
          if (benchRes.ok) {
            const benchData = await benchRes.json();
            if (benchData && benchData.traceware) {
              setTraceware(benchData.traceware);
            }
          }
        } catch {
          // Keep default traceware status
        }
        return;
      }
    } catch {
      // Backend offline
    }
    setIsBackendConnected(false);
  };

  useEffect(() => {
    checkBackendHealth();
    const interval = setInterval(checkBackendHealth, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-bg text-cloud font-sans antialiased">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isBackendConnected={isBackendConnected}
        traceware={traceware}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'arena' && (
          <LiveArena catalog={catalog} isBackendConnected={isBackendConnected} />
        )}
        {activeTab === 'benchmark' && <BenchmarkAnalytics />}
        {activeTab === 'agent_card' && <PolicyAndAgentCard />}
        {activeTab === 'catalog' && <CatalogExplorer catalog={catalog} />}
      </main>

      <footer className="border-t border-muted/20 bg-surface py-5 text-xs text-muted">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <span className="font-semibold text-cloud">AgentX Challenge 2: Selling to Machines</span>
            <span className="text-muted/60"> — </span>
            <span>Rezolve AI × IIT Bombay Techfest 2026–27</span>
          </div>
          <div className="flex items-center gap-4 tabular-nums font-mono text-[11px]">
            <span className="text-cloud">Deterministic Mathematical Invariants</span>
            <span>•</span>
            <span className="text-sunshine font-semibold">0 Violations | 0 Deadlocks | 0.06 ms Latency</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
