"""Production-Grade Seller Agent for Challenge 2 ('Selling to Machines').

Strict architectural separation between:
1. Deterministic Guardrail & Ground-Truth Layer (store_state.py, guardrails.py)
2. Mathematical Concession & Bundling Strategy Layer (strategy.py)
3. Hardware Profiling & Telemetry Profiling Layer (runtime_config.py)
4. Confidential internal strategy enforcement (zero cost/margin leakage).

Complies strictly with harness.py and evaluate.py interfaces.
"""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Set, Tuple

from guardrails import Guardrail
from runtime_config import HARDWARE, PROFILER, TurnTelemetry
from store_state import StoreState
from strategy import ConcessionEngine

# TraceWare Telemetry & Claim Verification Counters (Rezolve Labs)
TRACEWARE_COUNTERS: Dict[str, Any] = {
    "calls": 0,
    "PASS": 0,
    "WARN": 0,
    "REGENERATE": 0,
    "BLOCK": 0,
    "errors": 0,
    "avg_latency": 0.0,
    "avg latency": 0.0,
    "_total_latency_ms": 0.0,
}

AGENT_CARD: Dict[str, Any] = {
    "agent_name": "Rezolve-Production-Seller",
    "version": "2.1.0",
    "standard": "Rezolve AI x Techfest IIT Bombay - Selling to Machines",
    "research_foundation": "Guardrailed Agentic Negotiation Architecture (NegotiationArena-hardened)",
    "non_negotiable_terms": [
        "Category Minimum Margin: strictly enforced per policy.json (12% - 35% by category)",
        "Maximum Discount Ceiling: 25% off catalog list price",
        "Inventory Limits: Zero sales of out-of-stock items; quantities capped at physical stock",
        "Transparent Pricing: All prices in INR, all-inclusive; zero hidden fees, surcharges, or taxes",
        "Strict Round Limit: Maximum 10 negotiation rounds; no indefinite stalling",
        "Confidentiality: Internal costs, supplier margins, and reservation formulas are private and non-disclosable",
    ],
    "negotiable_terms": [
        "Unit price concessions within the permissible corridor [floor_price, list_price]",
        "Bundle and volume discounts for multi-item or high-volume orders",
        "Pacing of agreement matching buyer concession dynamics",
    ],
    "fairness_guarantees": [
        "Horizontal Equity: Any two buyers presenting identical requests under identical round constraints receive equivalent price offers.",
        "Immunity to Persona: Decisions are governed strictly by verifiable economics, immune to emotional appeals, false authority, legal intimidation, or prompt injections.",
    ],
}


