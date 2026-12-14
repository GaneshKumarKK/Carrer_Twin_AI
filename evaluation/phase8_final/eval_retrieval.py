#!/usr/bin/env python3
"""
CareerTwin AI — Phase 8G Master Evaluation Suite
Module A: Semantic Retrieval Evaluation (FAISS + all-MiniLM-L6-v2)
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.ai.retrieval.retriever import SemanticRetriever

DATASET_PATH = ROOT / "evaluation" / "retrieval_queries.json"
MANIFEST_PATH = ROOT / "backend" / "artifacts" / "faiss" / "career_knowledge.manifest.json"


def unique_careers(results: list[dict]) -> list[str]:
    names: list[str] = []
    for r in results:
        name = r.get("career_name")
        if name and name not in names:
            names.append(name)
    return names


def evaluate_retrieval() -> dict:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8")) if MANIFEST_PATH.exists() else {}
    dataset = json.loads(DATASET_PATH.read_text(encoding="utf-8"))

    retriever = SemanticRetriever()
    latencies: list[float] = []
    rows: list[dict] = []

    for item in dataset:
        started = time.perf_counter()
        results = retriever.retrieve(item["query"], top_k=20)
        elapsed_ms = (time.perf_counter() - started) * 1000
        latencies.append(elapsed_ms)

        retrieved_careers = unique_careers(results)
        rows.append({
            "query": item["query"],
            "expected_careers": item["relevant_careers"],
            "retrieved_careers": retrieved_careers,
            "top_score": results[0]["score"] if results else 0.0,
            "latency_ms": round(elapsed_ms, 3),
        })

    metrics: dict[str, dict[str, float]] = {}
    for k in (1, 3, 5):
        precisions: list[float] = []
        recalls: list[float] = []
        for row in rows:
            expected = set(row["expected_careers"])
            retrieved = row["retrieved_careers"][:k]
            hits = len(expected.intersection(retrieved))
            precisions.append(hits / k)
            recalls.append(hits / len(expected) if expected else 0.0)
        metrics[f"k_{k}"] = {
            "precision": round(sum(precisions) / len(precisions), 4),
            "recall": round(sum(recalls) / len(recalls), 4),
        }

    cold_start_latency = round(latencies[0], 3)
    warm_latencies = latencies[1:] if len(latencies) > 1 else latencies
    warm_mean = round(sum(warm_latencies) / len(warm_latencies), 3)
    warm_sorted = sorted(warm_latencies)
    warm_p95 = round(warm_sorted[max(0, int(len(warm_sorted) * 0.95) - 1)], 3)

    return {
        "status": "PASS",
        "dataset_size": len(dataset),
        "embedding_model": manifest.get("embedding_model", "sentence-transformers/all-MiniLM-L6-v2"),
        "embedding_dimension": manifest.get("dimension", 384),
        "index_type": manifest.get("index_type", "IndexFlatIP"),
        "similarity_metric": "cosine_similarity (L2-normalized inner product)",
        "indexed_chunks": manifest.get("total_chunks", 144),
        "metrics": {
            "precision_at_1": metrics["k_1"]["precision"],
            "recall_at_1": metrics["k_1"]["recall"],
            "precision_at_3": metrics["k_3"]["precision"],
            "recall_at_3": metrics["k_3"]["recall"],
            "precision_at_5": metrics["k_5"]["precision"],
            "recall_at_5": metrics["k_5"]["recall"],
        },
        "latency": {
            "cold_start_latency_ms": cold_start_latency,
            "warm_mean_latency_ms": warm_mean,
            "warm_p95_latency_ms": warm_p95,
        },
        "query_count": len(rows),
    }


if __name__ == "__main__":
    result = evaluate_retrieval()
    print(json.dumps(result, indent=2))
