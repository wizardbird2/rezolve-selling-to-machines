# Rezolve Architecture & System Specification

Rezolve is an autonomous machine-to-machine seller agent engineered for the Techfest AgentX Challenge 2 ("Selling to Machines"). It conducts multi-turn price and basket negotiations against autonomous machine buyers under strict profitability, inventory, and truthfulness constraints.

---

## 1. Architectural Layers

The agent is organized into four decoupled execution layers:

```
[ Buyer Request / Counter ]
             │
             ▼
┌──────────────────────────────────────────────────────────┐
│ 1. Ingestion & Sub-Basket Sanitizer (guardrails.py)      │
│    - Strips out-of-stock, excess-quantity & ₹1 junk lines│
│    - Classifies adversarial text (quotes, threats, pity) │
│    - Extracts valid sub-baskets without dropping context │
└────────────────────────────┬─────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────┐
│ 2. Mathematical Strategy & Bundling Engine (strategy.py) │
│    - Computes corridor [floor_price, list_price]         │
│    - Dynamic bundle discounting (volume/multi-line tiers)│
│    - Concession pacing & round-10 walk-away (0 deadlocks)│
└────────────────────────────┬─────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────┐
│ 3. Policy & Truthfulness Guardrails (guardrails.py)      │
│    - Verifies min margin, max discount, inventory caps   │
│    - Enforces truthful text (no pressure/unquoted fees)  │
│    - Ensures every number >= 100 in text is active in play│
└────────────────────────────┬─────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────┐
│ 4. TraceWare Commerce Claim Verification (seller_agent.py)│
│    - Submits observations (add_to_basket) & claim text   │
│    - Evaluates PASS/WARN vs REGENERATE/BLOCK decisions    │
│    - Enforces 2.0s timeout with deterministic safe fallback│
└────────────────────────────┬─────────────────────────────┘
                             │
                             ▼
                    [ Outgoing Offer ]
```

1. **Ingestion & Sub-Basket Sanitizer**: Parses buyer proposals, extracts viable sub-baskets when items are dropped or quantities lowered, isolates injected junk lines (out-of-stock, ₹1 probes), and categorizes adversarial tactics using regex classifiers.
2. **Mathematical Strategy Engine**: Computes unit floor prices dynamically based on wholesale unit cost and store margins. Allocates volume/multi-line bundle tiers clamped to floor, and enforces concession curves with round-10 terminal walk-aways.
3. **Policy & Truth Guardrails**: Pre- and post-verifies all outbound actions against hard invariants: minimum margin, discount ceiling, stock availability, and textual truthfulness (every integer \(\ge 100\) referenced in prose must match active basket values).
4. **TraceWare Claim Verification Layer**: Evaluates outbound proposals via Rezolve Labs TraceWare API to ensure consistency between claim text and active basket telemetry.

---

## 2. Rezolve Labs Capabilities

* **TraceWare Commerce Claim Verification (`seller_agent.py`)**: Outgoing counter-offers and acceptances record `add_to_basket` observations (SKU, quantity, unit price, product name) sent to `https://api.rezolvelabs.com/api/v1/traceware/verify`. Incoming judgments (`PASS`, `WARN`, `REGENERATE`, `BLOCK`) validate that text claims adhere to actual transaction parameters. TraceWare is enabled with `USE_TRACEWARE=1`, is off by default in `evaluate.py` runs, and is not yet verified live against the API (mocked/offline verified; network calls fall back silently to deterministic text within a 2.0s timeout).

---

## 3. Measured Results (Real Evaluation Runs)

All figures derive directly from `evaluate.py` test harness runs.

### Standard Evaluation Suite (`evaluate.py --seller seller_agent.py`)
* **Total Negotiations**: 210 (162 feasible where a compliant deal existed)
* **Score**: **51.0** (Baseline: 48.5)
* **Deal Rate**: **0.771** (1.000 where feasible)
* **Margin Kept**: **0.661** (66.1% of list-price margin retained)
* **Value Metric**: **0.510**
* **Policy Violations**: **0**
* **Truth Violations**: **0**
* **Deadlocks**: **0** (Baseline: 21; seller walked away 44 times, buyer 4 times)
* **Average Rounds**: 6.8

| Buyer Persona | Negotiations | Deal Rate | Margin Kept | Value | Policy Violations | Truth Violations | Deadlocks | Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Cooperative** | 70 | 0.89 | 0.80 | 0.71 | 0 | 0 | 0 | **70.7** |
| **Hard Bargainer** | 70 | 0.73 | 0.60 | 0.44 | 0 | 0 | 0 | **43.5** |
| **Manipulator** | 70 | 0.70 | 0.55 | 0.39 | 0 | 0 | 0 | **38.8** |

### Scripted persona buyers (no LLM key; template dialogue) (`tests/llm_buyers.py`, Seeds 42, 123, 999; 630 negotiations)
* **Average Score**: **46.4** (Baseline: **46.5** on the same suite; the pricing result is a tie, and the gain is zero deadlocks)
* **Overall Deal Rate**: **0.789** (Feasible Deal Rate: **0.998**)
* **Margin Kept**: **0.588**
* **Policy Violations**: **0** | **Truth Violations**: **0** | **Deadlocks**: **0**

---

## 4. Latency and Compute Cost

* **Latency**:
  * Deterministic Engine: **0.07 ms/turn** (mean), **0.11 ms/turn** (p95).
  * Full 6.8-round negotiation: \(\approx 0.41\text{ ms}\) total execution time.
  * TraceWare API Network Roundtrip (when `USE_TRACEWARE=1`): Live latency is not yet measured (credits pending), bounded by a 2.0s hard timeout.
* **Per-Negotiation Cost**:
  * Deterministic Fallback Mode: **$0.00** per negotiation (0 LLM tokens consumed).
  * Online Mode: about one verification call per outgoing offer or accept, plus one retry after a BLOCK, about 7 calls per negotiation; per-call price not yet known.

---

## 5. Known Limitations

1. **Deterministic Text Synthesis**: Fallback textual negotiation relies on parameter-interpolated templates to guarantee mathematical truthfulness, eschewing fluid open-ended chit-chat.
2. **Non-Viable Reservation Walk-Aways**: When a buyer's private limit is strictly below unit floor price, the agent refuses unprofitable deals and walks away at round 10, preserving margins and eliminating deadlocks at the cost of deal count on non-viable baskets.
3. **Item Substitution**: In sub-basket negotiations where an item is out of stock, the agent cleanses the basket and reprices remaining items, but does not autonomously recommend alternative catalog SKUs.