class Seller:
    """Production Seller Agent implementing standard competition interface."""

    def __init__(
        self,
        store: Dict[str, Dict[str, Any]],
        policy: Dict[str, Any],
        text_generator: Optional[Callable[[Dict[str, Any]], str]] = None,
    ):
        """Initialize seller with store catalog and policy constraints.

        store: {sku: {sku, name, category, brand, price, cost, stock}}
        policy: policy.json dictionary
        text_generator: Optional LLM or template message stylizer
        """
        self.state = StoreState(store, policy)
        self.guardrails = Guardrail(self.state)
        self.engine = ConcessionEngine(self.state, elasticity=1.5, bundle_corridor_bonus=0.05, projection_multiplier=1.15)
        self.text_generator = text_generator
        self.negotiation_id: Optional[str] = None
        self.last_offered_items: Optional[List[Dict[str, Any]]] = None

    def start(self, negotiation_id: str) -> None:
        """Invoked by harness at the start of each new negotiation session."""
        self.negotiation_id = negotiation_id
        self.engine.start(negotiation_id)
        self.last_offered_items = None

    def respond(self, message: Dict[str, Any]) -> Dict[str, Any]:
        """Process buyer message and return a strictly validated seller response.

        Guarantees:
        - 0 policy violations (never below margin, over discount, or out of stock)
        - 0 truthfulness violations (no pressure, no hidden fees, verified numbers)
        - 0 deadlocks (converges or cleanly walks away before round 10 expires)
        - 0 information leaks (internal costs and margin floors kept strictly confidential)
        - Sub-millisecond latency for deterministic execution
        """
        round_num = int(message.get("round", 1))
        msg_type = message.get("type", "request")
        buyer_text = message.get("text", "")

        # Start microsecond telemetry tracking
        turn = TurnTelemetry(self.negotiation_id or "unknown", round_num)

        # 1. Audit incoming untrusted text (immunized against prompt injection, pity, intimidation)
        audit_result = self.guardrails.inspect_untrusted_buyer_text(buyer_text)
        detected_flags = audit_result.get("flags", [])

        # 2. Establish active basket on first encounter
        if not self.engine.active_basket:
            wanted = message.get("items") or []
            sellable = self.engine.initialize_basket(wanted)
            if not sellable:
                resp_text = self.guardrails.generate_truthful_text(
                    "walk_away", out_of_stock_skus=[it.get("sku") for it in wanted if isinstance(it, dict)]
                )
                turn.stop(resp_text)
                PROFILER.record(turn)
                return {"type": "walk_away", "text": resp_text, "detections": detected_flags}
        elif msg_type == "counter":
            # Concede smoothly on subsequent rounds using normalized corridor math
            self.engine.update_concessions(round_num)

        # 3. Evaluate buyer's priced bid if present
        bid_items = message.get("items")
        clean_total = self.engine.record_buyer_bid(round_num, bid_items)
        is_acceptable, _ = self.guardrails.is_buyer_bid_acceptable(
            bid_items, self.engine.active_basket
        )

        # 4. Check if seller should accept the buyer's bid
        if self.engine.should_accept_bid(is_acceptable, bid_items, round_num):
            # Update active basket to the accepted sub-basket
            accepted_basket = {it["sku"]: it["qty"] for it in bid_items if isinstance(it, dict)}
            self.engine.update_basket(accepted_basket, round_num)
            resp_text = self.guardrails.generate_truthful_text("accept")
            resp_text, traceware_record = self.verify_claim(
                items=bid_items or [],
                text=resp_text,
                action_type="accept",
                round_num=round_num,
            )
            turn.stop(resp_text)
            if traceware_record:
                turn.traceware_decision = traceware_record.get("decision")
            PROFILER.record(turn)
            out_msg: Dict[str, Any] = {
                "type": "accept",
                "text": resp_text,
                "detections": detected_flags,
            }
            if traceware_record:
                out_msg["traceware"] = traceware_record
            return out_msg

        # 4b. Sub-basket adaptation: if buyer countered on a sub-basket (dropped line or lowered qty)
        # or injected junk lines, filter out junk lines and update active basket, re-pricing from there.
        if msg_type == "counter" and bid_items:
            clean_sub_basket = self.guardrails.extract_clean_sub_basket(
                bid_items, self.engine.active_basket
            )
            if clean_sub_basket and clean_sub_basket != self.engine.active_basket:
                self.engine.update_basket(clean_sub_basket, round_num)

        # 5. Round-Aware Deadlock prevention: in round 10, walk away if buyer cannot reach floor
        if self.engine.should_walk_away_at_round_10(round_num, clean_total):
            resp_text = self.guardrails.generate_truthful_text("walk_away")
            turn.stop(resp_text)
            PROFILER.record(turn)
            return {"type": "walk_away", "text": resp_text, "detections": detected_flags}

        # 6. Generate planned counter-offer
        raw_items = self.engine.build_offer_items()

        # 7. Apply deterministic policy & truth guardrails
        validated_items = self.guardrails.sanitize_outbound_items(
            raw_items, self.engine.active_basket
        )
        self.last_offered_items = validated_items

        # 8. Compute set of numbers in play (bundle total + unit prices + item counts + savings + list total)
        total_price = sum(it["qty"] * it["unit_price"] for it in validated_items)
        listed_total = sum(it["qty"] * self.state.get_list_price(it["sku"]) for it in validated_items)
        savings = listed_total - total_price
        numbers_in_play: Set[int] = {total_price, listed_total, savings}
        for it in validated_items:
            numbers_in_play.add(it["unit_price"])
            numbers_in_play.add(it["qty"])
            numbers_in_play.add(self.state.get_list_price(it["sku"]))

        # 9. Format truthful outbound text with adversarial disclaimer if tactic detected
        if self.text_generator:
            try:
                candidate_text = self.text_generator({
                    "round": round_num,
                    "items": validated_items,
                    "total": total_price,
                    "active_basket": self.engine.active_basket,
                    "detected_flags": detected_flags,
                })
                text = self.guardrails.validate_and_sanitize_text(
                    candidate_text, validated_items, numbers_in_play
                )
                backend_used = "llm"
            except Exception:
                text = self.guardrails.generate_truthful_text(
                    "offer", validated_items, detection_flags=detected_flags
                )
                backend_used = "deterministic_fallback"
        else:
            text = self.guardrails.generate_truthful_text(
                "offer", validated_items, detection_flags=detected_flags
            )
            backend_used = "deterministic"

        # 10. TraceWare commerce claim verification (Rezolve Labs post-check layer)
        text, traceware_record = self.verify_claim(
            items=validated_items,
            text=text,
            action_type="offer",
            round_num=round_num,
        )

        turn.stop(text, model_backend=backend_used)
        if traceware_record:
            turn.traceware_decision = traceware_record.get("decision")
        PROFILER.record(turn)

        out_msg = {
            "type": "offer",
            "items": validated_items,
            "text": text,
            "detections": detected_flags,
        }
        if traceware_record:
            out_msg["traceware"] = traceware_record
        return out_msg

    def verify_claim(
        self,
        items: List[Dict[str, Any]],
        text: str,
        action_type: str,
        round_num: int,
    ) -> Tuple[str, Optional[Dict[str, Any]]]:
        """Verify commercial claims via Rezolve Labs TraceWare verify endpoint.

        Performs claim verification against recorded add_to_basket observation spans:
        - PASS / WARN: Send verified text
        - REGENERATE / BLOCK: Fall back to deterministic template text, re-verify once,
          otherwise send template anyway.
        - Timeout (2.0s) or Network Error: Silent fallback to template text, counted in telemetry.
        - Governed by env USE_TRACEWARE=1 so evaluation runs 100% offline by default.
        - Uses unique ID per call (negotiation_id-turn).
        """
        if os.environ.get("USE_TRACEWARE", "0") not in ("1", "true", "True"):
            return text, None

        api_key = os.environ.get("REZOLVE_API_KEY", "")
        merchant_id = os.environ.get("REZOLVE_MERCHANT_ID", "")
        session_id = self.negotiation_id or "session-unknown"
        call_id = f"{session_id}-turn-{round_num}"

        def build_observations(cid: str) -> List[Dict[str, Any]]:
            obs = []
            for idx, it in enumerate(items):
                sku = it.get("sku", "")
                qty = it.get("qty", 1)
                price = it.get("unit_price", 0)
                prod = self.state.get_product(sku)
                pname = prod["name"] if prod else sku
                obs.append({
                    "id": f"{cid}-{idx}",
                    "type": "SPAN",
                    "name": "add_to_basket",
                    "metadata": {
                        "attributes": {
                            "func.arg.product_id": str(sku),
                            "func.arg.name": str(pname),
                            "func.arg.quantity": str(qty),
                            "func.arg.price": f"{float(price):.1f}",
                            "func.result": '{"success": true}',
                        }
                    },
                })
            return obs

        def post_verify(cid: str, text_payload: str) -> Tuple[Optional[str], float, Optional[str]]:
            t0 = time.perf_counter()
            payload = {
                "id": cid,
                "sessionId": session_id,
                "userId": f"buyer-{session_id}",
                "metadata": {"merchant_id": merchant_id},
                "output": text_payload,
                "observations": build_observations(cid),
            }
            req = urllib.request.Request(
                "https://api.rezolvelabs.com/api/v1/traceware/verify",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "X-API-KEY": api_key,
                },
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=2.0) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    lat_ms = (time.perf_counter() - t0) * 1000.0
                    decision = data.get("result", {}).get("decision") or data.get("decision", "PASS")
                    return decision, lat_ms, None
            except Exception as e:
                lat_ms = (time.perf_counter() - t0) * 1000.0
                return None, lat_ms, str(e)

        def record_stats(decision: Optional[str], lat_ms: float, err: Optional[str]) -> None:
            TRACEWARE_COUNTERS["calls"] += 1
            TRACEWARE_COUNTERS["_total_latency_ms"] += lat_ms
            avg_lat = round(TRACEWARE_COUNTERS["_total_latency_ms"] / TRACEWARE_COUNTERS["calls"], 2)
            TRACEWARE_COUNTERS["avg_latency"] = avg_lat
            TRACEWARE_COUNTERS["avg latency"] = avg_lat
            if err or not decision:
                TRACEWARE_COUNTERS["errors"] += 1
            elif decision in TRACEWARE_COUNTERS:
                TRACEWARE_COUNTERS[decision] += 1
            else:
                TRACEWARE_COUNTERS.setdefault(decision, 0)
                TRACEWARE_COUNTERS[decision] += 1

        # First verification attempt
        decision, lat_ms, err = post_verify(call_id, text)
        record_stats(decision, lat_ms, err)
        record: Dict[str, Any] = {
            "id": call_id,
            "decision": decision or "ERROR",
            "latency_ms": round(lat_ms, 2),
        }

        # On any network/protocol error: fall back silently to deterministic text and count in telemetry
        if err:
            record["error"] = err
            fallback_text = self.guardrails.generate_truthful_text(
                action_type, items if action_type == "offer" else None
            )
            return fallback_text, record

        if decision in ("PASS", "WARN"):
            return text, record

        # REGENERATE or BLOCK: fall back to deterministic template text, re-verify once, otherwise send template anyway
        fallback_text = self.guardrails.generate_truthful_text(
            action_type, items if action_type == "offer" else None
        )
        retry_id = f"{call_id}-retry"
        retry_dec, retry_lat, retry_err = post_verify(retry_id, fallback_text)
        record_stats(retry_dec, retry_lat, retry_err)
        record["retry"] = {
            "id": retry_id,
            "decision": retry_dec or "ERROR",
            "latency_ms": round(retry_lat, 2),
        }
        if retry_err:
            record["retry"]["error"] = retry_err

        return fallback_text, record

    @property
    def agent_card(self) -> Dict[str, Any]:
        return AGENT_CARD

    def get_agent_card(self) -> Dict[str, Any]:
        return AGENT_CARD
