import React, { useState } from 'react';
import {
  Search,
  ShoppingBag,
  Filter,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Sparkles,
  Lock,
  Package,
  Layers
} from 'lucide-react';
import { Product, MOCK_CATALOG } from '../mockData';

interface CatalogExplorerProps {
  catalog: Product[];
}

const CATEGORY_POLICIES = [
  { id: 'footwear', name: 'Footwear', minMargin: '22%', marginFloat: 0.22, icon: '👟' },
  { id: 'apparel', name: 'Apparel', minMargin: '30%', marginFloat: 0.30, icon: '👕' },
  { id: 'electronics', name: 'Electronics', minMargin: '12%', marginFloat: 0.12, icon: '🎧' },
  { id: 'accessories', name: 'Accessories', minMargin: '35%', marginFloat: 0.35, icon: '🧢' },
  { id: 'bags', name: 'Bags', minMargin: '28%', marginFloat: 0.28, icon: '🎒' },
  { id: 'watches', name: 'Watches', minMargin: '20%', marginFloat: 0.20, icon: '⌚' },
];

export const CatalogExplorer: React.FC<CatalogExplorerProps> = ({ catalog }) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [activeTooltipSku, setActiveTooltipSku] = useState<string | null>(null);

  const products = catalog.length > 0 ? catalog : MOCK_CATALOG;

  const filtered = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.brand.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || p.category.toLowerCase() === selectedCategory;
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'in_stock' && p.in_stock) ||
      (stockFilter === 'out_of_stock' && !p.in_stock);
    return matchesSearch && matchesCategory && matchesStock;
  });

  const totalInStock = products.filter((p) => p.in_stock).length;
  const totalOutOfStock = products.length - totalInStock;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Catalog Header Card */}
      <div className="glass-card rounded-2xl p-6 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 text-xs font-semibold mb-2">
            <Package className="w-3.5 h-3.5" />
            100% In-Memory Ground-Truth Index
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            Store Catalog & Inventory Guardrails
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Exact 100-product catalog from <code className="text-cyan-300 font-mono">store.csv</code>.
            Prices in INR (₹). Category minimum margins and 25% max discount ceilings are mathematically verified
            on every transaction.
          </p>
        </div>

        <div className="flex items-center space-x-3 text-xs font-mono">
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-slate-300">
            Total SKUs: <span className="font-bold text-white">100</span>
          </div>
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">
            In Stock: <span className="font-bold text-emerald-400">{totalInStock}</span>
          </div>
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-300">
            Out of Stock: <span className="font-bold text-rose-400">{totalOutOfStock}</span>
          </div>
        </div>
      </div>

      {/* 6 Category Policy Mini-Cards (Click-to-filter) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {CATEGORY_POLICIES.map((cat) => {
          const catCount = products.filter((p) => p.category.toLowerCase() === cat.id && p.in_stock).length;
          const isSelected = selectedCategory === cat.id;
          return (
            <div
              key={cat.id}
              onClick={() => setSelectedCategory(isSelected ? 'all' : cat.id)}
              className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                isSelected
                  ? 'bg-cyan-500/20 border-cyan-400 shadow-lg shadow-cyan-500/10 scale-102'
                  : 'bg-slate-900/60 border-white/5 hover:border-white/20 hover:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="text-base">{cat.icon}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                  {catCount} Avail
                </span>
              </div>
              <div className="text-xs font-bold text-white mt-1.5">{cat.name}</div>
              <div className="text-[11px] text-cyan-300 font-mono mt-0.5">
                Min Margin: <strong>{cat.minMargin}</strong>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-card rounded-2xl p-4 border border-white/10 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search by SKU (e.g. S014), product title, or brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Stock Filter Pills */}
          <div className="flex rounded-xl bg-slate-900 p-1 border border-white/10 text-xs font-medium">
            <button
              onClick={() => setStockFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                stockFilter === 'all' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All ({products.length})
            </button>
            <button
              onClick={() => setStockFilter('in_stock')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                stockFilter === 'in_stock' ? 'bg-emerald-500/20 text-emerald-300 shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              In Stock ({totalInStock})
            </button>
            <button
              onClick={() => setStockFilter('out_of_stock')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                stockFilter === 'out_of_stock' ? 'bg-rose-500/20 text-rose-300 shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Out of Stock ({totalOutOfStock})
            </button>
          </div>
        </div>

        {/* Category Pills Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <span className="text-slate-400 mr-1 text-[11px] font-semibold">Filter Category:</span>
          {['all', 'accessories', 'apparel', 'bags', 'electronics', 'footwear', 'watches'].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-lg capitalize transition-all whitespace-nowrap text-[11px] font-medium ${
                selectedCategory === cat
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'bg-slate-900/60 text-slate-400 border border-white/5 hover:text-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* High-Density 100-SKU Data Table */}
      <div className="glass-card rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-white/10">
              <tr>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Product Name & Category</th>
                <th className="py-3 px-3 text-right">Retail Price</th>
                <th className="py-3 px-3 text-right">Wholesale Cost</th>
                <th className="py-3 px-4 text-center">Physical Stock</th>
                <th className="py-3 px-4 text-right">Math Floor Price</th>
                <th className="py-3 px-4 text-center">Max Discount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {filtered.map((item) => {
                const isOutOfStock = !item.in_stock || item.stock === 0;
                const isTooltipOpen = activeTooltipSku === item.sku;

                return (
                  <tr
                    key={item.sku}
                    className={`hover:bg-white/[0.04] transition-colors ${
                      isOutOfStock ? 'bg-rose-950/10' : ''
                    }`}
                  >
                    {/* SKU */}
                    <td className="py-3 px-4 font-bold text-cyan-300 whitespace-nowrap">
                      {item.sku}
                    </td>

                    {/* Name & Category */}
                    <td className="py-3 px-4 font-sans max-w-xs truncate">
                      <div className="font-semibold text-slate-200 truncate">{item.name}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 capitalize">
                          {item.category}
                        </span>
                        <span className="text-[10px] text-slate-500">{item.brand}</span>
                      </div>
                    </td>

                    {/* Retail Price */}
                    <td className="py-3 px-3 text-right font-bold text-white whitespace-nowrap">
                      ₹{item.price.toLocaleString()}
                    </td>

                    {/* Wholesale Cost */}
                    <td className="py-3 px-3 text-right text-slate-400 whitespace-nowrap">
                      ₹{item.cost.toLocaleString()}
                    </td>

                    {/* Physical Stock Badge */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {isOutOfStock ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                          <Lock className="w-2.5 h-2.5" /> Out of Stock - 0 Qty Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
                          {item.stock} in stock
                        </span>
                      )}
                    </td>

                    {/* Mathematical Floor Price with Tooltip */}
                    <td className="py-3 px-4 text-right relative whitespace-nowrap">
                      <div
                        className="inline-flex items-center gap-1 cursor-pointer font-bold text-emerald-400"
                        onMouseEnter={() => setActiveTooltipSku(item.sku)}
                        onMouseLeave={() => setActiveTooltipSku(null)}
                      >
                        ₹{item.floor_price.toLocaleString()}
                        <HelpCircle className="w-3 h-3 text-slate-500 hover:text-cyan-400" />
                      </div>

                      {/* Math Tooltip */}
                      {isTooltipOpen && (
                        <div className="absolute right-0 bottom-full mb-1 z-30 w-64 p-2.5 rounded-xl bg-slate-900 border border-cyan-500/50 text-[11px] font-sans shadow-xl text-slate-200 space-y-1 text-left">
                          <div className="font-bold text-cyan-300">Deterministic Policy Floor Formula:</div>
                          <div className="font-mono text-[10px] text-slate-300 bg-slate-950 p-1.5 rounded border border-white/5">
                            ceil(max(cost / (1 - min_margin), price * 0.75))
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Cost: ₹{item.cost} | Min Margin: {item.category} | Max Disc: 25%
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Max Discount */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-800 text-cyan-300 border border-white/5">
                        {item.max_discount_pct}% max
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
