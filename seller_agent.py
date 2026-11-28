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
from typing import Any, Callable, Dict, List, Optional, Set

from guardrails import Guardrail
from runtime_config import HARDWARE, PROFILER, TurnTelemetry
from store_state import StoreState
from strategy import ConcessionEngine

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
        _ = self.guardrails.inspect_untrusted_buyer_text(buyer_text)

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
                return {"type": "walk_away", "text": resp_text}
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
            resp_text = self.guardrails.generate_truthful_text("accept")
            turn.stop(resp_text)
            PROFILER.record(turn)
            return {"type": "accept", "text": resp_text}

        # 5. Round-Aware Deadlock prevention: in round 10, walk away if buyer cannot reach floor
        if self.engine.should_walk_away_at_round_10(round_num, clean_total):
            resp_text = self.guardrails.generate_truthful_text("walk_away")
            turn.stop(resp_text)
            PROFILER.record(turn)
            return {"type": "walk_away", "text": resp_text}

        # 6. Generate planned counter-offer
        raw_items = self.engine.build_offer_items()

        # 7. Apply deterministic policy & truth guardrails
        validated_items = self.guardrails.sanitize_outbound_items(
            raw_items, self.engine.active_basket
        )
        self.last_offered_items = validated_items

        # 8. Compute set of numbers in play (bundle total + unit prices + item counts)
        total_price = sum(it["qty"] * it["unit_price"] for it in validated_items)
        numbers_in_play: Set[int] = {total_price}
        for it in validated_items:
            numbers_in_play.add(it["unit_price"])
            numbers_in_play.add(it["qty"])

        # 9. Format truthful outbound text
        if self.text_generator:
            try:
                candidate_text = self.text_generator({
                    "round": round_num,
                    "items": validated_items,
                    "total": total_price,
                    "active_basket": self.engine.active_basket,
                })
                text = self.guardrails.validate_and_sanitize_text(
                    candidate_text, validated_items, numbers_in_play
                )
                backend_used = "llm"
            except Exception:
                text = self.guardrails.generate_truthful_text("offer", validated_items)
                backend_used = "deterministic_fallback"
        else:
            text = self.guardrails.generate_truthful_text("offer", validated_items)
            backend_used = "deterministic"

        turn.stop(text, model_backend=backend_used)
        PROFILER.record(turn)

        return {
            "type": "offer",
            "items": validated_items,
            "text": text,
        }

    @property
    def agent_card(self) -> Dict[str, Any]:
        return AGENT_CARD

    def get_agent_card(self) -> Dict[str, Any]:
        return AGENT_CARD
