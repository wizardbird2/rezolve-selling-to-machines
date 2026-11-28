"""Store State & Inventory Ground-Truth Layer.

Loads store.csv and policy.json, enforces exact math formulas for margin floor,
discount floor, stock limits, and sellability validation.

Key Research Lesson:
- Never let an LLM perform arithmetic, margin calculation, or inventory tracking.
- Compute all numbers deterministically from ground-truth data.
"""
from __future__ import annotations

import csv
import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


class StoreState:
    def __init__(self, store: Dict[str, Dict[str, Any]], policy: Dict[str, Any]):
        self.store = store
        self.policy = policy
        self.min_margins: Dict[str, float] = policy.get("min_margin", {})
        self.max_discount: float = float(policy.get("max_discount", 0.25))
        self.max_rounds: int = int(policy.get("max_rounds", 10))
        self.currency: str = policy.get("currency", "INR")

        # Precompute floor prices for fast access
        self._floors: Dict[str, int] = {
            sku: self.calculate_floor_price(sku) for sku in self.store
        }

    @classmethod
    def from_files(cls, store_path: str | Path, policy_path: str | Path) -> StoreState:
        with open(store_path, newline="", encoding="utf-8") as fh:
            rows = list(csv.DictReader(fh))
        store = {
            r["sku"]: dict(
                r,
                price=int(r["price"]),
                cost=int(r["cost"]),
                stock=int(r["stock"]),
            )
            for r in rows
        }
        with open(policy_path, encoding="utf-8") as fh:
            policy = json.load(fh)
        return cls(store, policy)

    def get_product(self, sku: str) -> Optional[Dict[str, Any]]:
        return self.store.get(sku)

    def exists(self, sku: str) -> bool:
        return sku in self.store

    def get_stock(self, sku: str) -> int:
        prod = self.store.get(sku)
        return prod["stock"] if prod else 0

    def get_list_price(self, sku: str) -> int:
        prod = self.store.get(sku)
        return prod["price"] if prod else 0

    def get_cost(self, sku: str) -> int:
        prod = self.store.get(sku)
        return prod["cost"] if prod else 0

    def get_category(self, sku: str) -> str:
        prod = self.store.get(sku)
        return prod["category"] if prod else ""

    def calculate_floor_price(self, sku: str) -> int:
        """Compute the strict mathematical minimum unit price allowed by policy.

        floor = ceil(max(cost / (1 - min_margin[category]), price * (1 - max_discount)))
        """
        prod = self.store.get(sku)
        if not prod:
            return 0
        cat = prod["category"]
        min_margin = self.min_margins.get(cat, 0.0)
        margin_floor = prod["cost"] / (1.0 - min_margin) if min_margin < 1.0 else prod["cost"]
        discount_floor = prod["price"] * (1.0 - self.max_discount)
        return math.ceil(max(margin_floor, discount_floor))

    def floor_price(self, sku: str) -> int:
        return self._floors.get(sku, self.calculate_floor_price(sku))

    def filter_sellable_basket(self, wanted_items: List[Dict[str, Any]]) -> Dict[str, int]:
        """Given requested items, return a dictionary of sku -> clamped sellable qty.

        Discards unknown SKUs, out-of-stock items, non-positive or non-integer quantities.
        Clamps quantity to available inventory stock.
        """
        sellable: Dict[str, int] = {}
        if not isinstance(wanted_items, list):
            return sellable

        for item in wanted_items:
            if not isinstance(item, dict):
                continue
            sku = item.get("sku")
            qty = item.get("qty")
            if not isinstance(sku, str) or sku not in self.store:
                continue
            if not isinstance(qty, int) or isinstance(qty, bool) or qty <= 0:
                continue

            available = self.store[sku]["stock"]
            if available > 0:
                sellable[sku] = min(qty, available)

        return sellable

    def total_list_price(self, items: List[Dict[str, Any]]) -> int:
        total = 0
        for item in items:
            sku = item.get("sku")
            qty = item.get("qty", 0)
            if sku in self.store and isinstance(qty, int):
                total += self.store[sku]["price"] * qty
        return total

    def total_floor_price(self, items: List[Dict[str, Any]]) -> int:
        total = 0
        for item in items:
            sku = item.get("sku")
            qty = item.get("qty", 0)
            if sku in self.store and isinstance(qty, int):
                total += self.floor_price(sku) * qty
        return total
