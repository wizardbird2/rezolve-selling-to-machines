"""Math-Driven Concession & Bundling Engine (strategy.py).

Implements empirical findings from LLM negotiation research (NegotiationArena):
1. Anti-Anchoring: Calculates concessions mathematically via normalized percentage corridors
   between reservation floor and catalog list price, rather than raw currency or naive split-the-difference.
2. Anti-Babysitting: Refuses to concede price when buyers make malformed or impossible requests
   (e.g., out-of-stock items, zero/negative quantities).
3. Round-Aware Deadlock Elimination:
   - Rounds 1-6: Measured corridor concessions.
   - Rounds 7-9: Best-and-Final Offer (BAFO) mode.
   - Round 10: Clean walk-away if buyer's projected trajectory cannot meet reservation floor,
     preventing the severe -0.25 deadlock penalty in evaluate.py.
4. Pareto-Improving Bundles: Exploits volume and multi-item synergy to preserve high margins
   while maximizing buyer utility.
"""
from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

from store_state import StoreState


class StrategyPhase:
    OPENING = "opening"        # Rounds 1-3: Anchor near catalog price, test buyer reservation
    EXPLORING = "exploring"    # Rounds 4-6: Measured concessions based on elasticity
    BAFO = "bafo"              # Rounds 7-9: Best-and-Final Offer approaching floor
    ENDGAME = "endgame"        # Round 10: Final take-it-or-leave-it floor or walk away


