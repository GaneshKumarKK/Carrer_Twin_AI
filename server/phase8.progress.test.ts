import { describe, it, expect } from "vitest";
import {
  calculateProgressIntelligence,
  validateProgressIntelligence,
} from "./progressIntelligence";
import { getCareer } from "./knowledge";
import { generateRoadmap } from "./roadmap";
import { estimateRoadmapEffort, estimateSkillEffort } from "./effortEstimator";
import { generateStudyPlan } from "./studyPlanner";

describe("Phase 8D — Progress Intelligence Engine", () => {
  const career = getCareer("ai_engineer")!;
  const allCareerSkillNames = career.required_skills.map(s => s.name);

  // 1. Empty student skill set
  it("1. handles empty student skill set cleanly", () => {
    const roadmap = generateRoadmap("ai_engineer", [])!;
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: [],
      roadmapItems: roadmap.items,
      weeklyHours: 20,
    });

    expect(progress.matched_skills_count).toBe(0);
    expect(progress.missing_skills_count).toBe(career.required_skills.length);
    expect(progress.initial_match_percentage).toBe(0);
    expect(progress.current_match_percentage).toBe(0);
  });

  // 2. All career skills matched
  it("2. handles all career skills matched (100% initial match)", () => {
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: allCareerSkillNames,
      roadmapItems: [],
      weeklyHours: 20,
    });

    expect(progress.matched_skills_count).toBe(career.required_skills.length);
    expect(progress.missing_skills_count).toBe(0);
    expect(progress.initial_match_percentage).toBe(100);
    expect(progress.current_match_percentage).toBe(100);
    expect(progress.effort_completion_percentage).toBe(0);
    expect(progress.remaining_hours).toBe(0);
    expect(progress.projected_completion_weeks).toBe(0);
  });

  // 3. No career skills matched
  it("3. handles completely unrelated student skills (0% match)", () => {
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["NonExistentSkillA", "UnrelatedSkillB"],
      roadmapItems: [],
      weeklyHours: 20,
    });

    expect(progress.matched_skills_count).toBe(0);
    expect(progress.missing_skills_count).toBe(career.required_skills.length);
    expect(progress.initial_match_percentage).toBe(0);
    expect(progress.current_match_percentage).toBe(0);
  });

  // 4. Partial career skill match
  it("4. computes partial skill matches accurately", () => {
    // 2 skills: Python, Git
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: [],
      weeklyHours: 20,
    });

    expect(progress.matched_skills_count).toBe(2);
    expect(progress.missing_skills_count).toBe(career.required_skills.length - 2);
    expect(progress.total_skills).toBe(career.required_skills.length);
  });

  // 5. Initial match percentage
  it("5. computes initial match percentage correctly", () => {
    // 2 skills out of 9 = 2/9 * 100 = 22.2%
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: [],
      weeklyHours: 20,
    });

    const expectedPct = Math.round((2 / career.required_skills.length) * 1000) / 10;
    expect(progress.initial_match_percentage).toBe(expectedPct);
  });

  // 6. Current match percentage
  it("6. reflects initial match when no roadmap items are completed", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items, // all not_started
      weeklyHours: 20,
    });

    expect(progress.current_match_percentage).toBe(progress.initial_match_percentage);
  });

  // 7. Learning-source skill increases current match
  it("7. increases current match percentage when roadmap items become completed", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    // Complete first missing skill (e.g. APIs)
    const items = roadmap.items.map((item, idx) =>
      idx === 0 ? { ...item, status: "completed" as const } : item
    );

    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      weeklyHours: 20,
    });

    // 2 initial + 1 completed = 3 skills matched currently
    const expectedCurrent = Math.round((3 / career.required_skills.length) * 1000) / 10;
    expect(progress.current_match_percentage).toBe(expectedCurrent);
    expect(progress.current_match_percentage).toBeGreaterThan(progress.initial_match_percentage);
  });

  // 8. Duplicate skill does not double-count
  it("8. avoids double-counting duplicate student skills", () => {
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "python", "Python", "Git"],
      roadmapItems: [],
      weeklyHours: 20,
    });

    expect(progress.matched_skills_count).toBe(2);
  });

  // 9. Completed roadmap item count
  it("9. counts completed roadmap items accurately", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const items = roadmap.items.map((item, idx) =>
      idx === 0 ? { ...item, status: "completed" as const } : item
    );
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      weeklyHours: 20,
    });
    expect(progress.completed_items_count).toBe(1);
  });

  // 10. In-progress roadmap item count
  it("10. counts in-progress roadmap items accurately", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const items = roadmap.items.map((item, idx) =>
      idx === 1 ? { ...item, status: "in_progress" as const } : item
    );
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      weeklyHours: 20,
    });
    expect(progress.in_progress_items_count).toBe(1);
  });

  // 11. Not-started roadmap item count
  it("11. counts not-started roadmap items accurately", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items,
      weeklyHours: 20,
    });
    expect(progress.not_started_items_count).toBe(roadmap.items.length);
  });

  // 12. Status counts sum correctly
  it("12. confirms status counts sum to total roadmap items", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const items = roadmap.items.map((item, idx) => {
      if (idx === 0) return { ...item, status: "completed" as const };
      if (idx === 1) return { ...item, status: "in_progress" as const };
      return { ...item, status: "not_started" as const };
    });
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      weeklyHours: 20,
    });
    expect(
      progress.completed_items_count +
        progress.in_progress_items_count +
        progress.not_started_items_count
    ).toBe(items.length);
  });

  // 13. Total effort hours
  it("13. calculates total effort hours accurately", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items,
      effortEstimates: effort,
      weeklyHours: 20,
    });
    const expectedTotal = Math.round(
      effort.reduce((acc, e) => acc + e.estimated_hours, 0) * 10
    ) / 10;
    expect(progress.total_hours).toBe(expectedTotal);
  });

  // 14. Completed effort hours
  it("14. calculates completed effort hours accurately", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const items = roadmap.items.map((item, idx) =>
      idx === 0 ? { ...item, status: "completed" as const } : item
    );
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      effortEstimates: effort,
      weeklyHours: 20,
    });
    expect(progress.completed_hours).toBe(effort[0].estimated_hours);
  });

  // 15. Remaining effort hours
  it("15. calculates remaining effort hours accurately", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const items = roadmap.items.map((item, idx) =>
      idx === 0 ? { ...item, status: "completed" as const } : item
    );
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      effortEstimates: effort,
      weeklyHours: 20,
    });
    const expectedRemaining = Math.round((progress.total_hours - progress.completed_hours) * 10) / 10;
    expect(progress.remaining_hours).toBe(expectedRemaining);
  });

  // 16. Effort completion percentage
  it("16. computes effort completion percentage strictly based on hours", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const items = roadmap.items.map((item, idx) =>
      idx === 0 ? { ...item, status: "completed" as const } : item
    );

    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      effortEstimates: effort,
      weeklyHours: 20,
    });

    const expectedPct = Math.round((progress.completed_hours / progress.total_hours) * 1000) / 10;
    expect(progress.effort_completion_percentage).toBe(expectedPct);
    expect(progress.effort_completion_percentage).toBeGreaterThan(0);
    expect(progress.effort_completion_percentage).toBeLessThanOrEqual(100);
  });

  // 17. Skill completion percentage
  it("17. computes skill completion percentage strictly based on item count", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const items = roadmap.items.map((item, idx) =>
      idx < 2 ? { ...item, status: "completed" as const } : item
    );

    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      weeklyHours: 20,
    });

    const expectedPct = Math.round((2 / items.length) * 1000) / 10;
    expect(progress.skill_completion_percentage).toBe(expectedPct);
  });

  // 18. 10 hrs/week projected completion
  it("18. calculates projected completion weeks for 10 hrs/week", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items,
      effortEstimates: effort,
      weeklyHours: 10,
    });
    expect(progress.projected_completion_weeks).toBe(
      Math.ceil(progress.remaining_hours / 10)
    );
  });

  // 19. 20 hrs/week projected completion
  it("19. calculates projected completion weeks for 20 hrs/week", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items,
      effortEstimates: effort,
      weeklyHours: 20,
    });
    expect(progress.projected_completion_weeks).toBe(
      Math.ceil(progress.remaining_hours / 20)
    );
  });

  // 20. Remaining hours = 0 gives 0 projected weeks
  it("20. returns 0 projected weeks when remaining hours is 0", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const allCompletedItems = roadmap.items.map(item => ({
      ...item,
      status: "completed" as const,
    }));

    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: allCompletedItems,
      weeklyHours: 20,
    });

    expect(progress.remaining_hours).toBe(0);
    expect(progress.projected_completion_weeks).toBe(0);
    expect(progress.effort_completion_percentage).toBe(100);
    expect(progress.skill_completion_percentage).toBe(100);
  });

  // 21. Active milestone selection
  it("21. identifies the first incomplete milestone as active", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effort, 20);

    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items,
      effortEstimates: effort,
      studyPlan: plan,
      weeklyHours: 20,
    });

    expect(progress.active_milestone_index).toBe(1);
  });

  // 22. All milestones completed gives null active milestone
  it("22. sets active_milestone_index to null when all milestones are completed", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effort, 20);

    const completedPlan = {
      ...plan,
      milestones: plan.milestones.map(m => ({ ...m, status: "completed" as const })),
    };
    const completedItems = roadmap.items.map(i => ({ ...i, status: "completed" as const }));

    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: completedItems,
      effortEstimates: effort,
      studyPlan: completedPlan,
      weeklyHours: 20,
    });

    expect(progress.active_milestone_index).toBeNull();
  });

  // 23. Invalid weekly hours rejected
  it("23. rejects invalid weekly study hours safely", () => {
    expect(() =>
      calculateProgressIntelligence({
        career,
        studentSkills: [],
        weeklyHours: 0,
      })
    ).toThrow(/Invalid weekly study hours/);

    expect(() =>
      calculateProgressIntelligence({
        career,
        studentSkills: [],
        weeklyHours: -10,
      })
    ).toThrow(/Invalid weekly study hours/);
  });

  // 24. Deterministic repeated execution
  it("24. returns identical progress intelligence across repeated runs", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const runs = Array.from({ length: 5 }, () =>
      calculateProgressIntelligence({
        career,
        studentSkills: ["Python", "Git"],
        roadmapItems: roadmap.items,
        weeklyHours: 20,
      })
    );

    for (let i = 1; i < runs.length; i++) {
      expect(runs[i]).toEqual(runs[0]);
    }
  });

  // 25. Floating-point rounding consistency
  it("25. preserves stable single-decimal-place floating-point rounding", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items,
      weeklyHours: 20,
    });

    const isSingleDecimalOrInt = (n: number) => {
      const parts = n.toString().split(".");
      return parts.length === 1 || parts[1].length <= 1;
    };

    expect(isSingleDecimalOrInt(progress.total_hours)).toBe(true);
    expect(isSingleDecimalOrInt(progress.completed_hours)).toBe(true);
    expect(isSingleDecimalOrInt(progress.remaining_hours)).toBe(true);
    expect(isSingleDecimalOrInt(progress.effort_completion_percentage)).toBe(true);
    expect(isSingleDecimalOrInt(progress.skill_completion_percentage)).toBe(true);
    expect(isSingleDecimalOrInt(progress.initial_match_percentage)).toBe(true);
    expect(isSingleDecimalOrInt(progress.current_match_percentage)).toBe(true);
  });

  // 26. Current match cannot exceed 100%
  it("26. guarantees current match percentage never exceeds 100%", () => {
    const roadmap = generateRoadmap("ai_engineer", allCareerSkillNames)!;
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: [...allCareerSkillNames, "ExtraSkillA", "ExtraSkillB"],
      roadmapItems: roadmap.items,
      weeklyHours: 20,
    });

    expect(progress.current_match_percentage).toBeLessThanOrEqual(100);
  });

  // 27. Progress validator detects inconsistent totals
  it("27. detects inconsistent skill totals via validator", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items,
      weeklyHours: 20,
    });

    // Inconsistent copy
    const tampered = { ...progress, matched_skills_count: progress.total_skills + 5 };
    const validation = validateProgressIntelligence(tampered, {
      totalRoadmapItems: roadmap.items.length,
    });

    expect(validation.valid).toBe(false);
    expect(validation.errors.length).toBeGreaterThan(0);
  });

  // 28. Progress validator detects inconsistent hours
  it("28. detects inconsistent hours via validator", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: roadmap.items,
      weeklyHours: 20,
    });

    // Inconsistent remaining hours
    const tampered = { ...progress, remaining_hours: progress.total_hours + 100 };
    const validation = validateProgressIntelligence(tampered, {
      totalRoadmapItems: roadmap.items.length,
    });

    expect(validation.valid).toBe(false);
    expect(validation.errors.length).toBeGreaterThan(0);
  });

  // 29. Phase 8B effort estimates remain unchanged
  it("29. confirms Phase 8B effort estimates remain authoritative and unaffected", () => {
    const effort = estimateSkillEffort("Python", { stage: 1 });
    expect(effort.estimated_hours).toBe(40.0);
  });

  // 30. Phase 8C study-plan ordering remains unchanged
  it("30. confirms Phase 8C study plan sequence remains unaffected", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const plan = generateStudyPlan("ai_engineer", roadmap.items, 20);
    const planSkillNames = plan.milestones.flatMap(m => m.skill_names);
    const roadmapSkillNames = roadmap.items.map(i => i.skill_name);

    expect(planSkillNames).toEqual(roadmapSkillNames);
  });

  // 31. Concept distinction check (Step 16)
  it("31. maintains clear distinction between Career Match, Skill Completion, and Effort Completion", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const items = roadmap.items.map((item, idx) =>
      idx === 0 ? { ...item, status: "completed" as const } : item
    );

    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: items,
      weeklyHours: 20,
    });

    // All three metrics measure different facets and are not coerced into a single score
    expect(typeof progress.current_match_percentage).toBe("number");
    expect(typeof progress.skill_completion_percentage).toBe("number");
    expect(typeof progress.effort_completion_percentage).toBe("number");

    // Skill completion (1/7 items = 14.3%) vs match (3/9 skills = 33.3%)
    expect(progress.skill_completion_percentage).not.toBe(progress.current_match_percentage);
  });

  // 32. Active milestone advances as milestones are completed
  it("32. advances active milestone when milestone 1 is completed", () => {
    const roadmap = generateRoadmap("ai_engineer", ["Python", "Git"])!;
    const effort = estimateRoadmapEffort(roadmap.items, ["Python", "Git"]);
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effort, 20);

    // Mark milestone 1 skills as completed
    const m1Skills = new Set(plan.milestones[0].skill_names);
    const updatedItems = roadmap.items.map(i =>
      m1Skills.has(i.skill_name) ? { ...i, status: "completed" as const } : i
    );
    const updatedPlan = {
      ...plan,
      milestones: plan.milestones.map((m, idx) =>
        idx === 0 ? { ...m, status: "completed" as const } : m
      ),
    };

    const progress = calculateProgressIntelligence({
      career,
      studentSkills: ["Python", "Git"],
      roadmapItems: updatedItems,
      effortEstimates: effort,
      studyPlan: updatedPlan,
      weeklyHours: 20,
    });

    expect(progress.active_milestone_index).toBe(2);
  });
});
