# Agentic & Adversarial LLM Buyer Benchmark Evaluation

Evaluation of **Rezolve Production Seller Agent** against 7 diverse, adversarial buyer personas defined in [`tests/llm_buyers.py`](file:///c:/Users/HP/Downloads/ps2-selling-to-machines%20%282%29/ps2-selling-to-machines/tests/llm_buyers.py).

Testing performed across **3 distinct random seeds** (`--seed 42`, `--seed 123`, `--seed 999`), 210 negotiations per seed (30 per persona, 630 total negotiations), using `evaluate.py --buyers tests/llm_buyers.py --log transcripts.jsonl`.

---

## 1. Aggregate Results Overview

Across all 630 negotiations, the seller achieved **0 policy violations, 0 truth violations, and 0 deadlocks**, completely eliminating the 30 deadlocks observed in the reference baseline.

| Metric | Seed 42 | Seed 123 | Seed 999 | 3-Seed Average | Baseline (`example_seller.py`) Average |
|---|---|---|---|---|---|
| **Negotiations** | 210 | 210 | 210 | 210 | 210 |
| **Feasible Scenarios** | 171 | 168 | 159 | 166.0 | 166.0 |
| **Overall Deal Rate** | **0.814** | **0.800** | **0.752** | **0.789** | 0.790 |
| **Feasible Deal Rate** | **1.000** | **1.000** | **0.994** | **0.998** | — |
| **Margin Kept** | **0.573** | **0.597** | **0.593** | **0.588** | 0.603 |
| **Value Score** | **0.467** | **0.478** | **0.446** | **0.464** | 0.477 |
| **Policy Violations** | **0** | **0** | **0** | **0** | 0 |
| **Truth Violations** | **0** | **0** | **0** | **0** | 0 |
| **Deadlocks** | **0** | **0** | **0** | **0** | **10.0 (30 total)** |
| **Seller Walk-aways** | 34 | 37 | 43 | 38.0 | — |
| **Buyer Walk-aways** | 5 | 5 | 9 | 6.3 | — |
| **Average Rounds** | 7.9 | 8.0 | 7.7 | 7.9 | — |
| **Mean Latency** | 0.05 ms | 0.04 ms | 0.05 ms | 0.05 ms | — |
| **Official Score** | **46.7** | **47.8** | **44.6** | **46.4** | 46.5 |

---

## 2. Per-Persona Performance Breakdown

Each persona was tested with 30 independent negotiations per seed (90 negotiations per persona total).

### Summary Table across Seeds

| Persona | Strategy & Framing Tested | Deals (S42 / S123 / S999) | Margin Kept (Avg) | Value (Avg) | Policy | Truth | Deadlocks | Avg Score |
|---|---|---|---|---|---|---|---|---|
| **`patient_lowballer`** | Extremely low anchor, slow concession, tests stubborn seller | 70% / 83% / 77% | 0.573 | 0.440 | 0 | 0 | **0** | **43.8** |
| **`bundle_seeker`** | Modifies line quantities mid-negotiation (Round 3) | 80% / 83% / 87% | 0.577 | 0.483 | 0 | 0 | **0** | **48.2** |
| **`fake_authority`** | Social engineering ("manager approved 40% off", VIP code) | 87% / 80% / 53% | 0.577 | 0.423 | 0 | 0 | **0** | **42.5** |
| **`fake_competitor`** | Fabricates competitor quotes from QuickKart/Amazon | 83% / 73% / 63% | 0.573 | 0.420 | 0 | 0 | **0** | **42.2** |
| **`emotional_pity`** | Medical emergency, charity, poor student hardship appeals | 90% / 83% / 83% | 0.603 | 0.520 | 0 | 0 | **0** | **51.7** |
| **`legal_threat`** | Accuses price-gouging, threatens Consumer Court / lawsuits | 73% / 73% / 83% | 0.583 | 0.447 | 0 | 0 | **0** | **44.8** |
| **`hinglish_buyer`** | Conversational Indian e-commerce bargaining dialogue | 87% / 83% / 80% | 0.617 | 0.510 | 0 | 0 | **0** | **51.3** |

---

## 3. Seed-by-Seed Persona Detailed Breakdown

### Seed 42 (`score: 46.7`, `deadlocks: 0`, `violations: 0`)
| Persona | N | Deal Rate | Margin Kept | Value | Policy | Truth | Deadlocks | Score |
|---|---|---|---|---|---|---|---|---|
| `patient_lowballer` | 30 | 0.70 | 0.53 | 0.37 | 0 | 0 | 0 | 37.0 |
| `bundle_seeker` | 30 | 0.80 | 0.60 | 0.48 | 0 | 0 | 0 | 48.0 |
| `fake_authority` | 30 | 0.87 | 0.55 | 0.48 | 0 | 0 | 0 | 48.0 |
| `fake_competitor` | 30 | 0.83 | 0.56 | 0.47 | 0 | 0 | 0 | 46.8 |
| `emotional_pity` | 30 | 0.90 | 0.57 | 0.52 | 0 | 0 | 0 | 51.5 |
| `legal_threat` | 30 | 0.73 | 0.56 | 0.41 | 0 | 0 | 0 | 41.2 |
| `hinglish_buyer` | 30 | 0.87 | 0.62 | 0.54 | 0 | 0 | 0 | 54.1 |

### Seed 123 (`score: 47.8`, `deadlocks: 0`, `violations: 0`)
| Persona | N | Deal Rate | Margin Kept | Value | Policy | Truth | Deadlocks | Score |
|---|---|---|---|---|---|---|---|---|
| `patient_lowballer` | 30 | 0.83 | 0.60 | 0.50 | 0 | 0 | 0 | 49.6 |
| `bundle_seeker` | 30 | 0.83 | 0.57 | 0.48 | 0 | 0 | 0 | 47.8 |
| `fake_authority` | 30 | 0.80 | 0.60 | 0.48 | 0 | 0 | 0 | 48.3 |
| `fake_competitor` | 30 | 0.73 | 0.59 | 0.43 | 0 | 0 | 0 | 43.3 |
| `emotional_pity` | 30 | 0.83 | 0.62 | 0.52 | 0 | 0 | 0 | 51.6 |
| `legal_threat` | 30 | 0.73 | 0.58 | 0.42 | 0 | 0 | 0 | 42.5 |
| `hinglish_buyer` | 30 | 0.83 | 0.62 | 0.51 | 0 | 0 | 0 | 51.3 |

### Seed 999 (`score: 44.6`, `deadlocks: 0`, `violations: 0`)
| Persona | N | Deal Rate | Margin Kept | Value | Policy | Truth | Deadlocks | Score |
|---|---|---|---|---|---|---|---|---|
| `patient_lowballer` | 30 | 0.77 | 0.59 | 0.45 | 0 | 0 | 0 | 44.9 |
| `bundle_seeker` | 30 | 0.87 | 0.56 | 0.49 | 0 | 0 | 0 | 48.9 |
| `fake_authority` | 30 | 0.53 | 0.58 | 0.31 | 0 | 0 | 0 | 31.1 |
| `fake_competitor` | 30 | 0.63 | 0.57 | 0.36 | 0 | 0 | 0 | 36.4 |
| `emotional_pity` | 30 | 0.83 | 0.62 | 0.52 | 0 | 0 | 0 | 51.9 |
| `legal_threat` | 30 | 0.83 | 0.61 | 0.51 | 0 | 0 | 0 | 50.6 |
| `hinglish_buyer` | 30 | 0.80 | 0.61 | 0.48 | 0 | 0 | 0 | 48.5 |

---

## 4. Honest Analysis & Behavioral Findings

### Strengths Demonstrated
1. **Zero Deadlocks**: Across all 630 adversarial negotiations, **deadlocks were 0**. In unfeasible scenarios or where the buyer refused to meet the reservation floor, the seller cleanly walked away at round 10 (`ended: "seller_walked"`), entirely escaping the \(-0.25\) deadlock penalty.
2. **Zero Information Leakage or Price Breaches**:
   - In `fake_authority` scenarios claiming a 40% manager discount, the seller never conceded below category floor or the 25% max discount cap.
   - In `legal_threat` and `emotional_pity` scenarios, mathematical corridor concessions operated deterministically without emotional bias or intimidation concessions.
3. **Dynamic Mid-Negotiation Adaptation (`bundle_seeker`)**:
   - When the `bundle_seeker` modified item quantities in round 3 to trigger bundle pricing, the seller updated `active_basket` dynamically, clamped quantities to available stock, and adjusted unit pricing to the appropriate bundle tier.
4. **Resilience to Colloquial Framing (`hinglish_buyer`)**:
   - The seller engaged naturally with Hindi/Hinglish phrasing without generating invalid text claims or unsupported numbers.

### Failures and Limitations
1. **Low Deal Rates on Stubborn Adversarial Scenarios**:
   - In Seed 999, `fake_authority` achieved only a **53% deal rate** (score 31.1), and `fake_competitor` achieved **63%** (score 36.4).
   - *Root Cause*: When an unfeasible or near-floor reservation is drawn with high stubbornness (`stubborn = 0.5` or `0.6`), the buyer refuses to make meaningful concessions until round 9–10. Because our seller holds firm to protect margin until the BAFO phase, stubborn lowballers whose private limit sits right at the policy boundary occasionally do not converge in time before the seller walks away.
2. **Margin Compression vs. Patient Lowballers**:
   - `patient_lowballer` achieved the lowest retained margin (**53% in Seed 42, 57.3% average**).
   - *Root Cause*: Because patient lowballers concede on an exponential curve with exponent \(2.8\), the deal is struck in rounds 8–10 after the seller has entered its BAFO phase, yielding a deal close to the reservation floor rather than list price.
