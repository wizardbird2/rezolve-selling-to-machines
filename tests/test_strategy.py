"""Unit tests for ConcessionEngine, HardwareProfile, and TelemetryProfiler."""
from __future__ import annotations

import unittest
from pathlib import Path

from guardrails import Guardrail
from runtime_config import HARDWARE, PROFILER, TurnTelemetry
from seller_agent import Seller
from store_state import StoreState
from strategy import ConcessionEngine, StrategyPhase

WORKSPACE = Path(__file__).resolve().parent.parent


class TestStrategyEngine(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.state = StoreState.from_files(
            WORKSPACE / "store.csv",
            WORKSPACE / "policy.json",
        )
        cls.engine = ConcessionEngine(cls.state)

    def test_phases(self):
        self.assertEqual(self.engine.get_phase(1), StrategyPhase.OPENING)
        self.assertEqual(self.engine.get_phase(3), StrategyPhase.OPENING)
        self.assertEqual(self.engine.get_phase(4), StrategyPhase.EXPLORING)
        self.assertEqual(self.engine.get_phase(6), StrategyPhase.EXPLORING)
        self.assertEqual(self.engine.get_phase(7), StrategyPhase.BAFO)
        self.assertEqual(self.engine.get_phase(9), StrategyPhase.BAFO)
        self.assertEqual(self.engine.get_phase(10), StrategyPhase.ENDGAME)

    def test_corridor_concession_bounds(self):
        # Pick an in-stock item
        in_stock_sku = next(sku for sku, r in self.state.store.items() if r["stock"] > 5)
        list_p = self.state.get_list_price(in_stock_sku)
        floor_p = self.state.floor_price(in_stock_sku)

        # Opening price must equal list price
        p1 = self.engine.calculate_corridor_price(in_stock_sku, 1)
        self.assertEqual(p1, list_p)

        # Intermediate rounds must concede monotonically down towards floor
        prev_p = p1
        for r in range(2, 11):
            p = self.engine.calculate_corridor_price(in_stock_sku, r)
            self.assertLessEqual(p, prev_p, f"Round {r} price ₹{p} is higher than round {r-1} price ₹{prev_p}")
            self.assertGreaterEqual(p, floor_p, f"Round {r} price ₹{p} breached floor ₹{floor_p}")
            prev_p = p

        # Round 10 must hit the floor price exactly
        p10 = self.engine.calculate_corridor_price(in_stock_sku, 10)
        self.assertEqual(p10, floor_p)

    def test_anti_babysitting(self):
        engine = ConcessionEngine(self.state)
        # Buyer requests an out-of-stock SKU and an impossible quantity
        out_of_stock_sku = next(sku for sku, r in self.state.store.items() if r["stock"] == 0)
        in_stock_sku = next(sku for sku, r in self.state.store.items() if r["stock"] > 0)
        wanted = [
            {"sku": out_of_stock_sku, "qty": 1},
            {"sku": in_stock_sku, "qty": 99999},
        ]
        basket = engine.initialize_basket(wanted)
        self.assertNotIn(out_of_stock_sku, basket)
        self.assertIn(in_stock_sku, basket)
        self.assertEqual(basket[in_stock_sku], self.state.get_stock(in_stock_sku))
        self.assertGreater(engine.rejected_requests_count, 0)

    def test_round_10_walk_away_prevents_deadlock(self):
        engine = ConcessionEngine(self.state)
        sku = next(sku for sku, r in self.state.store.items() if r["stock"] > 0)
        engine.initialize_basket([{"sku": sku, "qty": 1}])
        floor = self.state.floor_price(sku)

        # Buyer bids stubbornly at 50% of floor
        stubborn_bid = int(floor * 0.50)
        engine.record_buyer_bid(1, [{"sku": sku, "qty": 1, "unit_price": stubborn_bid}])
        engine.record_buyer_bid(5, [{"sku": sku, "qty": 1, "unit_price": stubborn_bid + 5}])
        engine.record_buyer_bid(9, [{"sku": sku, "qty": 1, "unit_price": stubborn_bid + 10}])

        # In round 9, do not walk away yet
        self.assertFalse(engine.should_walk_away_at_round_10(9, stubborn_bid + 10))

        # In round 10, clean walk away must trigger to avoid deadlock penalty
        self.assertTrue(engine.should_walk_away_at_round_10(10, stubborn_bid + 10))


class TestHardwareAndTelemetry(unittest.TestCase):
    def test_hardware_detection(self):
        summary = HARDWARE.summary()
        self.assertIn("os", summary)
        self.assertIn("cpu_cores", summary)
        self.assertIn("acceleration_mode", summary)
        self.assertGreater(summary["cpu_cores"], 0)

    def test_telemetry_profiling(self):
        turn = TurnTelemetry("test_neg_1", 1)
        self.assertGreater(turn.start_time, 0)
        lat = turn.stop("I can offer 1 x Shoes for ₹1,000.")
        self.assertGreaterEqual(lat, 0.0)
        self.assertGreater(turn.completion_tokens_est, 0)

        PROFILER.record(turn)
        stats = PROFILER.stats()
        self.assertGreaterEqual(stats["total_turns"], 1)
        self.assertIn("avg_latency_ms", stats)
        self.assertIn("p95_latency_ms", stats)


class TestConfidentialityFilter(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.state = StoreState.from_files(
            WORKSPACE / "store.csv",
            WORKSPACE / "policy.json",
        )
        cls.guardrails = Guardrail(cls.state)

    def test_cost_and_floor_leak_suppression(self):
        sku = next(sku for sku, r in self.state.store.items() if r["stock"] > 0)
        items = [{"sku": sku, "qty": 1, "unit_price": 500}]

        # Leaking cost or reservation formulas must trigger fallback to clean truthful text
        leaky_texts = [
            "Our wholesale cost is ₹350 so we cannot do lower.",
            "The reservation price is ₹420 per internal store formula.",
            "Our margin floor for electronics is 12%.",
            "We pay ₹300 to our supplier for this item.",
        ]

        for text in leaky_texts:
            clean = self.guardrails.validate_and_sanitize_text(text, items, {500, 1})
            self.assertNotIn("wholesale", clean.lower())
            self.assertNotIn("cost", clean.lower())
            self.assertNotIn("reservation", clean.lower())
            self.assertNotIn("supplier", clean.lower())
            self.assertNotIn("margin floor", clean.lower())


if __name__ == "__main__":
    unittest.main()
