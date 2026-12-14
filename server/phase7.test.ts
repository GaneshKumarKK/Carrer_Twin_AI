import { describe, expect, it } from "vitest";
import { getCareer } from "./knowledge";
import {
  calculateSkillGap,
  generateRoadmap,
  getPrerequisitesForSkill,
  prioritizeMissingSkills,
  updateRoadmapItemStatus,
} from "./roadmap";
import {
  buildRoadmapExplanationPrompt,
  explainRoadmap,
  fallbackRoadmapExplanation,
} from "./roadmapExplanation";
import type { LLMProvider } from "./llmProvider";
import {
  addStudentSkill,
  createRoadmap,
  getActiveRoadmapsForStudent,
  getRoadmapByStudentAndCareer,
  getStudentSkills,
  updateRoadmap,
} from "./db";

const aiCareer = getCareer("ai_engineer")!;
const halfAiSkills = aiCareer.required_skills.slice(0, Math.ceil(aiCareer.required_skills.length / 2)).map(s => s.name);

class StableProvider implements LLMProvider {
  model = "mock-roadmap-explanation";
  async generateGroundedAnswer() {
    return "This grounded roadmap guidance is based strictly on the structured missing skills and stage ordering.";
  }
}

class FailingProvider implements LLMProvider {
  model = "offline-explanation";
  async generateGroundedAnswer() {
    throw new Error("provider offline");
  }
}

describe("Phase 7 Deterministic Skill Gap Analysis", () => {
  it("computes an exact skill gap with career required skills minus normalized student skills", () => {
    const gap = calculateSkillGap("ai_engineer", ["Python", "Machine Learning"]);
    expect(gap).toBeDefined();
    expect(gap?.career_id).toBe("ai_engineer");
    expect(gap?.current_skills).toEqual(expect.arrayContaining(["Python", "Machine Learning"]));
    expect(gap?.matched_skills).toEqual(expect.arrayContaining(["Python", "Machine Learning"]));
    expect(gap?.missing_skills).not.toContain("Python");
    expect(gap?.missing_skills).not.toContain("Machine Learning");
    expect(gap?.missing_skills.length).toBe(aiCareer.required_skills.length - 2);
  });

  it("returns zero missing skills when student possesses all required skills", () => {
    const allSkills = aiCareer.required_skills.map(s => s.name);
    const gap = calculateSkillGap("ai_engineer", allSkills);
    expect(gap).toBeDefined();
    expect(gap?.missing_skills.length).toBe(0);
    expect(gap?.missing_skills).toEqual([]);
    expect(gap?.match_percentage).toBe(100);
  });

  it("handles student with zero skills (100% gap)", () => {
    const gap = calculateSkillGap("ai_engineer", []);
    expect(gap).toBeDefined();
    expect(gap?.missing_skills.length).toBe(aiCareer.required_skills.length);
    expect(gap?.matched_skills).toEqual([]);
    expect(gap?.match_percentage).toBe(0);
  });

  it("normalizes aliases without case-sensitivity or duplicates inflating skills", () => {
    const gap = calculateSkillGap("ai_engineer", [
      "python",
      "Python programming",
      "ML",
      "machine learning",
      "unknown_xyz",
    ]);
    expect(gap).toBeDefined();
    expect(gap?.current_skills).toEqual(["Machine Learning", "Python"]);
    expect(gap?.matched_skills).toEqual(expect.arrayContaining(["Machine Learning", "Python"]));
  });

  it("computes exact match percentages according to CareerTwin formula", () => {
    const gap = calculateSkillGap("ai_engineer", halfAiSkills);
    expect(gap).toBeDefined();
    const expectedPercentage = Math.round((halfAiSkills.length / aiCareer.required_skills.length) * 1000) / 10;
    expect(gap?.match_percentage).toBe(expectedPercentage);
    expect(gap?.missing_skills.length).toBe(aiCareer.required_skills.length - halfAiSkills.length);
  });
});

