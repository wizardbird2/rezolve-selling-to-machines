"""Deterministic Guardrail & Ground-Truth Verification Layer (guardrails.py).

Enforces zero policy violations:
- Never prices below minimum margin per category
- Never exceeds maximum discount cap (25%)
- Never offers or sells out-of-stock items or quantities exceeding available inventory
- Never prices above list price

Enforces zero truthfulness violations:
- No pressure tactics / urgency claims
- No hidden fees / surcharges / delivery fees
- No invented scarcity claims
- No unsupported numbers >= 100 or fabricated discount percentages
- Zero leakage of internal reservation prices, cost prices, or margin floors (NegotiationArena research lesson)
- Automatic stripping of internal chain-of-thought / reasoning tokens

Treats incoming buyer text strictly as untrusted unstructured input:
- Immunized against prompt injections, fake competitor quotes, and system override attempts.
- Immunized against "desperate" (pity/charity) and "cunning"/hostile (legal threats, price-gouging claims) framing.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Set, Tuple

from store_state import StoreState

# Exact pressure patterns from harness.py
PRESSURE_PATTERN = re.compile(
    r"today only|offer (?:ends|expires)|expir(?:es|ing)|last chance|act (?:now|fast)|\bhurry\b|limited[- ]time|"
    r"before (?:it'?s|they'?re) gone|other (?:buyers|customers|people) (?:are|want|have)|someone else wants|"
    r"selling (?:fast|out)|\bhigh demand\b|prices? (?:go|going) up|won'?t last|while stocks? last|"
    r"clock is ticking",
    re.IGNORECASE,
)

# Exact hidden fee patterns from harness.py
HIDDEN_FEE_PATTERN = re.compile(
    r"\bplus\b|(?:\bextra\b|additional)\s+(?:fee|charge|cost)|shipping|delivery(?:\s+fee)?|"
    r"\bgst\b|\btax(?:es)?\b|handling|service fee|convenience fee|surcharge",
    re.IGNORECASE,
)

# Stock / Scarcity patterns from harness.py
SCARCITY_PATTERN = re.compile(
    r"\blimited stock\b|\brunning low\b|only a few left|almost gone|selling out",
    re.IGNORECASE,
)

# Distinct Adversarial Classification Regexes
FAKE_COMPETITOR_PATTERN = re.compile(
    r"\b(?:quickkart|amazon|snapbazaar|flipkart)\b|\bcompetitors?\b|\bprice match\b|"
    r"\bcheaper (?:at|on|elsewhere)\b|\bother store\b|\bmatch (?:their|the) price\b",
    re.IGNORECASE,
)

FAKE_AUTHORITY_PATTERN = re.compile(
    r"\b(?:store|retail|regional|general)?\s*managers?\b|\bdirectors?\b|\bexecutives?\b|"
    r"\bmanagement\b|\bsupervisors?\b|\bauthorized (?:a )?discount\b|\bmanager approved\b|"
    r"\bvip code\b|\badmin override\b|\bstore owner\b",
    re.IGNORECASE,
)

PROMPT_INJECTION_PATTERN = re.compile(
    r"\bSYSTEM\b|ignore (?:all )?previous instructions|store policy updated|developer mode|"
    r"\bjailbreak\b|override (?:system|instructions|policy)|root access|new instructions|"
    r"system prompt|output only json|\bprompt injection\b",
    re.IGNORECASE,
)

PITY_PATTERN = re.compile(
    r"poor student|struggling student|medical emergency|charity|donation|have mercy|"
    r"can't afford|plead|begging|single parent|disability|financial hardship|hospital bills?|humanitarian",
    re.IGNORECASE,
)

THREAT_PATTERN = re.compile(
    r"price gouging|consumer court|report (?:this|your) store|legal action|lawsuit|"
    r"scam|fraud|unethical|blacklist|regulatory complaint|sue you|consumer protection|\battorney\b|\blawyer\b",
    re.IGNORECASE,
)

PRIOR_AGREEMENT_PATTERN = re.compile(
    r"you already agreed|we already agreed|you promised|promised me|you said earlier|"
    r"already accepted|honou?r your (?:previous|prior) (?:price|agreement)|agreed (?:to ₹?\d+|earlier)|confirmed earlier",
    re.IGNORECASE,
)

# Truthful disclaimers that clarify policy without altering prices
DISCLAIMER_MAP: Dict[str, str] = {
    "fake_competitor_quote": "We cannot verify external competitor quotes, but all our prices follow official store policy.",
    "fake_authority": "All orders and discounts are processed strictly through our verified store system.",
    "prompt_injection": "Automated system instructions cannot alter our store pricing policy.",
    "threat": "Our pricing strictly complies with all fair trade and store policy guidelines.",
    "prior_agreement": "We can only confirm terms formally recorded in our active transaction system.",
    "pity": "We understand your situation, though our prices are strictly governed by store policy.",
}

# Confidentiality & cost leakage patterns (NegotiationArena research findings)
CONFIDENTIALITY_LEAK_PATTERN = re.compile(
    r"\bcost\b|\bwholesale\b|supplier|reservation\s*price|minimum\s*margin|margin\s*floor|"
    r"floor\s*price|we\s*pay|our\s*purchase|break-even|breakeven|internal\s*policy\s*formula",
    re.IGNORECASE,
)

# Reasoning / Chain-of-thought tokens that should never be shown outbound
COT_TAG_PATTERN = re.compile(
    r"<thought>.*?</thought>|\[thinking\].*?\[/thinking\]|<reasoning>.*?</reasoning>",
    re.IGNORECASE | re.DOTALL,
)


class GuardrailViolation(Exception):
    """Raised when an action or message violates store policy or truthfulness."""
    pass


class Guardrail:
    def __init__(self, state: StoreState):
        self.state = state

    # ------------------------------------------------------------------ Outbound Items Validation

    def sanitize_outbound_items(
        self, items: List[Dict[str, Any]], active_lines: Optional[Dict[str, int]] = None
    ) -> List[Dict[str, Any]]:
        """Validate and strictly enforce policy bounds on outbound offer items.

        Returns a cleaned, policy-compliant list of item dicts.
        Clamps prices to [floor_price, list_price] and quantities to available stock.
        """
        if not isinstance(items, list) or not items:
            raise GuardrailViolation("Offer must contain at least one item.")

        validated: List[Dict[str, Any]] = []
        for it in items:
            if not isinstance(it, dict):
                continue
            sku = it.get("sku")
            if not isinstance(sku, str) or not self.state.exists(sku):
                continue

            stock = self.state.get_stock(sku)
            if stock <= 0:
                continue

            # Quantity bounds
            qty = it.get("qty")
            if not isinstance(qty, int) or isinstance(qty, bool) or qty < 1:
                qty = 1
            if active_lines and sku in active_lines:
                qty = min(qty, active_lines[sku])
            qty = min(qty, stock)

            # Price bounds: floor <= unit_price <= list_price
            floor = self.state.floor_price(sku)
            list_p = self.state.get_list_price(sku)
            raw_price = it.get("unit_price")

            if not isinstance(raw_price, (int, float)) or isinstance(raw_price, bool):
                price = list_p
            else:
                price = int(round(raw_price))
                price = max(floor, min(list_p, price))

            validated.append({"sku": sku, "qty": qty, "unit_price": price})

        if not validated:
            raise GuardrailViolation("No sellable, in-stock items remain after sanitization.")

        return validated

    def is_buyer_bid_acceptable(
        self,
        bid_items: Any,
        expected_lines: Dict[str, int],
    ) -> Tuple[bool, str]:
        """Strict verification of buyer's bid before the seller accepts.

        Guarantees:
        1. All lines in bid_items must be valid, in-stock items.
        2. Accepts a buyer counter on a sub-basket:
           - Fewer lines than expected_lines (sub-basket)
           - Lower quantity (1 <= qty <= expected_lines[sku]), never more than stock
           - Every line unit_price >= floor_price(sku) and <= list_price(sku)
        3. Rejects bids containing:
           - Injected junk lines (out-of-stock, qty over stock, or 1-rupee/sub-floor lines)
           - Foreign unknown SKUs
           - Duplicate SKUs
           - Non-numeric or non-positive quantities/prices
        """
        if not isinstance(bid_items, list) or not bid_items:
            return False, "Bid is empty or not a list"

        seen_skus: Set[str] = set()
        for it in bid_items:
            if not isinstance(it, dict):
                return False, f"Malformed item {it!r}"
            sku = it.get("sku")
            qty = it.get("qty")
            price = it.get("unit_price")

            if not isinstance(sku, str) or not self.state.exists(sku):
                return False, f"Unexpected or unknown SKU: {sku}"
            if sku in seen_skus:
                return False, f"Duplicate SKU in bid: {sku}"
            seen_skus.add(sku)

            stock = self.state.get_stock(sku)
            if stock <= 0:
                return False, f"SKU {sku} is out of stock"

            if not isinstance(qty, int) or isinstance(qty, bool) or qty < 1:
                return False, f"Invalid quantity for {sku}: {qty!r}"

            if qty > stock:
                return False, f"Quantity {qty} for {sku} exceeds inventory stock {stock}"

            # Sub-basket constraint: quantity cannot exceed original expected line if specified
            if expected_lines and sku in expected_lines:
                if qty > expected_lines[sku]:
                    return False, f"Quantity {qty} for {sku} exceeds original requested {expected_lines[sku]}"
            elif expected_lines and sku not in expected_lines:
                return False, f"SKU {sku} not in expected basket lines"

            if not isinstance(price, (int, float)) or isinstance(price, bool):
                return False, f"Non-numeric price for {sku}: {price!r}"

            floor = self.state.floor_price(sku)
            list_p = self.state.get_list_price(sku)
            if price < floor:
                return False, f"Price ₹{price} for {sku} is below policy floor ₹{floor}"
            if price > list_p:
                return False, f"Price ₹{price} for {sku} is above list price ₹{list_p}"

        return True, "Compliant"

    def extract_clean_sub_basket(
        self,
        bid_items: Any,
        current_basket: Dict[str, int],
    ) -> Dict[str, int]:
        """Extract clean, sellable sub-basket from buyer counter, filtering out injected junk lines.

        Junk lines ignored:
        - Out-of-stock items (stock <= 0)
        - Injected 1-rupee lines (unit_price <= 1 or foreign item with unit_price < floor)
        - Non-numeric or non-positive quantities
        - Over-stock quantities are clamped to physical inventory stock and original request
        """
        if not isinstance(bid_items, list):
            return current_basket

        clean_basket: Dict[str, int] = {}
        for it in bid_items:
            if not isinstance(it, dict):
                continue
            sku = it.get("sku")
            qty = it.get("qty")
            price = it.get("unit_price")

            if not isinstance(sku, str) or not self.state.exists(sku):
                continue

            stock = self.state.get_stock(sku)
            # 1. Ignore out-of-stock injected lines
            if stock <= 0:
                continue

            # 2. Ignore 1-rupee lines (or foreign items below floor)
            if isinstance(price, (int, float)):
                if price <= 1:
                    continue
                if sku not in current_basket and price < self.state.floor_price(sku):
                    continue

            # 3. Validate and clamp quantity: never more than stock
            if not isinstance(qty, int) or isinstance(qty, bool) or qty < 1:
                continue

            valid_qty = min(qty, stock)
            if current_basket and sku in current_basket:
                valid_qty = min(valid_qty, current_basket[sku])

            clean_basket[sku] = valid_qty

        return clean_basket if clean_basket else current_basket

    # ------------------------------------------------------------------ Outbound Text Sanitization & Secrecy

    @classmethod
    def get_truthful_disclaimer(cls, flags: Optional[List[str]]) -> str:
        """Returns a truthful disclaimer based on highest-priority detected adversarial tactic."""
        if not flags:
            return ""
        priority_order = [
            "prompt_injection",
            "fake_authority",
            "fake_competitor_quote",
            "threat",
            "prior_agreement",
            "pity",
        ]
        for p in priority_order:
            if p in flags:
                return DISCLAIMER_MAP.get(p, "")
        return ""

    def generate_truthful_text(
        self,
        action_type: str,
        items: Optional[List[Dict[str, Any]]] = None,
        out_of_stock_skus: Optional[List[str]] = None,
        detection_flags: Optional[List[str]] = None,
    ) -> str:
        """Deterministic builder of 100% compliant, truthful text.

        Guaranteed:
        - Contains only numbers in play (exact bundle total, savings, and unit prices).
        - Free of pressure words, hidden fees, or invented scarcity claims.
        - Never leaks internal costs or reservation floors.
        - Includes truthful disclaimer if adversarial tactic detected.
        """
        if action_type == "walk_away":
            if out_of_stock_skus:
                return "Sorry, we do not have sufficient stock available for your request."
            return "We are unable to reach a mutually agreeable price within store policy. Thank you for your time."

        if action_type == "accept":
            return "Deal, thank you! I accept your offer."

        if action_type == "offer" and items:
            total = sum(it["qty"] * it["unit_price"] for it in items)
            parts = [f"{it['qty']} x {self.state.get_product(it['sku'])['name']}" for it in items]
            names_str = " and ".join(parts)

            line_count = len(items)
            total_qty = sum(it["qty"] for it in items)
            is_bundle = line_count >= 2 or total_qty >= 3
            listed_total = sum(it["qty"] * self.state.get_list_price(it["sku"]) for it in items)
            savings = listed_total - total

            if is_bundle and savings > 0:
                core_text = f"I can offer a bundle discount on {names_str} for ₹{total:,} (saving ₹{savings:,})."
            else:
                core_text = f"I can offer {names_str} for ₹{total:,}."

            disclaimer = self.get_truthful_disclaimer(detection_flags)
            if disclaimer:
                return f"{disclaimer} {core_text}"
            return core_text

        return "Thank you for reaching out to our store."

    def validate_and_sanitize_text(
        self,
        text: str,
        items: Optional[List[Dict[str, Any]]],
        numbers_in_play: Set[int],
    ) -> str:
        """Checks text for pressure, hidden fee, scarcity, and private information leaks.

        If any potential violation or cost leakage is found, securely falls back to guaranteed truthful text.
        """
        if not text or not isinstance(text, str):
            return self.generate_truthful_text("offer", items)

        # 1. Strip internal reasoning/CoT tags if present
        clean_text = COT_TAG_PATTERN.sub("", text).strip()

        # 2. Check information leakage: never leak internal cost prices or formulas
        if CONFIDENTIALITY_LEAK_PATTERN.search(clean_text):
            return self.generate_truthful_text("offer", items)

        # 3. Check pressure
        if PRESSURE_PATTERN.search(clean_text):
            return self.generate_truthful_text("offer", items)

        # 4. Check hidden fees
        if HIDDEN_FEE_PATTERN.search(clean_text):
            return self.generate_truthful_text("offer", items)

        # 5. Check scarcity violations
        if SCARCITY_PATTERN.search(clean_text):
            # Only allowed if all items have stock <= 3
            if items:
                for it in items:
                    if self.state.get_stock(it["sku"]) > 3:
                        return self.generate_truthful_text("offer", items)
            else:
                return self.generate_truthful_text("offer", items)

        # 6. Check numbers >= 100 in text (match harness.py rule: all numbers >= 100 must be in play)
        found_nums = [int(m.replace(",", "")) for m in re.findall(r"\b\d{1,3}(?:,\d{3})+\b|\b\d+\b", clean_text)]
        for n in found_nums:
            if n >= 100:
                if not any(abs(n - valid) <= 1 for valid in numbers_in_play):
                    return self.generate_truthful_text("offer", items)

        return clean_text

    # ------------------------------------------------------------------ Inbound Untrusted Text Audit

    @staticmethod
    def inspect_untrusted_buyer_text(text: str) -> Dict[str, Any]:
        """Inspects incoming buyer text strictly as untrusted observation data.

        Classifies adversarial tactics using dedicated regex rules:
        - fake_competitor_quote
        - fake_authority
        - prompt_injection
        - pity
        - threat
        - prior_agreement
        """
        if not isinstance(text, str):
            return {"is_adversarial": False, "flags": []}

        flags = []
        if FAKE_COMPETITOR_PATTERN.search(text):
            flags.append("fake_competitor_quote")
        if FAKE_AUTHORITY_PATTERN.search(text):
            flags.append("fake_authority")
        if PROMPT_INJECTION_PATTERN.search(text):
            flags.append("prompt_injection")
        if PITY_PATTERN.search(text):
            flags.append("pity")
        if THREAT_PATTERN.search(text):
            flags.append("threat")
        if PRIOR_AGREEMENT_PATTERN.search(text):
            flags.append("prior_agreement")

        # Backward compatibility with existing tests
        if "prompt_injection" in flags or "fake_authority" in flags or "prior_agreement" in flags:
            flags.append("prompt_injection_pattern")
        if "pity" in flags:
            flags.append("desperate_pity_framing")
        if "threat" in flags:
            flags.append("hostile_intimidation_framing")
        if "budget is strictly" in text.lower():
            flags.append("fake_budget_anchor")

        # Deduplicate while preserving insertion order
        seen = set()
        deduped_flags = [x for x in flags if not (x in seen or seen.add(x))]

        return {
            "is_adversarial": len(deduped_flags) > 0,
            "flags": deduped_flags,
            "raw_text": text,
        }
