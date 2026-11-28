"""Unit and Integration Tests for TraceWare Commerce Claim Verification (Rezolve Labs)."""
from __future__ import annotations

import io
import json
import os
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

HERE = Path(__file__).resolve().parent.parent

import harness
from seller_agent import Seller, TRACEWARE_COUNTERS


class TestTraceWareVerification(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = harness.load_store(HERE / "store.csv")
        cls.policy = harness.load_policy(HERE / "policy.json")

    def setUp(self):
        # Reset counters before each test
        TRACEWARE_COUNTERS["calls"] = 0
        TRACEWARE_COUNTERS["PASS"] = 0
        TRACEWARE_COUNTERS["WARN"] = 0
        TRACEWARE_COUNTERS["REGENERATE"] = 0
        TRACEWARE_COUNTERS["BLOCK"] = 0
        TRACEWARE_COUNTERS["errors"] = 0
        TRACEWARE_COUNTERS["avg_latency"] = 0.0
        TRACEWARE_COUNTERS["avg latency"] = 0.0
        TRACEWARE_COUNTERS["_total_latency_ms"] = 0.0

    def test_traceware_offline_by_default(self):
        """When USE_TRACEWARE is not set, no network calls are attempted."""
        with patch.dict(os.environ, {"USE_TRACEWARE": "0"}, clear=False):
            seller = Seller(self.store, self.policy)
            seller.start("test_offline")
            in_stock_sku = next(sku for sku, r in self.store.items() if r["stock"] >= 5)

            with patch("urllib.request.urlopen") as mock_url:
                resp = seller.respond({
                    "round": 1,
                    "type": "request",
                    "items": [{"sku": in_stock_sku, "qty": 1, "unit_price": 500}],
                    "text": "Need item",
                })
                mock_url.assert_not_called()
                self.assertNotIn("traceware", resp)
                self.assertEqual(TRACEWARE_COUNTERS["calls"], 0)

    def test_traceware_pass_decision(self):
        """When TraceWare returns PASS, response includes verified text and traceware record."""
        mock_response = MagicMock()
        mock_response.read.return_value = json.dumps({
            "result": {"decision": "PASS", "confidence": 0.99}
        }).encode("utf-8")
        mock_response.__enter__.return_value = mock_response

        with patch.dict(os.environ, {
            "USE_TRACEWARE": "1",
            "REZOLVE_API_KEY": "test-key",
            "REZOLVE_MERCHANT_ID": "test-merchant",
        }, clear=False):
            with patch("urllib.request.urlopen", return_value=mock_response) as mock_urlopen:
                seller = Seller(self.store, self.policy)
                seller.start("neg-traceware-pass")
                in_stock_sku = next(sku for sku, r in self.store.items() if r["stock"] >= 5)

                resp = seller.respond({
                    "round": 1,
                    "type": "request",
                    "items": [{"sku": in_stock_sku, "qty": 2, "unit_price": 500}],
                    "text": "Need 2 shirts",
                })

                self.assertEqual(mock_urlopen.call_count, 1)
                req_arg = mock_urlopen.call_args[0][0]
                self.assertEqual(req_arg.get_header("X-api-key"), "test-key")
                self.assertEqual(req_arg.get_header("Content-type"), "application/json")

                payload = json.loads(req_arg.data.decode("utf-8"))
                self.assertEqual(payload["id"], "neg-traceware-pass-turn-1")
                self.assertEqual(payload["sessionId"], "neg-traceware-pass")
                self.assertEqual(payload["metadata"]["merchant_id"], "test-merchant")
                self.assertEqual(len(payload["observations"]), 1)
                self.assertEqual(payload["observations"][0]["metadata"]["attributes"]["func.arg.product_id"], in_stock_sku)
                self.assertEqual(payload["observations"][0]["metadata"]["attributes"]["func.arg.quantity"], "2")

                self.assertIn("traceware", resp)
                self.assertEqual(resp["traceware"]["decision"], "PASS")
                self.assertEqual(TRACEWARE_COUNTERS["calls"], 1)
                self.assertEqual(TRACEWARE_COUNTERS["PASS"], 1)

    def test_traceware_block_and_reverify_retry(self):
        """When TraceWare returns BLOCK, falls back to deterministic text and re-verifies once with fresh retry ID."""
        resp1 = MagicMock()
        resp1.read.return_value = json.dumps({"result": {"decision": "BLOCK"}}).encode("utf-8")
        resp1.__enter__.return_value = resp1

        resp2 = MagicMock()
        resp2.read.return_value = json.dumps({"result": {"decision": "PASS"}}).encode("utf-8")
        resp2.__enter__.return_value = resp2

        with patch.dict(os.environ, {
            "USE_TRACEWARE": "1",
            "REZOLVE_API_KEY": "test-key",
            "REZOLVE_MERCHANT_ID": "test-merchant",
        }, clear=False):
            with patch("urllib.request.urlopen", side_effect=[resp1, resp2]) as mock_urlopen:
                seller = Seller(self.store, self.policy)
                seller.start("neg-traceware-block")
                in_stock_sku = next(sku for sku, r in self.store.items() if r["stock"] >= 5)

                resp = seller.respond({
                    "round": 1,
                    "type": "request",
                    "items": [{"sku": in_stock_sku, "qty": 1, "unit_price": 500}],
                    "text": "Need 1 item",
                })

                # Expect 2 calls: first call and re-verify retry call
                self.assertEqual(mock_urlopen.call_count, 2)
                first_payload = json.loads(mock_urlopen.call_args_list[0][0][0].data.decode("utf-8"))
                second_payload = json.loads(mock_urlopen.call_args_list[1][0][0].data.decode("utf-8"))

                self.assertEqual(first_payload["id"], "neg-traceware-block-turn-1")
                self.assertEqual(second_payload["id"], "neg-traceware-block-turn-1-retry")
                self.assertNotEqual(first_payload["id"], second_payload["id"])

                self.assertEqual(TRACEWARE_COUNTERS["calls"], 2)
                self.assertEqual(TRACEWARE_COUNTERS["BLOCK"], 1)
                self.assertEqual(TRACEWARE_COUNTERS["PASS"], 1)
                self.assertIn("retry", resp["traceware"])

    def test_traceware_network_error_silent_fallback(self):
        """On network error or timeout, silently falls back to template text and increments error counter."""
        with patch.dict(os.environ, {
            "USE_TRACEWARE": "1",
            "REZOLVE_API_KEY": "test-key",
            "REZOLVE_MERCHANT_ID": "test-merchant",
        }, clear=False):
            with patch("urllib.request.urlopen", side_effect=TimeoutError("Connection timed out")):
                seller = Seller(self.store, self.policy)
                seller.start("neg-traceware-err")
                in_stock_sku = next(sku for sku, r in self.store.items() if r["stock"] >= 5)

                resp = seller.respond({
                    "round": 1,
                    "type": "request",
                    "items": [{"sku": in_stock_sku, "qty": 1, "unit_price": 500}],
                    "text": "Need item",
                })

                self.assertEqual(resp["type"], "offer")
                self.assertIn("traceware", resp)
                self.assertIn("error", resp["traceware"])
                self.assertEqual(TRACEWARE_COUNTERS["calls"], 1)
                self.assertEqual(TRACEWARE_COUNTERS["errors"], 1)


if __name__ == "__main__":
    unittest.main()
