#!/usr/bin/env python3
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.ai.retrieval.retriever import SemanticRetriever

DATASET_PATH = ROOT / "evaluation" / "retrieval_queries.json"
RESULT_PATH = ROOT / "evaluation" / "retrieval_results.json"


def unique_careers(results: list[dict]) -> list[str]:
    names: list[str] = []
    for result in results:
        name = result["career_name"]
        if name not in names:
            names.append(name)
    return names


def main() -> int:
    dataset = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    retriever = SemanticRetriever()
    rows: list[dict] = []
    latencies: list[float] = []
    for item in dataset:
        started = time.perf_counter()
        results = retriever.retrieve(item["query"], top_k=20)
        latency_ms = (time.perf_counter() - started) * 1000
        latencies.append(latency_ms)
        rows.append({"query": item["query"], "relevant_careers": item["relevant_careers"], "retrieved_careers": unique_careers(results), "top_results": [{"career_name": result["career_name"], "career_id": result["career_id"], "score": round(result["score"], 6), "chunk_id": result["chunk_id"]} for result in results[:5]], "latency_ms": round(latency_ms, 3)})
    metrics: dict[str, dict[str, float]] = {}
    for k in (1, 3, 5):
        precisions: list[float] = []
        recalls: list[float] = []
        for row in rows:
            expected = set(row["relevant_careers"])
            retrieved = row["retrieved_careers"][:k]
            hits = len(expected.intersection(retrieved))
            precisions.append(hits / k)
            recalls.append(hits / len(expected) if expected else 0.0)
        metrics[f"k_{k}"] = {"precision": round(sum(precisions) / len(precisions), 4), "recall": round(sum(recalls) / len(recalls), 4)}
    warm_latencies = latencies[1:] if len(latencies) > 1 else latencies
    output = {"dataset_size": len(dataset), "top_k_for_search": 20, "metrics": metrics, "mean_latency_ms": round(sum(latencies) / len(latencies), 3), "cold_start_latency_ms": round(latencies[0], 3), "warm_mean_latency_ms": round(sum(warm_latencies) / len(warm_latencies), 3), "warm_p95_latency_ms": round(sorted(warm_latencies)[max(0, int(len(warm_latencies) * 0.95) - 1)], 3), "max_latency_ms": round(max(latencies), 3), "queries": rows, "limitations": ["Small manually labeled dataset; metrics are directional and not a claim of production accuracy.", "The first query includes one-time model loading; warm latency excludes that first query.", "Evaluation ranks unique career names after retrieving evidence chunks."]}
    RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    RESULT_PATH.write_text(json.dumps(output, indent=2), encoding="utf-8")
    print(json.dumps({"dataset_size": output["dataset_size"], "metrics": metrics, "cold_start_latency_ms": output["cold_start_latency_ms"], "warm_mean_latency_ms": output["warm_mean_latency_ms"], "warm_p95_latency_ms": output["warm_p95_latency_ms"], "result_path": str(RESULT_PATH.relative_to(ROOT))}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
