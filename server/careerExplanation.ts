import { GeminiProvider, type LLMProvider } from "./llmProvider";
import type { MatchedCareer } from "./careerMatching";

export const CAREER_MATCH_EXPLANATION_PROMPT_VERSION = "v1";
export const CAREER_MATCH_EXPLANATION_SYSTEM = `You explain deterministic CareerTwin skill-alignment results. Use only the structured facts supplied in the prompt. Do not change or reinterpret the percentage, counts, matched skills, missing skills, or career requirements. Do not add skills or requirements. Clearly distinguish current skill alignment from future learning needs. Do not make employability, salary, hiring, or success guarantees. If the facts are limited, say so.`;

export type CareerExplanation = { text: string; model: string; prompt_version: string; generated: boolean };

export function buildCareerExplanationPrompt(match: MatchedCareer) {
  return `STRUCTURED CAREER MATCH FACTS\nCareer: ${match.career_name}\nMatch percentage: ${match.match_percentage}%\nMatch category: ${match.match_category}\nMatched skills (${match.matched_skill_count}): ${match.matched_skills.join(", ") || "None"}\nPartially matched skills (${match.partial_skill_count}): ${match.partially_matched_skills.join(", ") || "None"}\nMissing skills (${match.missing_skill_count}): ${match.missing_skills.join(", ") || "None"}\nTotal required skills: ${match.total_required_skills}\nDescription: ${match.description}\nFactual explanation: ${match.factual_explanation}\n\nWrite a concise explanation of why this career currently aligns with the student's recorded skills. Preserve every number and list exactly. Do not add skills or requirements. Do not add recommendations, courses, timelines, or unsupported claims.`;
}

export function fallbackCareerExplanation(match: MatchedCareer) {
  const matched = match.matched_skills.length ? `Matched skills: ${match.matched_skills.join(", ")}.` : "No required skills are currently recorded as matched.";
  const missing = match.missing_skills.length ? `Skills not yet matched: ${match.missing_skills.join(", ")}.` : "All required skills in this knowledge record are matched.";
  return `${match.factual_explanation} ${matched} ${missing}`;
}

export async function explainCareerMatch(match: MatchedCareer, provider: LLMProvider = new GeminiProvider()): Promise<CareerExplanation> {
  try {
    const text = await provider.generateGroundedAnswer({ system: CAREER_MATCH_EXPLANATION_SYSTEM, prompt: buildCareerExplanationPrompt(match) });
    return { text, model: provider.model, prompt_version: CAREER_MATCH_EXPLANATION_PROMPT_VERSION, generated: true };
  } catch (error) {
    console.warn("[CareerMatch] explanation provider unavailable; returning deterministic explanation", error instanceof Error ? error.message : "unknown");
    return { text: fallbackCareerExplanation(match), model: provider.model, prompt_version: CAREER_MATCH_EXPLANATION_PROMPT_VERSION, generated: false };
  }
}
