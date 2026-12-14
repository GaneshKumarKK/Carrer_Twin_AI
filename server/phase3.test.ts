import { describe, expect, it } from "vitest";
import { getCareer, getCareerSkills, listCareers, listSkills } from "./knowledge";

describe("CareerTwin Phase 3 knowledge base", () => {
  it("loads all eight source-of-truth careers", () => {
    const careers = listCareers();
    expect(careers).toHaveLength(8);
    expect(careers.map(career => career.career_id)).toEqual([
      "ai_engineer", "cloud_engineer", "cybersecurity_engineer", "data_engineer",
      "data_scientist", "genai_engineer", "ml_engineer", "software_engineer",
    ]);
  });

  it("returns detailed career content and normalized skills", () => {
    const career = getCareer("genai_engineer");
    expect(career?.career_name).toBe("Generative AI Engineer");
    expect(career?.learning_path.intermediate).toContain("Retrieval-Augmented Generation");
    expect(getCareerSkills("data_scientist")?.programming_languages).toContain("Python");
    const taxonomy = listSkills();
    expect(taxonomy.find(skill => skill.canonical_name === "Python")?.aliases).toContain("python");
    expect(new Set(taxonomy.map(skill => skill.canonical_name)).size).toBe(taxonomy.length);
  });

  it("rejects unknown career IDs without fabricating content", () => {
    expect(getCareer("not_a_real_career")).toBeUndefined();
    expect(getCareerSkills("not_a_real_career")).toBeUndefined();
  });
});