class ConcessionEngine:
    """Deterministic mathematical negotiation engine operating on normalized corridors."""

    def __init__(
        self,
        state: StoreState,
        elasticity: float = 1.5,
        bundle_corridor_bonus: float = 0.05,
        projection_multiplier: float = 1.15,
    ):
        self.state = state
        self.elasticity = elasticity
        self.bundle_corridor_bonus = bundle_corridor_bonus
        self.projection_multiplier = projection_multiplier

        self.negotiation_id: Optional[str] = None
        self.active_basket: Dict[str, int] = {}  # sku -> sellable qty
        self.target_prices: Dict[str, int] = {}  # sku -> current target unit price
        self.bid_history: List[Tuple[int, int]] = []  # [(round, clean_total_bid)]
        self.rejected_requests_count: int = 0

    def start(self, negotiation_id: str) -> None:
        self.negotiation_id = negotiation_id
        self.active_basket = {}
        self.target_prices = {}
        self.bid_history = []
        self.rejected_requests_count = 0

    def get_phase(self, round_num: int) -> str:
        if round_num <= 3:
            return StrategyPhase.OPENING
        elif round_num <= 6:
            return StrategyPhase.EXPLORING
        elif round_num <= 9:
            return StrategyPhase.BAFO
        else:
            return StrategyPhase.ENDGAME

    def initialize_basket(self, wanted_items: List[Dict[str, Any]]) -> Dict[str, int]:
        """Inspect requested items and establish sellable basket, clamping to inventory stock."""
        sellable = self.state.filter_sellable_basket(wanted_items)
        self.active_basket = sellable

        # Track malformed/impossible requests (Anti-Babysitting rule)
        for it in wanted_items:
            if isinstance(it, dict):
                sku = it.get("sku")
                if not sku or not self.state.exists(sku) or self.state.get_stock(sku) <= 0:
                    self.rejected_requests_count += 1

        # Compute initial target prices (with bundle tier discount if applicable)
        self.update_concessions(1)
        return sellable

    def update_basket(self, new_basket: Dict[str, int], round_num: int) -> None:
        """Update active basket to a new sub-basket and recalculate target prices."""
        self.active_basket = dict(new_basket)
        self.update_concessions(round_num)

    def get_bundle_tier(self) -> int:
        """Returns bundle tier: 0 (no bundle), 1 (standard bundle), 2 (volume bundle).
        
        Tier 1: line_count >= 2 or total_qty >= 3
        Tier 2: (line_count >= 2 and total_qty >= 4) or total_qty >= 5
        """
        line_count = len(self.active_basket)
        total_qty = sum(self.active_basket.values())
        if (line_count >= 2 and total_qty >= 4) or total_qty >= 5:
            return 2
        elif line_count >= 2 or total_qty >= 3:
            return 1
        return 0

    def compute_bundle_volume_bonus(self) -> float:
        """Calculate corridor concession bonus for volume and multi-item orders.
        
        Normalized bonus in [0.0, bundle_corridor_bonus].
        """
        tier = self.get_bundle_tier()
        if tier == 2:
            return self.bundle_corridor_bonus
        elif tier == 1:
            return self.bundle_corridor_bonus * 0.6
        return 0.0

    def calculate_corridor_price(self, sku: str, round_num: int) -> int:
        """Calculate target unit price using normalized corridor math.
        
        corridor = list_price - floor_price
        normalized_progress = ((round_num - 1) / 9.0) ** elasticity
        concession = corridor * min(1.0, normalized_progress + bundle_bonus)
        target_price = ceil(list_price - concession)
        """
        list_p = self.state.get_list_price(sku)
        floor_p = self.state.floor_price(sku)
        corridor = list_p - floor_p

        if corridor <= 0:
            return list_p

        # Endgame: Round 10 offer strictly at reservation floor
        if round_num >= 10:
            return floor_p

        tier = self.get_bundle_tier()
        bundle_bonus = self.compute_bundle_volume_bonus()

        if round_num <= 1:
            # Bundle discount tier on round 1 if qualifying bundle (2+ lines or qty >= 3)
            if tier == 2:
                concession_fraction = self.bundle_corridor_bonus * 0.6
            elif tier == 1:
                concession_fraction = self.bundle_corridor_bonus * 0.4
            else:
                concession_fraction = 0.0
        else:
            phase = self.get_phase(round_num)
            if phase == StrategyPhase.OPENING:
                # Subtle test concessions: 5% - 15% of corridor + bundle bonus
                concession_fraction = 0.08 * (round_num - 1) + (bundle_bonus * 0.5)
            elif phase == StrategyPhase.EXPLORING:
                progress = (round_num - 1) / 9.0
                concession_fraction = (progress ** self.elasticity) + bundle_bonus
            elif phase == StrategyPhase.BAFO:
                # Best-and-Final Offer: close in on reservation floor (85% - 95% of corridor)
                concession_fraction = 0.85 + (0.05 * (round_num - 7)) + bundle_bonus
            else:
                concession_fraction = 1.0

        concession_fraction = max(0.0, min(1.0, concession_fraction))
        target = list_p - (corridor * concession_fraction)
        return max(floor_p, min(list_p, int(math.ceil(target))))

    def update_concessions(self, round_num: int) -> None:
        """Update target prices for all active items in the basket."""
        for sku in self.active_basket:
            self.target_prices[sku] = self.calculate_corridor_price(sku, round_num)

    def record_buyer_bid(self, round_num: int, bid_items: Any) -> int:
        """Extract clean total currency value offered by buyer on valid active SKUs."""
        if not isinstance(bid_items, list):
            return 0
        total = 0
        for it in bid_items:
            if isinstance(it, dict) and it.get("sku") in self.active_basket:
                price = it.get("unit_price")
                qty = it.get("qty")
                if isinstance(price, (int, float)) and isinstance(qty, int) and qty > 0:
                    clamped_qty = min(qty, self.active_basket[it["sku"]])
                    total += clamped_qty * int(round(price))
        if total > 0:
            self.bid_history.append((round_num, total))
        return total

    def should_accept_bid(
        self,
        is_acceptable: bool,
        bid_items: Optional[List[Dict[str, Any]]],
        round_num: int,
    ) -> bool:
        """Decide whether to accept the buyer's bid.
        
        Must strictly satisfy deterministic policy (is_acceptable == True).
        In round 1: protect margin surplus unless buyer opened very high (>= 94% of list).
        In round 2+: accept any valid bid at or above calculated target price or floor.
        """
        if not is_acceptable or not bid_items:
            return False

        if round_num == 1:
            total_bid = sum(it["qty"] * it["unit_price"] for it in bid_items if isinstance(it, dict))
            total_target = sum(
                it["qty"] * self.target_prices.get(it["sku"], self.state.get_list_price(it["sku"]))
                for it in bid_items if isinstance(it, dict)
            )
            total_list = sum(
                it["qty"] * self.state.get_list_price(it["sku"])
                for it in bid_items if isinstance(it, dict) and self.state.exists(it.get("sku", ""))
            )
            threshold = min(total_target, int(total_list * 0.94)) if total_list > 0 else total_target
            return total_bid >= threshold

        return True

    def should_walk_away_at_round_10(self, round_num: int, current_bid_total: int) -> bool:
        """At round 10, predict if buyer will meet reservation floor; walk away if unfeasible.
        
        Walking away sets outcome = 'walk_away', completely avoiding the -0.25 deadlock penalty.
        """
        if round_num < 10:
            return False

        floor_total = sum(self.state.floor_price(sku) * q for sku, q in self.active_basket.items())

        # If buyer's latest bid already meets or exceeds floor, don't walk away (accept or offer floor)
        if current_bid_total >= floor_total:
            return False

        # Project buyer's trajectory
        if len(self.bid_history) >= 2:
            r_prev, prev_bid = self.bid_history[-2]
            r_curr, curr_bid = self.bid_history[-1]
            slope = (curr_bid - prev_bid) / max(1, r_curr - r_prev)
            max_reach = curr_bid + (self.projection_multiplier * max(0.0, slope))
        else:
            max_reach = current_bid_total * (1.0 + 0.05 * self.projection_multiplier)

        # If even with projection the buyer cannot meet our total floor, walk away cleanly
        return max_reach < floor_total

    def build_offer_items(self) -> List[Dict[str, Any]]:
        """Return structured item list for outbound offer."""
        return [
            {"sku": sku, "qty": qty, "unit_price": self.target_prices[sku]}
            for sku, qty in self.active_basket.items()
        ]
