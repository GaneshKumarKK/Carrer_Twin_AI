import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export class SemanticSearchError extends Error {
  constructor(message: string) { super(message); this.name = "SemanticSearchError"; }
}

type SearchResponse = { error?: string; query: string; results: Array<Record<string, unknown>>; manifest?: Record<string, unknown> };

export async function searchCareerKnowledge(query: string, topK = 5): Promise<SearchResponse> {
  const normalized = query.trim();
  if (!normalized) throw new SemanticSearchError("Search query cannot be empty.");
  if (normalized.length > 500) throw new SemanticSearchError("Search query must be 500 characters or fewer.");
  const boundedTopK = Math.max(1, Math.min(Math.trunc(topK) || 5, 20));
  try {
    const pythonBin = process.env.PYTHON_BIN || (process.platform === "win32" ? "python" : "python3");
    const { stdout } = await execFileAsync(pythonBin, ["backend/search_worker.py", "--query", normalized, "--top-k", String(boundedTopK)], { cwd: process.cwd(), maxBuffer: 8 * 1024 * 1024, timeout: 120_000 });
    const result = JSON.parse(stdout.trim()) as SearchResponse;
    if (result.error) throw new SemanticSearchError(result.error);
    return result;
  } catch (error) {
    if (error instanceof SemanticSearchError) throw error;
    const stdout = typeof error === "object" && error && "stdout" in error ? String(error.stdout) : "";
    try {
      const parsed = JSON.parse(stdout.trim()) as { error?: string };
      if (parsed.error) throw new SemanticSearchError(parsed.error);
    } catch (parseError) {
      if (parseError instanceof SemanticSearchError) throw parseError;
    }
    throw new SemanticSearchError("Semantic search is temporarily unavailable. The vector index may need to be built.");
  }
}