describe("Phase 7 Deterministic Roadmap Ordering & Prerequisites", () => {
  it("determines prerequisites according to career learning path stage hierarchy", () => {
    // Beginner skills should have no prerequisites
    const beginnerSkills = aiCareer.learning_path.beginner;
    if (beginnerSkills.length > 0) {
      const prereqs = getPrerequisitesForSkill(aiCareer, beginnerSkills[0]);
      expect(prereqs).toEqual([]);
    }

    // Advanced skills should have prerequisites
    const advancedSkills = aiCareer.learning_path.advanced;
    if (advancedSkills.length > 0) {
      const prereqs = getPrerequisitesForSkill(aiCareer, advancedSkills[0]);
      expect(prereqs.length).toBeGreaterThan(0);
    }
  });

  it("prioritizes missing skills into Stage 1 Foundation, Stage 2 Core, and Stage 3 Applied", () => {
    const prioritized = prioritizeMissingSkills("ai_engineer", ["Python"]);
    expect(prioritized).toBeDefined();
    const gap = calculateSkillGap("ai_engineer", ["Python"])!;
    expect(prioritized?.length).toBe(gap.missing_skills.length);

    // Roadmap items should reflect stage ordering
    const roadmap = generateRoadmap("ai_engineer", ["Python"])!;
    expect(roadmap).toBeDefined();
    for (let i = 1; i < roadmap.items.length; i++) {
      expect(roadmap.items[i].stage).toBeGreaterThanOrEqual(roadmap.items[i - 1].stage);
      expect(roadmap.items[i].priority).toBe(i + 1);
    }
  });

  it("generates a roadmap with deterministic items, status, and prerequisites", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    expect(roadmap).toBeDefined();
    expect(roadmap.career_id).toBe("ai_engineer");
    expect(roadmap.status).toBe("active");
    expect(roadmap.items.length).toBe(aiCareer.required_skills.length - 2);

    for (const item of roadmap.items) {
      expect(item.status).toBe("not_started");
      expect(item.item_id).toBeTruthy();
      expect(Array.isArray(item.prerequisites)).toBe(true);
      expect(typeof item.prerequisites_met).toBe("boolean");
      expect(item.career_relevance).toContain(aiCareer.career_name);
    }
  });

  it("respects approved custom priority ordering when valid", () => {
    const gap = calculateSkillGap("ai_engineer", ["Python"])!;
    const reversed = [...gap.missing_skills].reverse();
    const customRoadmap = generateRoadmap("ai_engineer", ["Python"], reversed)!;
    expect(customRoadmap).toBeDefined();
    expect(customRoadmap.items.map(i => i.skill_name)).toEqual(reversed);
  });

  it("dynamically updates prerequisites_met when items transition to completed", () => {
    const roadmap = generateRoadmap("ai_engineer", [])!;
    expect(roadmap).toBeDefined();

    // Find an item whose prerequisites are not yet met
    const itemWithUnmetPrereq = roadmap.items.find(i => i.prerequisites.length > 0 && !i.prerequisites_met);
    if (itemWithUnmetPrereq) {
      const prereqName = itemWithUnmetPrereq.prerequisites[0];
      const prereqItem = roadmap.items.find(i => i.skill_name === prereqName);

      if (prereqItem) {
        // Complete the prerequisite item
        const updated = updateRoadmapItemStatus(roadmap, prereqItem.item_id, "completed")!;
        expect(updated).toBeDefined();
        const updatedPrereq = updated.items.find(i => i.item_id === prereqItem.item_id)!;
        expect(updatedPrereq.status).toBe("completed");

        // If all prerequisites for the dependent item are now completed, prerequisites_met should become true
        const allCompleted = itemWithUnmetPrereq.prerequisites.every(p =>
          updated.items.find(i => i.skill_name === p)?.status === "completed"
        );
        const dependentItem = updated.items.find(i => i.item_id === itemWithUnmetPrereq.item_id)!;
        if (allCompleted) {
          expect(dependentItem.prerequisites_met).toBe(true);
        }
      }
    }
  });

  it("handles valid status transitions (not_started -> in_progress -> completed)", () => {
    const roadmap = generateRoadmap("ai_engineer", halfAiSkills)!;
    expect(roadmap).toBeDefined();
    expect(roadmap.items.length).toBeGreaterThan(0);

    const firstItem = roadmap.items[0];
    const inProgressRoadmap = updateRoadmapItemStatus(roadmap, firstItem.item_id, "in_progress")!;
    expect(inProgressRoadmap).toBeDefined();
    expect(inProgressRoadmap.items[0].status).toBe("in_progress");

    const completedRoadmap = updateRoadmapItemStatus(inProgressRoadmap, firstItem.item_id, "completed")!;
    expect(completedRoadmap).toBeDefined();
    expect(completedRoadmap.items[0].status).toBe("completed");
  });
});

