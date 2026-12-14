import { describe, it, expect } from "vitest";
import {
  getBaseHours,
  getStageFactor,
  getPrerequisiteDepth,
  getSynergyDiscount,
  estimateSkillEffort,
  estimateRoadmapEffort,
  CATEGORY_BASE_HOURS,
  SKILL_CATEGORY_MAP,
  CANONICAL_PREREQUISITES,
} from "./effortEstimator";
import { listSkills } from "./knowledge";
import { generateRoadmap } from "./roadmap";
import { getResourcesForSkill } from "./learningResources";

describe("Phase 8B — Deterministic Learning-Effort Estimator", () => {
  // 1. Base-hour category mapping
  it("1. maps skills to correct base hours across all 7 categories", () => {
    expect(getBaseHours("Python")).toBe(40); // Programming
    expect(getBaseHours("Machine Learning")).toBe(45); // AI/ML
    expect(getBaseHours("Retrieval-Augmented Generation")).toBe(35); // Generative AI
    expect(getBaseHours("PostgreSQL")).toBe(30); // Data Engineering / Databases
    expect(getBaseHours("Docker")).toBe(30); // DevOps / Cloud
    expect(getBaseHours("Network Security")).toBe(25); // Security / Testing
    expect(getBaseHours("Git")).toBe(15); // Tools / Foundational

    expect(CATEGORY_BASE_HOURS["Programming"]).toBe(40);
    expect(CATEGORY_BASE_HOURS["AI/ML"]).toBe(45);
    expect(CATEGORY_BASE_HOURS["Generative AI"]).toBe(35);
    expect(CATEGORY_BASE_HOURS["Data Engineering / Databases"]).toBe(30);
    expect(CATEGORY_BASE_HOURS["DevOps / Cloud"]).toBe(30);
    expect(CATEGORY_BASE_HOURS["Security / Testing"]).toBe(25);
    expect(CATEGORY_BASE_HOURS["Tools / Foundational"]).toBe(15);
  });

  // 2. Stage 1 multiplier = 1.0
  it("2. returns multiplier 1.0 for Stage 1 (Foundation)", () => {
    expect(getStageFactor(1)).toBe(1.0);
  });

  // 3. Stage 2 multiplier = 1.25
  it("3. returns multiplier 1.25 for Stage 2 (Core skills)", () => {
    expect(getStageFactor(2)).toBe(1.25);
  });

  // 4. Stage 3 multiplier = 1.5
  it("4. returns multiplier 1.5 for Stage 3 (Applied skills)", () => {
    expect(getStageFactor(3)).toBe(1.5);
  });

  // 5. Zero-prerequisite skill depth = 0
  it("5. returns depth 0 for zero-prerequisite skills", () => {
    expect(getPrerequisiteDepth("Python")).toBe(0);
    expect(getPrerequisiteDepth("Git")).toBe(0);
    expect(getPrerequisiteDepth("Linux")).toBe(0);
    expect(getPrerequisiteDepth("SQL")).toBe(0);
    expect(getPrerequisiteDepth("Programming fundamentals")).toBe(0);
  });

  // 6. Direct prerequisite depth
  it("6. correctly calculates direct prerequisite depth", () => {
    // APIs depends directly on Python (0 prereqs) -> depth 1
    expect(getPrerequisiteDepth("APIs")).toBe(1);
    // TypeScript depends directly on JavaScript (0 prereqs) -> depth 1
    expect(getPrerequisiteDepth("TypeScript")).toBe(1);
    // PostgreSQL depends directly on SQL (0 prereqs) -> depth 1
    expect(getPrerequisiteDepth("PostgreSQL")).toBe(1);
  });

  // 7. Multi-level prerequisite depth
  it("7. calculates multi-level prerequisite depth across chains", () => {
    // Chain: Python -> APIs -> Embeddings -> Retrieval-Augmented Generation
    const pythonDepth = getPrerequisiteDepth("Python");
    const apisDepth = getPrerequisiteDepth("APIs");
    const embeddingsDepth = getPrerequisiteDepth("Embeddings");
    const ragDepth = getPrerequisiteDepth("Retrieval-Augmented Generation");

    expect(pythonDepth).toBe(0);
    expect(apisDepth).toBe(1); // Python
    expect(embeddingsDepth).toBe(2); // APIs, Python
    expect(ragDepth).toBe(3); // Embeddings, APIs, Python

    expect(ragDepth).toBeGreaterThan(embeddingsDepth);
    expect(embeddingsDepth).toBeGreaterThan(apisDepth);
    expect(apisDepth).toBeGreaterThan(pythonDepth);
  });

  // 8. Duplicate prerequisite paths counted only once
  it("8. counts duplicate prerequisite paths only once (diamond dependency)", () => {
    // Diamond: D depends on B and C; B and C both depend on A; A has 0 prereqs.
    const diamondGraph: Record<string, string[]> = {
      "RootA": [],
      "BranchB": ["RootA"],
      "BranchC": ["RootA"],
      "LeafD": ["BranchB", "BranchC"],
    };

    const depth = getPrerequisiteDepth("LeafD", diamondGraph);
    // Unique ancestors: BranchB, BranchC, RootA => 3
    expect(depth).toBe(3);
  });

  // 9. Synergy discount is deterministic
  it("9. provides completely deterministic synergy discounts", () => {
    const student = ["Python", "NumPy"];
    const d1 = getSynergyDiscount("Pandas", student);
    const d2 = getSynergyDiscount("Pandas", student);
    const d3 = getSynergyDiscount("Pandas", student);

    expect(d1).toBe(d2);
    expect(d2).toBe(d3);
    expect(d1).toBe(0.20); // Python + NumPy are 2 related skills for Pandas
  });

  // 10. Synergy discount never exceeds 20%
  it("10. caps synergy discount strictly at 20% (0.20)", () => {
    const studentWithManySkills = [
      "Python",
      "NumPy",
      "SQL",
      "FastAPI",
      "Django",
      "JavaScript",
      "TypeScript",
    ];
    const discount = getSynergyDiscount("Pandas", studentWithManySkills);
    expect(discount).toBe(0.20);
    expect(discount).toBeLessThanOrEqual(0.20);
    expect(discount).toBeGreaterThanOrEqual(0.0);
  });

  // 11. Student with no related skills receives no synergy discount
  it("11. gives 0.0 synergy discount if student possesses no related skills", () => {
    const discount = getSynergyDiscount("Pandas", ["Git", "Linux"]);
    expect(discount).toBe(0.0);

    const emptyDiscount = getSynergyDiscount("Pandas", []);
    expect(emptyDiscount).toBe(0.0);
  });

  // 12. Final formula matches expected values
  it("12. implements the exact formula with mathematical accuracy", () => {
    // Example: BaseHours = 40, StageFactor = 1.25, PrerequisiteDepth = 2, SynergyDiscount = 0
    // Formula: 40 * 1.25 * (1 + 0.08 * 2) * (1 - 0) = 50 * 1.16 = 58.0
    const customGraph: Record<string, string[]> = {
      "SkillA": [],
      "SkillB": ["SkillA"],
      "APIs": ["SkillB"], // depth 2
    };

    // APIs has base hours 40. Custom graph gives depth 2. Stage 2 (1.25). No student skills.
    const estimate = estimateSkillEffort("APIs", {
      stage: 2,
      studentSkills: [],
      customGraph,
    });

    expect(estimate.base_hours).toBe(40);
    expect(estimate.stage_factor).toBe(1.25);
    expect(estimate.prerequisite_depth).toBe(2);
    expect(estimate.synergy_discount).toBe(0.0);
    expect(estimate.estimated_hours).toBe(58.0);

    // With 20% synergy discount: 58.0 * (1 - 0.20) = 46.4
    const estimateWithDiscount = estimateSkillEffort("APIs", {
      stage: 2,
      studentSkills: ["Python", "FastAPI"], // 2 related skills => 0.20 discount
      customGraph,
    });

    expect(estimateWithDiscount.synergy_discount).toBe(0.20);
    expect(estimateWithDiscount.estimated_hours).toBe(46.4);
  });

  // 13. Repeated execution returns identical estimates
  it("13. returns identical estimates across repeated calls", () => {
    const estimates = Array.from({ length: 10 }, () =>
      estimateSkillEffort("Machine Learning", {
        stage: 2,
        studentSkills: ["Python"],
      })
    );

    for (let i = 1; i < estimates.length; i++) {
      expect(estimates[i]).toEqual(estimates[0]);
    }
  });

  // 14. Unknown skill is rejected safely
  it("14. safely rejects unknown skills with clear errors", () => {
    expect(() => getBaseHours("NonExistentSkill123")).toThrow(/Unknown skill/);
    expect(() => getPrerequisiteDepth("NonExistentSkill123")).toThrow(/Unknown skill/);
    expect(() => getSynergyDiscount("NonExistentSkill123")).toThrow(/Unknown skill/);
    expect(() => estimateSkillEffort("NonExistentSkill123")).toThrow(/Unknown skill/);
  });

  // 15. All 53 canonical skills can receive an estimate
  it("15. can compute a valid estimate for all 53 canonical skills", () => {
    const allSkills = listSkills();
    expect(allSkills.length).toBe(53);

    for (const skill of allSkills) {
      expect(SKILL_CATEGORY_MAP[skill.canonical_name]).toBeDefined();
      expect(CANONICAL_PREREQUISITES[skill.canonical_name]).toBeDefined();

      const estimate = estimateSkillEffort(skill.canonical_name);
      expect(estimate.skill_name).toBe(skill.canonical_name);
      expect(estimate.base_hours).toBeGreaterThan(0);
      expect(estimate.stage_factor).toBe(1.25); // Default stage 2
      expect(estimate.prerequisite_depth).toBeGreaterThanOrEqual(0);
      expect(estimate.synergy_discount).toBe(0.0);
      expect(estimate.estimated_hours).toBeGreaterThan(0);
    }
  });

  // 16. Estimated hours are always positive
  it("16. ensures estimated hours are strictly positive under all variations", () => {
    const allSkills = listSkills();
    for (const skill of allSkills) {
      for (const stage of [1, 2, 3]) {
        const estWithMaxDiscount = estimateSkillEffort(skill.canonical_name, {
          stage,
          studentSkills: [
            "Python",
            "JavaScript",
            "SQL",
            "Linux",
            "Docker",
            "Machine Learning",
          ],
        });
        expect(estWithMaxDiscount.estimated_hours).toBeGreaterThan(0);
      }
    }
  });

  // 17. Existing Phase 7 roadmap ordering remains unchanged
  it("17. preserves existing Phase 7 roadmap item sequence and count exactly", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    expect(roadmap).toBeDefined();

    const effortEstimates = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);

    expect(effortEstimates.length).toBe(roadmap.items.length);
    for (let i = 0; i < roadmap.items.length; i++) {
      expect(effortEstimates[i].skill_name).toBe(roadmap.items[i].skill_name);
      expect(effortEstimates[i].estimated_hours).toBeGreaterThan(0);
    }
  });

  // 18. Phase 8A resource resolver remains unchanged
  it("18. confirms Phase 8A resource catalog and resolver are unmodified and operational", () => {
    const pythonResources = getResourcesForSkill("Python");
    expect(pythonResources.length).toBeGreaterThan(0);
    expect(pythonResources[0].skill_name).toBe("Python");
    expect(pythonResources[0].resource_id).toBe("res:python:official-tutorial");
    expect(pythonResources[0].url).toContain("python.org");

    const allSkills = listSkills();
    for (const skill of allSkills) {
      const res = getResourcesForSkill(skill.canonical_name);
      expect(res.length).toBeGreaterThanOrEqual(1);
    }
  });

  // Additional edge-case validation
  it("rejects invalid stage values safely", () => {
    expect(() => getStageFactor(0)).toThrow(/Invalid stage/);
    expect(() => getStageFactor(4)).toThrow(/Invalid stage/);
    expect(() => getStageFactor(-1)).toThrow(/Invalid stage/);
  });

  it("detects and rejects prerequisite cycles safely", () => {
    const cycleGraph: Record<string, string[]> = {
      "CycleNodeA": ["CycleNodeB"],
      "CycleNodeB": ["CycleNodeA"],
    };
    expect(() => getPrerequisiteDepth("CycleNodeA", cycleGraph)).toThrow(
      /Invalid prerequisite cycle detected/
    );
  });
});
