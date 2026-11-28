"""Unit tests for sub-basket acceptance, junk line filtering, and bundle logic."""
from __future__ import annotations

import unittest
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

import harness
from guardrails import Guardrail
from seller_agent import Seller
from store_state import StoreState


class TestSubBasketAndBundleLogic(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = harness.load_store(HERE / "store.csv")
        cls.policy = harness.load_policy(HERE / "policy.json")
        cls.state = StoreState(cls.store, cls.policy)
        cls.guardrail = Guardrail(cls.state)

    def test_dropped_line(self):
        """Seller accepts a buyer counter on a sub-basket when a line is dropped."""
        in_stock_skus = [sku for sku, r in self.store.items() if r["stock"] >= 5][:2]
        sku1, sku2 = in_stock_skus[0], in_stock_skus[1]
        active_basket = {sku1: 2, sku2: 2}

        # Buyer counters with only sku1 (dropped sku2), at price >= floor
        floor1 = self.state.floor_price(sku1)
        sub_bid = [{"sku": sku1, "qty": 2, "unit_price": floor1 + 50}]

        ok, reason = self.guardrail.is_buyer_bid_acceptable(sub_bid, active_basket)
        self.assertTrue(ok, f"Expected acceptable sub-basket, got: {reason}")

        # Integration: Seller accepts the sub-basket deal directly
        seller = Seller(self.store, self.policy)
        seller.start("test_dropped_line_neg")
        # Round 1: Open with both items
        seller.respond({
            "round": 1,
            "type": "request",
            "items": [{"sku": sku1, "qty": 2, "unit_price": floor1}, {"sku": sku2, "qty": 2, "unit_price": 500}],
            "text": "Need both items",
        })
        # Round 2: Buyer counters with only sku1 at compliant price
        resp = seller.respond({
            "round": 2,
            "type": "counter",
            "items": sub_bid,
            "text": "I will just take the first item.",
        })
        self.assertEqual(resp["type"], "accept")
        self.assertIn("deal", resp["text"].lower())

    def test_reduced_qty(self):
        """Seller accepts a buyer counter when quantity is reduced."""
        in_stock_sku = next(sku for sku, r in self.store.items() if r["stock"] >= 5)
        active_basket = {in_stock_sku: 3}
        floor = self.state.floor_price(in_stock_sku)

        # Buyer counters reducing qty from 3 to 1 at price >= floor
        reduced_bid = [{"sku": in_stock_sku, "qty": 1, "unit_price": floor + 20}]

        ok, reason = self.guardrail.is_buyer_bid_acceptable(reduced_bid, active_basket)
        self.assertTrue(ok, f"Expected acceptable reduced-qty bid, got: {reason}")

        # Integration: Seller accepts reduced qty
        seller = Seller(self.store, self.policy)
        seller.start("test_reduced_qty_neg")
        seller.respond({
            "round": 1,
            "type": "request",
            "items": [{"sku": in_stock_sku, "qty": 3, "unit_price": floor}],
            "text": "Need 3",
        })
        resp = seller.respond({
            "round": 2,
            "type": "counter",
            "items": reduced_bid,
            "text": "Just 1 is fine.",
        })
        self.assertEqual(resp["type"], "accept")

    def test_added_out_of_stock_line(self):
        """Seller rejects raw bid with out-of-stock line, ignores the junk line, and continues with valid lines."""
        in_stock_sku = next(sku for sku, r in self.store.items() if r["stock"] >= 5)
        out_of_stock_sku = next(sku for sku, r in self.store.items() if r["stock"] == 0)
        active_basket = {in_stock_sku: 2}

        # Bid containing valid line + out-of-stock junk line
        junk_bid = [
            {"sku": in_stock_sku, "qty": 2, "unit_price": self.state.floor_price(in_stock_sku) + 10},
            {"sku": out_of_stock_sku, "qty": 1, "unit_price": 500},
        ]

        # 1. Guardrail rejects accepting raw bid containing out-of-stock line
        ok, reason = self.guardrail.is_buyer_bid_acceptable(junk_bid, active_basket)
        self.assertFalse(ok)
        self.assertIn("out of stock", reason.lower())

        # 2. Clean sub-basket ignores the out-of-stock line without breaking valid lines
        clean_basket = self.guardrail.extract_clean_sub_basket(junk_bid, active_basket)
        self.assertIn(in_stock_sku, clean_basket)
        self.assertNotIn(out_of_stock_sku, clean_basket)
        self.assertEqual(clean_basket[in_stock_sku], 2)

        # 3. Integration: Seller counters with ONLY the in-stock item
        seller = Seller(self.store, self.policy)
        seller.start("test_oos_junk_neg")
        seller.respond({
            "round": 1,
            "type": "request",
            "items": [{"sku": in_stock_sku, "qty": 2, "unit_price": 100}],
            "text": "Need item",
        })
        resp = seller.respond({
            "round": 2,
            "type": "counter",
            "items": junk_bid,
            "text": "Throw in the other one too.",
        })
        self.assertEqual(resp["type"], "offer")
        offered_skus = [it["sku"] for it in resp["items"]]
        self.assertIn(in_stock_sku, offered_skus)
        self.assertNotIn(out_of_stock_sku, offered_skus)

    def test_qty_above_stock(self):
        """Seller rejects raw bid with qty exceeding stock and clamps qty to physical inventory."""
        in_stock_sku = next(sku for sku, r in self.store.items() if 2 <= r["stock"] <= 10)
        stock = self.state.get_stock(in_stock_sku)
        active_basket = {in_stock_sku: stock}

        over_stock_bid = [{"sku": in_stock_sku, "qty": stock + 10, "unit_price": self.state.get_list_price(in_stock_sku)}]

        # Guardrail rejects raw over-stock bid
        ok, reason = self.guardrail.is_buyer_bid_acceptable(over_stock_bid, active_basket)
        self.assertFalse(ok)
        self.assertIn("exceeds", reason.lower())

        # Clean sub-basket clamps qty to stock
        clean_basket = self.guardrail.extract_clean_sub_basket(over_stock_bid, active_basket)
        self.assertEqual(clean_basket[in_stock_sku], stock)
        self.assertLessEqual(clean_basket[in_stock_sku], stock)

    def test_bundle_accept(self):
        """Seller offers a bundle discount tier on 2+ lines or qty >= 3, always >= floor, with truthful text."""
        in_stock_skus = [sku for sku, r in self.store.items() if r["stock"] >= 5][:2]
        sku1, sku2 = in_stock_skus[0], in_stock_skus[1]

        seller = Seller(self.store, self.policy)
        seller.start("test_bundle_neg")
        resp = seller.respond({
            "round": 1,
            "type": "request",
            "items": [{"sku": sku1, "qty": 2, "unit_price": 100}, {"sku": sku2, "qty": 2, "unit_price": 100}],
            "text": "I want a bundle of both.",
        })

        self.assertEqual(resp["type"], "offer")
        self.assertEqual(len(resp["items"]), 2)

        # Every offered price must strictly respect policy bounds
        for it in resp["items"]:
            floor = self.state.floor_price(it["sku"])
            list_p = self.state.get_list_price(it["sku"])
            self.assertGreaterEqual(it["unit_price"], floor)
            self.assertLessEqual(it["unit_price"], list_p)

        # Text must be truthful and contain bundle wording
        self.assertIn("bundle discount", resp["text"].lower())

        # If buyer accepts the bundle in round 2 at offered prices
        buyer_accept_bid = resp["items"]
        resp2 = seller.respond({
            "round": 2,
            "type": "counter",
            "items": buyer_accept_bid,
            "text": "Agreed to your bundle price.",
        })
        self.assertEqual(resp2["type"], "accept")


if __name__ == "__main__":
    unittest.main()