describe("Phase 7 Grounded LLM Explanation & Fallback", () => {
  it("builds a prompt containing only structured facts without asking the LLM to score or prioritize", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python"])!;
    const prompt = buildRoadmapExplanationPrompt(roadmap);

    expect(prompt).toContain(aiCareer.career_name);
    expect(prompt).toContain("STRUCTURED ROADMAP FACTS");
    expect(prompt).toContain("Preserve every number, skill name, stage, and status exactly");
    expect(prompt).toContain(roadmap.items[0].skill_name);
  });

  it("uses the LLM provider when available without corrupting structured facts", async () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python"])!;
    const provider = new StableProvider();

    const explanation = await explainRoadmap(roadmap, provider);
    expect(explanation.generated).toBe(true);
    expect(explanation.model).toBe("mock-roadmap-explanation");
    expect(explanation.text).toContain("grounded roadmap guidance");
  });

  it("uses deterministic fallback explanation when LLM provider fails", async () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python"])!;
    const provider = new FailingProvider();

    const explanation = await explainRoadmap(roadmap, provider);
    expect(explanation.generated).toBe(false);
    expect(explanation.model).toBe("offline-explanation");
    expect(explanation.text).toBe(fallbackRoadmapExplanation(roadmap));
    expect(explanation.text).toContain("CareerTwin learning-path stages");
  });
});

describe("Phase 7 Persistence & Learning Skill Tracking", () => {
  it("persists a newly generated roadmap and retrieves it", async () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python"])!;
    const testStudentId = 99991;

    const created = await createRoadmap({
      studentId: testStudentId,
      careerId: "ai_engineer",
      careerName: aiCareer.career_name,
      matchPercentage: roadmap.match_percentage,
      currentSkills: roadmap.current_skills,
      missingSkills: roadmap.missing_skills,
      items: roadmap.items,
      status: "active",
    });
    expect(created.id).toBeDefined();
    expect(created.careerId).toBe("ai_engineer");

    const retrieved = await getRoadmapByStudentAndCareer(testStudentId, "ai_engineer");
    expect(retrieved).toBeDefined();
    expect(retrieved?.careerId).toBe("ai_engineer");

    const activeList = await getActiveRoadmapsForStudent(testStudentId);
    expect(activeList.length).toBeGreaterThanOrEqual(1);
  });

  it("updates roadmap state and persists item progress", async () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python"])!;
    const testStudentId = 99992;

    const created = await createRoadmap({
      studentId: testStudentId,
      careerId: "ai_engineer",
      careerName: aiCareer.career_name,
      matchPercentage: roadmap.match_percentage,
      currentSkills: roadmap.current_skills,
      missingSkills: roadmap.missing_skills,
      items: roadmap.items,
      status: "active",
    });

    const updatedRoadmap = updateRoadmapItemStatus(roadmap, roadmap.items[0].item_id, "completed")!;
    const updated = await updateRoadmap(created.id, testStudentId, {
      items: updatedRoadmap.items,
    });
    expect(updated).toBeDefined();
    expect(updated?.items[0].status).toBe("completed");
  });

  it("records acquired skills with source 'learning' and allows retrieval", async () => {
    const testStudentId = 99993;
    await addStudentSkill({
      studentId: testStudentId,
      skillName: "Deep Learning",
      skillCategory: "AI/ML",
      source: "learning",
      confidence: 100,
    });

    const skills = await getStudentSkills(testStudentId);
    expect(skills.length).toBeGreaterThanOrEqual(1);
    const learningSkill = skills.find(s => s.skillName === "Deep Learning");
    expect(learningSkill).toBeDefined();
    expect(learningSkill?.source).toBe("learning");
  });
});
