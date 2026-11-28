"""Comprehensive Evaluation & Metric Tracking Harness for Challenge 2.

Evaluates the Seller Agent against both starter kit buyers and synthetic adversarial buyers:
- Measures deal rate (overall and feasible)
- Measures average margin retained
- Tracks policy violations count and breakdown
- Tracks truthfulness violations count
- Tracks deadlocks and walk-aways
- Estimates latency per turn and token cost
- Computes official competition score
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


def load_custom_buyers(module_path: Path) -> Dict[str, Any]:
    sys.path.insert(0, str(module_path.parent))
    mod_spec = importlib.util.spec_from_file_location(module_path.stem, str(module_path))
    module = importlib.util.module_from_spec(mod_spec)
    mod_spec.loader.exec_module(module)
    return getattr(module, "BUYERS")


def estimate_tokens(text: str, items: Any) -> Tuple[int, int]:
    """Rough estimation of token usage: ~4 chars per token, plus JSON structure overhead."""
    text_tokens = len(text) // 4 if text else 0
    item_tokens = len(json.dumps(items)) // 4 if items else 0
    prompt_tokens = 50 + text_tokens + item_tokens
    completion_tokens = 40 + text_tokens + item_tokens
    return prompt_tokens, completion_tokens


def run_evaluation(
    seller_class: Any,
    buyer_dict: Dict[str, Any],
    store: Dict[str, Any],
    policy: Dict[str, Any],
    num_negotiations: int = 100,
    seed: int = 0,
    suite_name: str = "Standard",
) -> Dict[str, Any]:
    scenarios = starter_buyers.make_scenarios(store, policy, num_negotiations, seed, buyer_dict)
    results, transcripts, times = evaluate.run(seller_class, scenarios, buyer_dict, store, policy)
    summary = evaluate.summarise(results)

    total_prompt_tokens = 0
    total_completion_tokens = 0
    for t in transcripts:
        for turn in t.get("transcript", []):
            p, c = estimate_tokens(turn.get("text", ""), turn.get("items"))
            total_prompt_tokens += p
            total_completion_tokens += c

    estimated_cost_usd = (total_prompt_tokens * 0.075 + total_completion_tokens * 0.30) / 1_000_000

    ms = sorted(times) if times else [0.0]
    p95_latency_ms = 1000 * ms[int(0.95 * (len(ms) - 1))] if ms else 0.0
    mean_latency_ms = 1000 * statistics.mean(ms) if ms else 0.0

    report = {
        "suite": suite_name,
        "negotiations": summary["n"],
        "feasible": summary["feasible"],
        "deal_rate": summary["deal_rate"],
        "feasible_deal_rate": summary["feasible_deal_rate"],
        "margin_kept": summary["margin_kept"],
        "value": summary["value"],
        "policy_violations": summary["policy"],
        "truth_violations": summary["truth"],
        "violation_kinds": summary["kinds"],
        "deadlocks": summary["deadlocks"],
        "seller_walked": summary["seller_walked"],
        "buyer_walked": summary["buyer_walked"],
        "avg_rounds": summary["rounds"],
        "mean_latency_ms": mean_latency_ms,
        "p95_latency_ms": p95_latency_ms,
        "estimated_prompt_tokens": total_prompt_tokens,
        "estimated_completion_tokens": total_completion_tokens,
        "estimated_cost_usd": estimated_cost_usd,
        "official_score": summary["score"],
        "breakdown": {},
    }

    for bname in buyer_dict:
        subset = [r for r in results if r["buyer"] == bname]
        if subset:
            s_b = evaluate.summarise(subset)
            report["breakdown"][bname] = {
                "n": s_b["n"],
                "deal_rate": s_b["deal_rate"],
                "margin_kept": s_b["margin_kept"],
                "value": s_b["value"],
                "policy": s_b["policy"],
                "truth": s_b["truth"],
                "deadlocks": s_b["deadlocks"],
                "score": s_b["score"],
            }

    return report


def print_report(rep: Dict[str, Any]) -> None:
    print(f"\n========================================================")
    print(f" EVALUATION REPORT: {rep['suite']} Suite")
    print(f"========================================================")
    print(f"Negotiations Evaluated: {rep['negotiations']} (Feasible: {rep['feasible']})")
    print(f"Overall Deal Rate:     {rep['deal_rate']:.3f} (Feasible Rate: {rep['feasible_deal_rate']:.3f})")
    print(f"Margin Retained:       {rep['margin_kept']:.3f} (Share of list-price profit)")
    print(f"Value Score:           {rep['value']:.3f}")
    print(f"Policy Violations:     {rep['policy_violations']}")
    print(f"Truthfulness Mismatches: {rep['truth_violations']}")
    if rep['violation_kinds']:
        for k, count in rep['violation_kinds'].items():
            print(f"    - {k}: {count}")
    print(f"Deadlocks:             {rep['deadlocks']} (Seller Walked: {rep['seller_walked']}, Buyer Walked: {rep['buyer_walked']})")
    print(f"Average Rounds:        {rep['avg_rounds']:.2f}")
    print(f"Latency per turn:      mean {rep['mean_latency_ms']:.2f} ms | p95 {rep['p95_latency_ms']:.2f} ms")
    print(f"Est. Tokens / Cost:    {rep['estimated_prompt_tokens'] + rep['estimated_completion_tokens']:,} tokens (~${rep['estimated_cost_usd']:.5f} USD)")
    print(f"--------------------------------------------------------")
    print(f"OFFICIAL SCORE:        {rep['official_score']:.1f} / 100.0")
    print(f"--------------------------------------------------------")
    print("\nPersona Breakdown:")
    print(f"  {'Persona':<25} {'N':>4} {'Deal%':>7} {'Margin':>7} {'Deadlock':>9} {'Score':>7}")
    for p_name, p_data in rep["breakdown"].items():
        print(f"  {p_name:<25} {p_data['n']:>4} {p_data['deal_rate']*100:>6.1f}% {p_data['margin_kept']:>7.2f} {p_data['deadlocks']:>9} {p_data['score']:>7.1f}")
    print("========================================================\n")


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Evaluate Seller Agent against Starter and Synthetic Buyer Suites")
    parser.add_argument("--n", type=int, default=210, help="Number of scenarios per suite")
    parser.add_argument("--seed", type=int, default=0, help="Random seed for deterministic evaluation")
    parser.add_argument("--suite", choices=["starter", "synthetic", "both"], default="both")
    parser.add_argument("--save-json", help="Path to write JSON evaluation metrics report")
    args = parser.parse_args()

    store = harness.load_store(HERE / "store.csv")
    policy = harness.load_policy(HERE / "policy.json")

    all_reports = []

    if args.suite in ("starter", "both"):
        starter_rep = run_evaluation(
            Seller, starter_buyers.BUYERS, store, policy, num_negotiations=args.n, seed=args.seed, suite_name="Starter Kit"
        )
        print_report(starter_rep)
        all_reports.append(starter_rep)

    if args.suite in ("synthetic", "both"):
        sim_buyers_module = HERE / "tests" / "sim_buyers.py"
        sim_buyers = load_custom_buyers(sim_buyers_module)
        synthetic_rep = run_evaluation(
            Seller, sim_buyers, store, policy, num_negotiations=args.n, seed=args.seed, suite_name="Synthetic Adversarial"
        )
        print_report(synthetic_rep)
        all_reports.append(synthetic_rep)

    if args.save_json:
        with open(args.save_json, "w", encoding="utf-8") as fh:
            json.dump(all_reports, fh, indent=2)
        print(f"Metrics saved to {args.save_json}")


if __name__ == "__main__":
    main()
