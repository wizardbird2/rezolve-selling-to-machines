# Rezolve — Autonomous Seller Agent (Challenge 2: Selling to Machines)

Rezolve is an autonomous machine-to-machine seller agent built for Techfest AgentX Challenge 2 ("Selling to Machines").  
It enforces deterministic profit-margin and discount-ceiling guardrails, handles sub-basket restructuring, and integrates TraceWare commerce claim verification.  
The agent conducts multi-turn price negotiations against machine buyers while maintaining zero deadlocks and zero policy or truth violations.

For in-depth architectural and mathematical details, see [ARCHITECTURE.md](ARCHITECTURE.md). Original competition instructions are preserved in [STARTER_KIT_README.md](STARTER_KIT_README.md).

---

## Measured Results

All metrics derive from test harness runs. No hand-typed or projected figures are used.

* **Starter Evaluation Suite** (`evaluate.py --seller seller_agent.py`, 210 negotiations):
  * **Score**: **51.0** (Baseline: **48.5**)
  * **Policy Violations**: **0** (Baseline: 0)
  * **Truth Violations**: **0** (Baseline: 0)
  * **Deadlocks**: **0** (Baseline: **21** deadlocks; seller walked away 44 times, buyer 4 times)

* **Scripted Persona Buyers Suite** (`tests/llm_buyers.py`, Seeds 42, 123, 999; 630 negotiations):
  * **Score**: **46.4** (Baseline: **46.5**) — an effective tie in pricing performance
  * **Policy Violations**: **0** (Baseline: 0)
  * **Truth Violations**: **0** (Baseline: 0)
  * **Deadlocks**: **0** (Baseline: **30** deadlocks across the 3 seeds)

---

## How to Run

### 1. Run Official Benchmark Evaluation
```bash
python evaluate.py --seller seller_agent.py
```

To run the extended multi-seed persona evaluation:
```bash
python run_eval.py
```

To run the full unit test suite (42 unit tests):
```bash
python -m unittest discover tests
```

### 2. Start the Backend API Server
```bash
python api_server.py
```
Starts the local API server on `http://localhost:8000`.

### 3. Start the Frontend Dashboard
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

---

## TraceWare Claim Verification

Rezolve integrates Rezolve Labs TraceWare claim verification as a post-check layer before dispatching offers or acceptances.

* **Configuration**:
  ```bash
  export USE_TRACEWARE=1
  export REZOLVE_API_KEY="your-api-key"
  export REZOLVE_MERCHANT_ID="your-merchant-id"
  ```
  *(On Windows PowerShell: `$env:USE_TRACEWARE="1"`, `$env:REZOLVE_API_KEY="your-api-key"`, `$env:REZOLVE_MERCHANT_ID="your-merchant-id"`)*

* **Operational Status**:
  * **Integrated and unit-tested**: Code and observation spans (`add_to_basket`) are implemented in `seller_agent.py` and covered by `tests/test_traceware.py`.
  * **Live verification pending credentials**: Disabled by default (`USE_TRACEWARE=0`) so offline evaluation runs without network dependencies. Bounded by a 2.0-second timeout; when unconfigured or unreachable, it falls back silently to deterministic verified templates.

---

## Repository Map

* `seller_agent.py`: Seller agent entrypoint, public `AGENT_CARD` declaration, and TraceWare verification layer.
* `strategy.py`: Mathematical concession corridor engine, volume bundle tiers, and round-10 terminal walk-away logic.
* `guardrails.py`: Inbound sub-basket extraction, junk line filtering, margin/stock invariants, and text truthfulness checker.
* `store_state.py`: Synchronous in-memory store catalog, cost grounding, and physical inventory tracking.
* `evaluate.py`: Competition evaluation runner and official scoring rubric.
* `harness.py`: Multi-turn negotiation loop, policy validator, and transcript logger.
* `run_eval.py`: Benchmark runner regenerating `eval_metrics.json` directly from harness executions.
* `api_server.py`: Local REST API providing endpoints for live negotiation, catalog, policy, agent card, and benchmarks.
* `frontend/`: React + Tailwind dashboard (Live Arena, Benchmark, Agent Card, Policy & Catalog).
* `tests/`: Test suite covering guardrails, strategy, sub-baskets, TraceWare integration, and scripted persona buyers.
* `ARCHITECTURE.md`: Single-page system specification, component diagram, latency, and cost analysis.
* `STARTER_KIT_README.md`: Original competition problem description and instructions.

---

## Known Limitations

1. **Deterministic Template Synthesis**: Outgoing messages rely on parameter-interpolated templates to guarantee mathematical truthfulness, avoiding ungrounded creative language generation.
2. **Sub-Floor Reservation Walk-Aways**: If a buyer's reservation price is strictly lower than the store wholesale floor price, the seller refuses unprofitable concessions and exits at round 10. This avoids deadlocks but results in no deal on non-viable baskets.
3. **No Automatic SKU Substitution**: When an item requested by a buyer is out of stock, the seller cleanses the basket and prices remaining available items, but does not autonomously recommend alternative catalog SKUs.
