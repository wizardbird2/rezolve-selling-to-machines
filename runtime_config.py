"""Hardware Profiler, Runtime Configuration & Telemetry Engine (runtime_config.py).

Provides:
1. Hardware Resource Auto-Detection:
   - GPU acceleration (CUDA, Apple MPS / Metal) or CPU thread auto-tuning.
   - Sets safe process thread limits to prevent CPU oversubscription.
2. 100% Offline Reliability:
   - Local LLM client support (Ollama / vLLM / llama.cpp REST API).
   - Zero-dependency deterministic offline fallback ensuring jury evaluations never fail.
3. Telemetry & Latency Profiler:
   - Microsecond-accurate latency measurements.
   - Per-turn and aggregate latency (p50, p95, p99), token estimations, and compute cost metrics.
"""
from __future__ import annotations

import json
import os
import platform
import time
import urllib.error
import urllib.request
from typing import Any, Callable, Dict, List, Optional


class HardwareProfile:
    """Detects available hardware compute environment and sets execution limits."""

    def __init__(self):
        self.os_name: str = platform.system()
        self.os_release: str = platform.release()
        self.cpu_cores: int = os.cpu_count() or 1
        self.cuda_available: bool = False
        self.cuda_device_name: str = "N/A"
        self.cuda_device_count: int = 0
        self.mps_available: bool = False
        self.acceleration_mode: str = "CPU"

        self._detect_accelerators()
        self._configure_thread_limits()

    def _detect_accelerators(self) -> None:
        try:
            import torch
            if torch.cuda.is_available():
                self.cuda_available = True
                self.cuda_device_count = torch.cuda.device_count()
                self.cuda_device_name = torch.cuda.get_device_name(0)
                self.acceleration_mode = f"CUDA ({self.cuda_device_name})"
            elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
                self.mps_available = True
                self.acceleration_mode = "Apple Metal (MPS)"
            else:
                self.acceleration_mode = f"CPU ({self.cpu_cores} cores)"
        except ImportError:
            self.acceleration_mode = f"CPU ({self.cpu_cores} cores, PyTorch not installed)"

    def _configure_thread_limits(self) -> None:
        """Cap OpenMP / BLAS threading to physical cores to avoid latency jitter."""
        safe_threads = str(min(8, max(1, self.cpu_cores)))
        for env_var in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
            if env_var not in os.environ:
                os.environ[env_var] = safe_threads

    def summary(self) -> Dict[str, Any]:
        return {
            "os": f"{self.os_name} {self.os_release}",
            "cpu_cores": self.cpu_cores,
            "acceleration_mode": self.acceleration_mode,
            "cuda_available": self.cuda_available,
            "mps_available": self.mps_available,
        }


class TurnTelemetry:
    """Tracks latency, token count, and compute statistics for a single round."""

    def __init__(self, negotiation_id: str, round_num: int):
        self.negotiation_id: str = negotiation_id
        self.round_num: int = round_num
        self.start_time: float = time.perf_counter()
        self.end_time: Optional[float] = None
        self.latency_ms: float = 0.0
        self.prompt_tokens_est: int = 0
        self.completion_tokens_est: int = 0
        self.model_backend: str = "deterministic"
        self.traceware_decision: Optional[str] = None

    def stop(self, response_text: str = "", model_backend: str = "deterministic") -> float:
        self.end_time = time.perf_counter()
        self.latency_ms = (self.end_time - self.start_time) * 1000.0
        self.completion_tokens_est = max(1, len(response_text) // 4)
        self.model_backend = model_backend
        return self.latency_ms


class TelemetryProfiler:
    """Aggregates latency and resource usage across all negotiations."""

    def __init__(self):
        self.records: List[TurnTelemetry] = []

    def record(self, turn: TurnTelemetry) -> None:
        self.records.append(turn)

    def stats(self) -> Dict[str, Any]:
        if not self.records:
            return {"total_turns": 0, "avg_latency_ms": 0.0, "p95_latency_ms": 0.0}

        latencies = sorted(r.latency_ms for r in self.records)
        n = len(latencies)
        p50_idx = int(n * 0.50)
        p95_idx = min(n - 1, int(n * 0.95))
        p99_idx = min(n - 1, int(n * 0.99))

        total_prompt_tok = sum(r.prompt_tokens_est for r in self.records)
        total_comp_tok = sum(r.completion_tokens_est for r in self.records)

        return {
            "total_turns": n,
            "avg_latency_ms": round(sum(latencies) / n, 2),
            "p50_latency_ms": round(latencies[p50_idx], 2),
            "p95_latency_ms": round(latencies[p95_idx], 2),
            "p99_latency_ms": round(latencies[p99_idx], 2),
            "min_latency_ms": round(latencies[0], 2),
            "max_latency_ms": round(latencies[-1], 2),
            "total_tokens_est": total_prompt_tok + total_comp_tok,
            "est_cost_usd": round(((total_prompt_tok * 0.15) + (total_comp_tok * 0.60)) / 1_000_000, 6),
        }


class LocalLLMClient:
    """Optional client for local inference servers (Ollama, llama.cpp, vLLM).
    
    If server is unreachable or fails, cleanly returns None so the caller falls
    back to deterministic truthful text generation.
    """

    def __init__(self, endpoint_url: str = "http://localhost:11434/api/generate", model_name: str = "llama3:8b", timeout_s: float = 1.5):
        self.endpoint_url = endpoint_url
        self.model_name = model_name
        self.timeout_s = timeout_s

    def generate(self, prompt: str) -> Optional[str]:
        payload = json.dumps({
            "model": self.model_name,
            "prompt": prompt,
            "stream": False,
            "options": {"temperature": 0.2, "num_predict": 64},
        }).encode("utf-8")

        req = urllib.request.Request(
            self.endpoint_url,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=self.timeout_s) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return data.get("response")
        except Exception:
            # Clean fallback to deterministic template
            return None


# Global singleton hardware profile and profiler
HARDWARE = HardwareProfile()
PROFILER = TelemetryProfiler()
