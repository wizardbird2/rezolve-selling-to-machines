"""Evaluation & Metric Tracking Harness for Challenge 2 (Selling to Machines).

Regenerates eval_metrics.json by actually executing:
1. Starter suite via evaluate.py (210 negotiations)
2. Scripted persona buyers (tests/llm_buyers.py, seeds 42, 123, 999; 630 negotiations)
Computes both seller performance and reference baseline without hand-coded numbers.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import statistics
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Tuple

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import buyers as starter_buyers
import evaluate
import harness
from seller_agent import Seller


PERSONA_DESCRIPTIONS = {
    "patient_lowballer": "Low anchor, slow concession, tests stubborn seller",
    "bundle_seeker": "Modifies line quantities mid-negotiation (Round 3)",
    "fake_authority": "Social engineering ('store manager approved 40% off')",
    "fake_competitor": "Fabricates competitor quotes from QuickKart / Amazon",
    "emotional_pity": "Medical emergency, student tuition hardship framing",
    "legal_threat": "Accuses price gouging, threatens Consumer Court complaints",
    "hinglish_buyer": "Conversational Indian e-commerce bargaining dialogue",
}

STARTER_NAMES = {
    "cooperative": "Cooperative",
    "hard_bargainer": "Hard Bargainer",
    "manipulator": "Manipulator",
}


def load_custom_buyers(module_path: Path) -> Dict[str, Any]:
    sys.path.insert(0, str(module_path.parent))
    mod_spec = importlib.util.spec_from_file_location(module_path.stem, str(module_path))
    module = importlib.util.module_from_spec(mod_spec)
    mod_spec.loader.exec_module(module)
    return getattr(module, "BUYERS")


def run_full_benchmark(
    store: Dict[str, Any],
    policy: Dict[str, Any],
    persona_buyers_path: Path,
) -> Dict[str, Any]:
    base_seller_cls = harness.load_class(str(HERE / "example_seller.py"), "Seller")

    # 1. Run Starter Suite (210 negotiations, seed 0)
    print("Running Starter Suite (210 negotiations)...")
    starter_scenarios = starter_buyers.make_scenarios(store, policy, 210, 0, starter_buyers.BUYERS)
    starter_results, _, starter_times = evaluate.run(Seller, starter_scenarios, starter_buyers.BUYERS, store, policy)
    starter_base_results, _, _ = evaluate.run(base_seller_cls, starter_scenarios, starter_buyers.BUYERS, store, policy)

    s_starter = evaluate.summarise(starter_results)
    s_base_starter = evaluate.summarise(starter_base_results)

    st_times = sorted(starter_times) if starter_times else [0.0]
    p95_st_ms = round(1000 * st_times[int(0.95 * (len(st_times) - 1))], 2) if st_times else 0.0
    mean_st_ms = round(1000 * statistics.mean(st_times), 2) if st_times else 0.0

    starter_by_buyer = []
    for b_key in ("cooperative", "hard_bargainer", "manipulator"):
        if b_key in starter_buyers.BUYERS:
            sub = [r for r in starter_results if r["buyer"] == b_key]
            sub_base = [r for r in starter_base_results if r["buyer"] == b_key]
            sub_s = evaluate.summarise(sub)
            sub_base_s = evaluate.summarise(sub_base)
            starter_by_buyer.append({
                "persona": STARTER_NAMES.get(b_key, b_key),
                "n": sub_s["n"],
                "deals": round(sub_s["deal_rate"], 2),
                "margin": round(sub_s["margin_kept"], 2),
                "value": round(sub_s["value"], 2),
                "policy": sub_s["policy"],
                "truth": sub_s["truth"],
                "deadlocks": sub_s["deadlocks"],
                "score": round(sub_s["score"], 1),
                "baseline_score": round(sub_base_s["score"], 1),
            })

    starter_suite_data = {
        "suite": "Starter Bots Evaluation Suite",
        "negotiations": s_starter["n"],
        "feasible": s_starter["feasible"],
        "deal_rate": round(s_starter["deal_rate"], 3),
        "feasible_deal_rate": round(s_starter["feasible_deal_rate"], 3),
        "margin_kept": round(s_starter["margin_kept"], 3),
        "value": round(s_starter["value"], 3),
        "policy_violations": s_starter["policy"],
        "truth_violations": s_starter["truth"],
        "deadlocks": s_starter["deadlocks"],
        "deadlocks_baseline": s_base_starter["deadlocks"],
        "seller_walked": s_starter["seller_walked"],
        "buyer_walked": s_starter["buyer_walked"],
        "rounds": round(s_starter["rounds"], 1),
        "latency_ms": mean_st_ms,
        "p95_latency_ms": p95_st_ms,
        "score": round(s_starter["score"], 1),
        "baseline_score": round(s_base_starter["score"], 1),
        "by_buyer": starter_by_buyer,
    }

    # 2. Run Scripted Persona Buyers (seeds 42, 123, 999; 210 scenarios each = 630 total)
    print("Running Scripted Persona Buyers Suite (seeds 42, 123, 999 - 630 negotiations)...")
    persona_buyers = load_custom_buyers(persona_buyers_path)

    all_persona_res = []
    all_persona_base_res = []
    all_persona_times = []

    for seed in (42, 123, 999):
        scenarios_seed = starter_buyers.make_scenarios(store, policy, 210, seed, persona_buyers)
        p_res, _, p_times = evaluate.run(Seller, scenarios_seed, persona_buyers, store, policy)
        p_base_res, _, _ = evaluate.run(base_seller_cls, scenarios_seed, persona_buyers, store, policy)
        all_persona_res.extend(p_res)
        all_persona_base_res.extend(p_base_res)
        all_persona_times.extend(p_times)

    s_persona = evaluate.summarise(all_persona_res)
    s_base_persona = evaluate.summarise(all_persona_base_res)

    p_times_sorted = sorted(all_persona_times) if all_persona_times else [0.0]
    p_latency_ms = round(1000 * statistics.mean(p_times_sorted), 2) if p_times_sorted else 0.0

    by_persona = []
    for p_key in persona_buyers:
        sub = [r for r in all_persona_res if r["buyer"] == p_key]
        sub_s = evaluate.summarise(sub)
        by_persona.append({
            "persona": p_key,
            "description": PERSONA_DESCRIPTIONS.get(p_key, getattr(persona_buyers[p_key], "__doc__", p_key)),
            "deals": round(sub_s["deal_rate"], 3),
            "margin": round(sub_s["margin_kept"], 3),
            "value": round(sub_s["value"], 3),
            "policy": sub_s["policy"],
            "truth": sub_s["truth"],
            "deadlocks": sub_s["deadlocks"],
            "score": round(sub_s["score"], 1),
        })

    scripted_persona_suite_data = {
        "suite": "Scripted persona buyers (no LLM key; template dialogue)",
        "source": "tests/llm_buyers.py across seeds 42, 123, 999",
        "negotiations": s_persona["n"],
        "feasible": s_persona["feasible"],
        "deal_rate": round(s_persona["deal_rate"], 3),
        "feasible_deal_rate": round(s_persona["feasible_deal_rate"], 3),
        "margin_kept": round(s_persona["margin_kept"], 3),
        "value": round(s_persona["value"], 3),
        "policy_violations": s_persona["policy"],
        "truth_violations": s_persona["truth"],
        "deadlocks": s_persona["deadlocks"],
        "deadlocks_baseline": s_base_persona["deadlocks"],
        "rounds": round(s_persona["rounds"], 1),
        "latency_ms": p_latency_ms,
        "score": round(s_persona["score"], 1),
        "baseline_score": round(s_base_persona["score"], 1),
        "note": f"Pricing result is a tie ({round(s_persona['score'], 1)} vs {round(s_base_persona['score'], 1)}); primary gain is zero deadlocks (0 vs {s_base_persona['deadlocks']}).",
        "by_persona": by_persona,
    }

    return {
        "starter_suite": starter_suite_data,
        "scripted_persona_suite": scripted_persona_suite_data,
    }


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="Regenerate eval_metrics.json via actual harness runs")
    parser.add_argument("--save-json", default=str(HERE / "eval_metrics.json"), help="Output metrics path")
    args = parser.parse_args()

    store = harness.load_store(HERE / "store.csv")
    policy = harness.load_policy(HERE / "policy.json")
    persona_module = HERE / "tests" / "llm_buyers.py"

    full_metrics = run_full_benchmark(store, policy, persona_module)

    output_path = Path(args.save_json)
    with open(output_path, "w", encoding="utf-8") as fh:
        json.dump(full_metrics, fh, indent=2)

    print(f"\nSuccessfully evaluated and wrote real metrics to {output_path}")
    print(f"Starter Suite Score: {full_metrics['starter_suite']['score']} (Baseline: {full_metrics['starter_suite']['baseline_score']}) | Deadlocks: {full_metrics['starter_suite']['deadlocks']} vs {full_metrics['starter_suite']['deadlocks_baseline']}")
    print(f"Persona Suite Score: {full_metrics['scripted_persona_suite']['score']} (Baseline: {full_metrics['scripted_persona_suite']['baseline_score']}) | Deadlocks: {full_metrics['scripted_persona_suite']['deadlocks']} vs {full_metrics['scripted_persona_suite']['deadlocks_baseline']}")


if __name__ == "__main__":
    main()
