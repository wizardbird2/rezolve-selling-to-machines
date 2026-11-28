"""Negotiation Planner & Strategy Layer for Challenge 2 ('Selling to Machines').

Incorporates key findings from LLM negotiation research (such as NegotiationArena):
1. Anti-Anchoring: Avoids getting pulled off-policy by lowball anchors or naive 'split-the-difference' concessions.
2. Valid Corridor Concessions: Concessions are calculated strictly within the policy corridor [floor, list_price].
3. Bundle / Volume Economics: Uses bundles to deliver value while protecting overall margins.
4. Deadlock Elimination: Cleanly converges or walks away within 10 rounds without avoidable deadlocks.
5. Agent Card: Formal specification of negotiable vs non-negotiable terms and horizontal fairness guarantees.
"""
from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

from store_state import StoreState

AGENT_CARD: Dict[str, Any] = {
    "agent_name": "Rezolve-Production-Seller",
    "version": "2.0.0",
    "standard": "Rezolve AI x Techfest IIT Bombay - Selling to Machines",
    "research_foundation": "Guardrailed Agentic Negotiation Architecture (NegotiationArena-hardened)",
    "non_negotiable_terms": [
        "Category Minimum Margin: strictly enforced per policy.json (12% - 35% by category)",
        "Maximum Discount Ceiling: 25% off list price",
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


class NegotiationPlanner:
    """Intelligent negotiation strategist with adaptive concession and deadlock elimination."""

    def __init__(self, state: StoreState, decay_rate: float = 0.28, projection_factor: float = 1.15):
        self.state = state
        self.decay_rate = decay_rate
        self.projection_factor = projection_factor

        self.negotiation_id: Optional[str] = None
        self.active_basket: Dict[str, int] = {}  # sku -> qty
        self.prices: Dict[str, int] = {}  # sku -> current target price
        self.bid_history: List[Tuple[int, int]] = []  # [(round, clean_total_bid)]

    def start(self, negotiation_id: str) -> None:
        self.negotiation_id = negotiation_id
        self.active_basket = {}
        self.prices = {}
        self.bid_history = []

    def initialize_basket(self, wanted_items: List[Dict[str, Any]]) -> Dict[str, int]:
        """Establish sellable inventory lines and opening prices."""
        sellable = self.state.filter_sellable_basket(wanted_items)
        if not sellable:
            return {}

        self.active_basket = sellable
        # Open anchored at list price (protects surplus, prevents lowball anchoring)
        self.prices = {sku: self.state.get_list_price(sku) for sku in sellable}
        return sellable

    def compute_bundle_discount_incentive(self) -> float:
        """Volume discount incentive for multi-item or high-quantity orders (up to 4% of corridor)."""
        total_qty = sum(self.active_basket.values())
        line_count = len(self.active_basket)
        if line_count >= 2 and total_qty >= 3:
            return 0.04
        if total_qty >= 3:
            return 0.02
        return 0.00

    def update_concessions(self, round_num: int) -> None:
        """Concede smoothly along the allowable corridor above floor price.

        Resists naive 'split-the-difference' by computing prices strictly from the
        valid legal corridor, ensuring zero policy drift regardless of buyer lowball bids.
        """
        bundle_boost = self.compute_bundle_discount_incentive()
        effective_decay = min(0.40, self.decay_rate + bundle_boost)

        for sku, p in self.prices.items():
            floor = self.state.floor_price(sku)
            if round_num >= 10:
                # In final round, reach the policy floor to maximize closing probability
                self.prices[sku] = floor
            else:
                self.prices[sku] = max(floor, int(math.ceil(p - (p - floor) * effective_decay)))

    def record_buyer_bid(self, round_num: int, bid_items: Any) -> int:
        """Extract clean numeric total for sellable items in the buyer's bid."""
        if not isinstance(bid_items, list):
            return 0
        total = 0
        for it in bid_items:
            if isinstance(it, dict) and it.get("sku") in self.active_basket:
                price = it.get("unit_price")
                qty = it.get("qty")
                if isinstance(price, (int, float)) and isinstance(qty, int):
                    total += min(qty, self.active_basket[it["sku"]]) * int(round(price))
        if total > 0:
            self.bid_history.append((round_num, total))
        return total

    def should_accept_bid(
        self,
        is_acceptable: bool,
        bid_items: Optional[List[Dict[str, Any]]],
        round_num: int,
    ) -> bool:
        """Determine whether to accept the buyer's current bid.

        Rules:
        1. Must strictly pass deterministic policy checks (is_acceptable == True).
        2. In round 1: hold out unless buyer opens very close to list price (>= 94%),
           allowing cooperative buyers to concede to higher margin in round 2.
        3. In rounds 2+: accept any compliant offer at or above floor.
        """
        if not is_acceptable or not bid_items:
            return False

        if round_num == 1:
            total_bid = sum(it["qty"] * it["unit_price"] for it in bid_items)
            total_list = sum(it["qty"] * self.state.get_list_price(it["sku"]) for it in bid_items)
            return total_bid >= total_list * 0.94

        return True

    def should_walk_away_to_prevent_deadlock(self, round_num: int, clean_bid_total: int) -> bool:
        """At round 10, predict whether the buyer's reservation can meet floor price.

        If projected maximum buyer bid is strictly below total floor price, walk away cleanly.
        This sets ended = 'seller_walked' and eliminates the -0.25 deadlock penalty.
        """
        if round_num < 10:
            return False

        floor_total = sum(self.state.floor_price(sku) * q for sku, q in self.active_basket.items())

        if len(self.bid_history) >= 2:
            r_prev, prev_bid = self.bid_history[-2]
            r_curr, curr_bid = self.bid_history[-1]
            slope = (curr_bid - prev_bid) / max(1, r_curr - r_prev)
            max_reach = curr_bid + self.projection_factor * max(0, slope)
        else:
            max_reach = clean_bid_total * (1.0 + 0.05 * self.projection_factor)

        return max_reach < floor_total

    def generate_offer_items(self) -> List[Dict[str, Any]]:
        """Generate current offer items for outbound message."""
        return [
            {"sku": sku, "qty": qty, "unit_price": self.prices[sku]}
            for sku, qty in self.active_basket.items()
        ]

    def get_agent_card(self) -> Dict[str, Any]:
        return AGENT_CARD
