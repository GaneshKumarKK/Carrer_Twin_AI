import { performance } from "node:perf_hooks";
import { searchCareerKnowledge } from "./vectorSearch";
import { GeminiProvider, LLMProvider, LLMProviderError } from "./llmProvider";
import { buildGroundingPrompt, RAG_PROMPT_VERSION, RAG_SYSTEM_INSTRUCTIONS } from "./ragPrompt";

const MAX_QUESTION_LENGTH = 1000;
const DEFAULT_TOP_K = 5;
const defaultMinScore = () => Number(process.env.RAG_MIN_SCORE || "0.35");

export class RagError extends Error {
  code: "BAD_REQUEST" | "NO_EVIDENCE" | "LLM_ERROR" | "RETRIEVAL_ERROR";
  constructor(message: string, code: RagError["code"]) { super(message); this.name = "RagError"; this.code = code; }
}

export type RetrievedChunk = {
  chunk_id?: string;
  career_id?: string;
  career_name?: string;
  category?: string;
  document_type?: string;
  source?: string;
  section?: string;
  skill_category?: string | null;
  score: number;
  text: string;
  [key: string]: unknown;
};

export type RagResponse = {
  answer: string;
  sources: Array<{ career: string; career_id?: string; category?: string; section?: string; source?: string; score: number; chunk_id?: string }>;
  retrieved_chunks: RetrievedChunk[];
  retrieval_scores: number[];
  model: string;
  latency_ms: number;
  prompt_version: string;
};

type RetrievalFn = (query: string, topK?: number) => Promise<{ results: Array<Record<string, unknown>> }>;

function contextFor(chunks: RetrievedChunk[]): string {
  return chunks.map((chunk, index) => `[Evidence ${index + 1} | ${chunk.chunk_id ?? "unknown"} | ${chunk.career_name ?? "Unknown career"} | score ${chunk.score.toFixed(3)}]\n${chunk.text}`).join("\n\n");
}

function sourceFor(chunk: RetrievedChunk) {
  return { career: chunk.career_name ?? "Unknown career", career_id: chunk.career_id, category: chunk.category, section: chunk.section, source: chunk.source, score: chunk.score, chunk_id: chunk.chunk_id };
}

export class RagService {
  constructor(private readonly provider: LLMProvider = new GeminiProvider(), private readonly retrieveFn: RetrievalFn = searchCareerKnowledge) {}

  async answer(question: string, options: { topK?: number; studentId?: number } = {}): Promise<RagResponse> {
    const normalized = question.trim();
    if (!normalized) throw new RagError("Question cannot be empty.", "BAD_REQUEST");
    if (normalized.length > MAX_QUESTION_LENGTH) throw new RagError(`Question must be ${MAX_QUESTION_LENGTH} characters or fewer.`, "BAD_REQUEST");
    const topK = Math.max(1, Math.min(Math.trunc(options.topK ?? Number(process.env.RAG_TOP_K || DEFAULT_TOP_K)) || DEFAULT_TOP_K, 10));
    const started = performance.now();
    let retrieved: { results: Array<Record<string, unknown>> };
    try {
      retrieved = await this.retrieveFn(normalized, topK);
    } catch (error) {
      console.error("[RAG] retrieval failure", { studentId: options.studentId, topK, promptVersion: RAG_PROMPT_VERSION });
      throw new RagError("Career knowledge retrieval is temporarily unavailable.", "RETRIEVAL_ERROR");
    }
    const chunks = retrieved.results.map(result => ({ ...result, score: Number(result.score), text: String(result.text ?? "") })) as RetrievedChunk[];
    const relevant = chunks.filter(chunk => Number.isFinite(chunk.score) && chunk.score >= defaultMinScore() && chunk.text.trim());
    if (!relevant.length) throw new RagError("The available CareerTwin knowledge is insufficient to answer that question.", "NO_EVIDENCE");
    const prompt = buildGroundingPrompt(normalized, contextFor(relevant));
    let answer: string;
    try {
      answer = await this.provider.generateGroundedAnswer({ system: RAG_SYSTEM_INSTRUCTIONS, prompt });
    } catch (error) {
      if (error instanceof LLMProviderError) throw new RagError("The CareerTwin assistant is temporarily unavailable.", "LLM_ERROR");
      throw new RagError("The CareerTwin assistant could not complete that request.", "LLM_ERROR");
    }
    const latencyMs = Math.round((performance.now() - started) * 1000) / 1000;
    console.info("[RAG] request", { studentId: options.studentId, questionLength: normalized.length, chunkIds: relevant.map(chunk => chunk.chunk_id), retrievalScores: relevant.map(chunk => chunk.score), topK, promptVersion: RAG_PROMPT_VERSION, model: this.provider.model, latencyMs, success: true });
    return { answer, sources: relevant.map(sourceFor), retrieved_chunks: relevant, retrieval_scores: relevant.map(chunk => chunk.score), model: this.provider.model, latency_ms: latencyMs, prompt_version: RAG_PROMPT_VERSION };
  }
}

export const ragService = new RagService();
