import { readFile, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { ragService } from "../server/ragService";

type Item = { id: string; question: string; expected_careers: string[]; answerable: boolean };
const items = JSON.parse(await readFile(new URL("../evaluation/rag_questions.json", import.meta.url), "utf8")) as Item[];
const rows: Array<Record<string, unknown>> = [];
let success = 0;
let grounded = 0;
let insufficientHandled = 0;
const latencies: number[] = [];
for (const item of items) {
  const started = performance.now();
  try {
    const result = await ragService.answer(item.question, { topK: 5 });
    const latency = performance.now() - started;
    latencies.push(latency);
    success += 1;
    const sourceNames = result.sources.map(source => source.career.toLowerCase());
    const answerText = result.answer.toLowerCase();
    const isGrounded = result.retrieved_chunks.some(chunk => answerText.includes(String(chunk.career_name ?? "").toLowerCase())) || sourceNames.some(name => answerText.includes(name));
    if (isGrounded) grounded += 1;
    if (!item.answerable && /(insufficient|not available|does not contain|cannot provide|not covered|no information)/i.test(result.answer)) insufficientHandled += 1;
    rows.push({ id: item.id, answerable: item.answerable, success: true, grounded: isGrounded, insufficient_context_handled: !item.answerable ? /(insufficient|not available|does not contain|cannot provide|not covered|no information)/i.test(result.answer) : null, latency_ms: Math.round(latency * 1000) / 1000, model: result.model, source_count: result.sources.length, answer: result.answer });
  } catch (error) {
    rows.push({ id: item.id, answerable: item.answerable, success: false, grounded: false, insufficient_context_handled: false, error: error instanceof Error ? error.message : "unknown" });
  }
}
const sorted = [...latencies].sort((a, b) => a - b);
const p95 = sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)] : 0;
const output = { dataset_size: items.length, answerable_questions: items.filter(item => item.answerable).length, out_of_scope_questions: items.filter(item => !item.answerable).length, successful_response_rate: success / items.length, grounded_response_rate: grounded / Math.max(1, success), insufficient_context_handling_rate: insufficientHandled / Math.max(1, items.filter(item => !item.answerable).length), mean_response_latency_ms: latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : null, p95_response_latency_ms: p95 || null, methodology: "Groundedness is a conservative automated heuristic requiring an answer to mention a retrieved career name; insufficient-context handling is matched against explicit limitation language. These metrics are directional and should be supplemented by human review.", rows };
await writeFile(new URL("../evaluation/rag_results.json", import.meta.url), JSON.stringify(output, null, 2));
console.log(JSON.stringify({ ...output, rows: undefined, result_path: "evaluation/rag_results.json" }, null, 2));
