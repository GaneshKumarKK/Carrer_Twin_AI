from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.ai.retrieval.retriever import SemanticRetriever
from app.ai.vector_store.faiss_store import IndexNotReadyError


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--query", required=True)
    parser.add_argument("--top-k", type=int, default=5)
    args = parser.parse_args()
    try:
        retriever = SemanticRetriever()
        results = retriever.retrieve(args.query, top_k=max(1, min(args.top_k, 20)))
        print(json.dumps({"query": args.query, "results": results, "manifest": {key: value for key, value in retriever.manifest.items() if key != "index_directory"}}, ensure_ascii=False))
        return 0
    except (IndexNotReadyError, ValueError) as exc:
        print(json.dumps({"error": str(exc)}))
        return 2
    except Exception:
        print(json.dumps({"error": "Semantic search is temporarily unavailable."}))
        return 3


if __name__ == "__main__":
    raise SystemExit(main())
