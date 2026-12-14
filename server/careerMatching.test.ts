import { describe, expect, it } from "vitest";
import { getCareer } from "./knowledge";
import { buildCareerExplanationPrompt, explainCareerMatch, fallbackCareerExplanation } from "./careerExplanation";
import { getCareerMatch, matchCareer, matchCareers, normalizeStudentSkills } from "./careerMatching";
import type { LLMProvider } from "./llmProvider";

const aiCareer = getCareer("ai_engineer")!;
const halfAiSkills = aiCareer.required_skills.slice(0, Math.ceil(aiCareer.required_skills.length / 2)).map(skill => skill.name);

class StableProvider implements LLMProvider {
  model = "mock-explanation";
  async generateGroundedAnswer() { return "This explanation preserves the structured match facts and describes skill alignment only."; }
}
class FailingProvider implements LLMProvider {
  model = "offline-explanation";
  async generateGroundedAnswer() { throw new Error("provider unavailable"); }
}

describe("CareerTwin Phase 6 deterministic matching", () => {
  it("returns 100% when a student has every required skill", () => {
    const result = matchCareer(aiCareer, aiCareer.required_skills.map(skill => skill.name));
    expect(result.match_percentage).toBe(100);
    expect(result.matched_skill_count).toBe(result.total_required_skills);
    expect(result.missing_skills).toEqual([]);
  });

  it("returns the exact baseline percentage for half of a career's requirements", () => {
    const result = matchCareer(aiCareer, halfAiSkills);
    expect(result.match_percentage).toBe(Math.round((halfAiSkills.length / aiCareer.required_skills.length) * 1000) / 10);
    expect(result.missing_skill_count).toBe(aiCareer.required_skills.length - halfAiSkills.length);
  });

  it("returns 0% for no skills and does not crash", () => {
    const result = matchCareer(aiCareer, []);
    expect(result.match_percentage).toBe(0);
    expect(result.match_category).toBe("Early Match");
    expect(result.matched_skills).toEqual([]);
  });

  it("normalizes supported aliases and removes duplicate skills", () => {
    expect(normalizeStudentSkills(["python", "Python programming", "python", "python3", "JS", "unknown skill"])).toEqual(["JavaScript", "Python"]);
  });

  it("does not let duplicate profile or resume rows inflate a score", () => {
    const once = matchCareer(aiCareer, ["Python", "Machine Learning"]);
    const repeated = matchCareer(aiCareer, ["Python", "Python", "python", "Machine Learning", "ML"]);
    expect(repeated.match_percentage).toBe(once.match_percentage);
    expect(repeated.matched_skill_count).toBe(once.matched_skill_count);
  });

  it("reflects manual add and remove behavior immediately", () => {
    const withoutPython = getCareerMatch("ai_engineer", ["Machine Learning"] )!;
    const withPython = getCareerMatch("ai_engineer", ["Machine Learning", "Python"] )!;
    const removedAgain = getCareerMatch("ai_engineer", ["Machine Learning"] )!;
    expect(withPython.match_percentage).toBeGreaterThan(withoutPython.match_percentage);
    expect(removedAgain.match_percentage).toBe(withoutPython.match_percentage);
  });

  it("reflects resume-derived skills as structured inputs", () => {
    const result = getCareerMatch("ai_engineer", [{ skillName: "Python", source: "resume", confidence: 90 }, { skillName: "Git", source: "resume", confidence: 90 }])!;
    expect(result.matched_skills).toEqual(expect.arrayContaining(["Python", "Git"]));
  });

  it("scores careers independently and ranks deterministically by score then name", () => {
    const first = matchCareers(["Python", "Machine Learning", "SQL"]);
    const second = matchCareers(["Python", "Machine Learning", "SQL"]);
    expect(first).toEqual(second);
    expect(first.map(result => result.match_percentage)).toEqual([...first.map(result => result.match_percentage)].sort((a, b) => b - a));
  });

  it("exposes factual explanations without employability claims", () => {
    const result = matchCareer(aiCareer, ["Python"]);
    expect(result.factual_explanation).toContain("match");
    expect(result.factual_explanation).toContain("skill alignment only");
    expect(result.factual_explanation).not.toMatch(/guaranteed|definitely get a job|employability prediction/i);
  });
});

describe("Phase 6 Gemini explanation layer", () => {
  it("passes structured facts to the provider without allowing it to calculate", async () => {
    const match = matchCareer(aiCareer, ["Python", "Machine Learning"]);
    const prompt = buildCareerExplanationPrompt(match);
    expect(prompt).toContain(`${match.match_percentage}%`);
    expect(prompt).toContain(match.missing_skills[0]);
    expect(prompt).toContain("Do not add skills or requirements");
    const explanation = await explainCareerMatch(match, new StableProvider());
    expect(explanation.generated).toBe(true);
    expect(explanation.prompt_version).toBe("v1");
    expect(explanation.text).toContain("structured match facts");
  });

  it("keeps deterministic match facts when the provider fails", async () => {
    const match = matchCareer(aiCareer, ["Python"]);
    const explanation = await explainCareerMatch(match, new FailingProvider());
    expect(explanation.generated).toBe(false);
    expect(explanation.text).toBe(fallbackCareerExplanation(match));
    expect(match.match_percentage).toBe(11.1);
  });

  it("does not expose another student's data through the matching service", () => {
    const studentA = matchCareers(["Python"]);
    const studentB = matchCareers(["Docker"]);
    expect(studentA).not.toEqual(studentB);
    expect(studentA[0]?.matched_skills).not.toEqual(studentB[0]?.matched_skills);
  });
});
