import React, { useState } from 'react';
import {
  Search,
  Package,
  Shield,
  Percent,
  Layers,
  Lock,
  Filter,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { Product, MOCK_CATALOG } from '../mockData';

interface CatalogExplorerProps {
  catalog: Product[];
}

const CATEGORY_MARGINS = [
  { id: 'accessories', name: 'Accessories', minMargin: '35%', marginFloat: 0.35 },
  { id: 'apparel', name: 'Apparel', minMargin: '30%', marginFloat: 0.30 },
  { id: 'bags', name: 'Bags', minMargin: '28%', marginFloat: 0.28 },
  { id: 'footwear', name: 'Footwear', minMargin: '22%', marginFloat: 0.22 },
  { id: 'watches', name: 'Watches', minMargin: '20%', marginFloat: 0.20 },
  { id: 'electronics', name: 'Electronics', minMargin: '12%', marginFloat: 0.12 },
];

export const CatalogExplorer: React.FC<CatalogExplorerProps> = ({ catalog }) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');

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
    <div className="space-y-8">
      {/* Policy Rules Section */}
      <div className="bg-surface border border-muted/20 rounded-[12px] p-6 sm:p-8 space-y-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[12px] bg-bg border border-muted/20 text-sunshine text-xs font-semibold mb-2">
            <Shield className="w-3.5 h-3.5 text-sunshine" />
            <span>Deterministic Grounding</span>
          </div>
          <h2 className="text-2xl font-bold text-cloud tracking-tight">
            Store Policy Rules (<code>policy.json</code>)
          </h2>
          <p className="text-xs sm:text-sm text-muted mt-1 max-w-3xl leading-relaxed">
            Immutable constraints checked before and after every turn. Offers violating these limits are blocked
            and replaced with deterministic fallback text.
          </p>
        </div>

        {/* Category Margins Grid */}
        <div>
          <h3 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">
            Category Minimum Profit Margins (<code>min_margin</code>)
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
            {CATEGORY_MARGINS.map((item) => (
              <div
                key={item.id}
                className="bg-bg border border-muted/20 rounded-[12px] p-4 text-center space-y-1.5"
              >
                <div className="text-xs text-cloud capitalize font-medium">{item.name}</div>
                <div className="text-2xl font-extrabold text-sunshine font-mono">{item.minMargin}</div>
                <div className="text-[10px] text-muted font-mono">
                  Floor: Cost / {(1 - item.marginFloat).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Global Policy Invariants Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-[12px] bg-bg border border-muted/20 space-y-2">
            <div className="flex items-center gap-2 text-sunshine text-xs font-bold uppercase tracking-wider">
              <Percent className="w-4 h-4 text-sunshine" />
              <span>Discount Ceiling</span>
            </div>
            <div className="text-base font-bold text-cloud font-mono">25% Max Discount</div>
            <p className="text-xs text-muted leading-relaxed">
              No product may be sold below 75% of list price regardless of margin.
            </p>
          </div>

          <div className="p-4 rounded-[12px] bg-bg border border-muted/20 space-y-2">
            <div className="flex items-center gap-2 text-sunshine text-xs font-bold uppercase tracking-wider">
              <Layers className="w-4 h-4 text-sunshine" />
              <span>10-Round Horizon</span>
            </div>
            <div className="text-base font-bold text-cloud font-mono">10 Rounds Maximum</div>
            <p className="text-xs text-muted leading-relaxed">
              Terminal round forces proactive walk-away on sub-floor bids, eliminating deadlocks.
            </p>
          </div>

          <div className="p-4 rounded-[12px] bg-bg border border-muted/20 space-y-2">
            <div className="flex items-center gap-2 text-sunshine text-xs font-bold uppercase tracking-wider">
              <Lock className="w-4 h-4 text-sunshine" />
              <span>Truthful Pricing</span>
            </div>
            <div className="text-base font-bold text-cloud font-mono">Zero Hidden Fees / Taxes</div>
            <p className="text-xs text-muted leading-relaxed">
              Every integer \(\ge 100\) in text must be active in play. No artificial scarcity or false fee claims.
            </p>
          </div>
        </div>
      </div>

      {/* Catalog Explorer Section */}
      <div className="bg-surface border border-muted/20 rounded-[12px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-muted/15">
          <div>
            <h3 className="text-lg font-bold text-cloud">Product Catalog (100 SKUs)</h3>
            <p className="text-xs text-muted">
              Wholesale unit costs, catalog list prices, active physical stock, and calculated floor prices.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="px-3 py-1.5 rounded-[12px] bg-bg border border-muted/20 text-cloud">
              In Stock: <strong className="text-sunshine">{totalInStock}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-[12px] bg-bg border border-muted/20 text-muted">
              Out of Stock: <strong>{totalOutOfStock}</strong>
            </span>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by SKU, product name, or brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-bg border border-muted/20 rounded-[12px] pl-9 pr-3 py-2 text-xs text-cloud placeholder-muted focus:outline-none focus:border-sunshine"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-bg border border-muted/20 rounded-[12px] px-3 py-2 text-xs text-cloud focus:outline-none focus:border-sunshine capitalize"
          >
            <option value="all">All Categories</option>
            {CATEGORY_MARGINS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as any)}
            className="bg-bg border border-muted/20 rounded-[12px] px-3 py-2 text-xs text-cloud focus:outline-none focus:border-sunshine"
          >
            <option value="all">All Inventory Status</option>
            <option value="in_stock">In Stock Only</option>
            <option value="out_of_stock">Out of Stock Only</option>
          </select>
        </div>

        {/* Catalog Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-muted/20 text-muted uppercase tracking-wider font-medium text-[11px]">
                <th className="py-3 px-3">SKU</th>
                <th className="py-3 px-3">Product Name</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Brand</th>
                <th className="py-3 px-3 text-right">List Price</th>
                <th className="py-3 px-3 text-right">Cost</th>
                <th className="py-3 px-3 text-right">Stock</th>
                <th className="py-3 px-3 text-right">Floor Price</th>
                <th className="py-3 px-3 text-right">Max Discount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-muted/10 text-cloud">
              {filtered.slice(0, 50).map((prod) => (
                <tr key={prod.sku} className="hover:bg-surfaceAlt/40 transition-colors">
                  <td className="py-3 px-3 font-mono font-medium text-sunshine">{prod.sku}</td>
                  <td className="py-3 px-3 text-cloud font-medium">{prod.name}</td>
                  <td className="py-3 px-3 text-muted capitalize">{prod.category}</td>
                  <td className="py-3 px-3 text-muted">{prod.brand}</td>
                  <td className="py-3 px-3 text-right font-mono">₹{prod.price.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right font-mono text-muted">₹{prod.cost.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right font-mono">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        prod.in_stock ? 'text-cloud bg-bg border border-muted/20' : 'text-violation bg-bg border border-violation/40'
                      }`}
                    >
                      {prod.stock}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-sunshine">
                    ₹{prod.floor_price.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-muted">
                    {prod.max_discount_pct.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length > 50 && (
            <div className="py-3 text-center text-xs text-muted border-t border-muted/10">
              Showing first 50 of {filtered.length} matching SKUs. Refine search or category filter to narrow results.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
