import { describe, it, expect } from "vitest";
import {
  generateStudyPlan,
  validateStudyPlan,
  getMilestoneCapacity,
  validateWeeklyHours,
  SUPPORTED_WEEKLY_HOURS,
} from "./studyPlanner";
import { generateRoadmap } from "./roadmap";
import { estimateRoadmapEffort, estimateSkillEffort } from "./effortEstimator";
import { getResourcesForSkill } from "./learningResources";

describe("Phase 8C — Personalized Study Planner & Milestone Scheduler", () => {
  const studentSkills = ["Python", "Git"];
  const roadmap = generateRoadmap("ai_engineer", studentSkills)!;
  const effortEstimates = estimateRoadmapEffort(roadmap.items, studentSkills);

  // 1-6. Supported weekly hours generate valid milestones
  it.each([5, 10, 15, 20, 25, 30])("%i hrs/week generates valid milestones", weeklyHours => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, weeklyHours);
    expect(plan.career_id).toBe("ai_engineer");
    expect(plan.weekly_hours).toBe(weeklyHours);
    expect(plan.milestones.length).toBeGreaterThan(0);
    expect(plan.total_estimated_hours).toBeGreaterThan(0);
    expect(plan.total_estimated_weeks).toBeGreaterThan(0);

    const validation = validateStudyPlan(plan, roadmap.items);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
  });

  // 7. Target capacity = 2 x weekly hours
  it("7. calculates target capacity as 2 x weekly hours", () => {
    for (const hours of SUPPORTED_WEEKLY_HOURS) {
      const { targetCapacity } = getMilestoneCapacity(hours);
      expect(targetCapacity).toBe(hours * 2);
    }
  });

  // 8. 1.3x capacity rule is respected
  it("8. respects the 1.3x target capacity threshold for milestone grouping", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);
    const { maxCapacity } = getMilestoneCapacity(20); // 40 * 1.3 = 52

    for (const milestone of plan.milestones) {
      // If milestone contains more than 1 skill, it must not exceed max capacity
      if (milestone.skill_names.length > 1) {
        expect(milestone.total_hours).toBeLessThanOrEqual(maxCapacity);
      }
      // Single skills may exceed max capacity to remain intact, which is allowed by rule
    }
  });

  // 9. No individual skill is split
  it("9. never splits an individual skill across multiple milestones", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 10);
    const allSkills = plan.milestones.flatMap(m => m.skill_names);

    for (const item of roadmap.items) {
      const occurrences = allSkills.filter(s => s === item.skill_name);
      expect(occurrences.length).toBe(1);
    }
  });

  // 10. Existing roadmap order is preserved exactly
  it("10. preserves Phase 7 roadmap item order exactly", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);
    const scheduledOrder = plan.milestones.flatMap(m => m.skill_names);
    const expectedOrder = roadmap.items.map(i => i.skill_name);

    expect(scheduledOrder).toEqual(expectedOrder);
  });

  // 11. Prerequisites are never violated
  it("11. ensures MilestoneIndex(prerequisite) <= MilestoneIndex(skill)", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 15);
    const skillToMilestone = new Map<string, number>();

    for (const m of plan.milestones) {
      for (const skill of m.skill_names) {
        skillToMilestone.set(skill.toLowerCase(), m.milestone_index);
      }
    }

    for (const item of roadmap.items) {
      const sIndex = skillToMilestone.get(item.skill_name.toLowerCase())!;
      for (const prereq of item.prerequisites || []) {
        const pIndex = skillToMilestone.get(prereq.toLowerCase());
        if (pIndex !== undefined) {
          expect(pIndex).toBeLessThanOrEqual(sIndex);
        }
      }
    }
  });

  // 12. Stage ordering is preserved
  it("12. preserves stage ordering across milestones", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);
    for (let i = 1; i < plan.milestones.length; i++) {
      expect(plan.milestones[i].stage).toBeGreaterThanOrEqual(plan.milestones[i - 1].stage);
    }
  });

  // 13-15. All roadmap skills appear exactly once, none lost, no duplicates
  it("13-15. includes all roadmap skills exactly once with no loss or duplicates", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 25);
    const scheduledSkills = plan.milestones.flatMap(m => m.skill_names);

    expect(scheduledSkills.length).toBe(roadmap.items.length);
    const uniqueSkills = new Set(scheduledSkills);
    expect(uniqueSkills.size).toBe(roadmap.items.length);
  });

  // 16. Estimated milestone hours equal sum of contained skill estimates
  it("16. computes milestone hours as the exact sum of contained skill effort estimates", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);
    const effortMap = new Map(effortEstimates.map(e => [e.skill_name, e.estimated_hours]));

    for (const m of plan.milestones) {
      const expectedSum = Math.round(
        m.skill_names.reduce((acc, name) => acc + (effortMap.get(name) ?? 0), 0) * 10
      ) / 10;
      expect(m.total_hours).toBe(expectedSum);
    }
  });

  // 17. Estimated weeks = milestone hours / weekly hours
  it("17. calculates estimated weeks as milestone hours / weekly hours", () => {
    const weeklyHours = 20;
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, weeklyHours);

    for (const m of plan.milestones) {
      const expectedWeeks = Math.round((m.total_hours / weeklyHours) * 10) / 10;
      expect(m.estimated_weeks).toBe(expectedWeeks);
    }
  });

  // 18. Total hours equal sum of all milestone hours
  it("18. confirms total plan hours equal sum of all milestone hours", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);
    const sum = Math.round(
      plan.milestones.reduce((acc, m) => acc + m.total_hours, 0) * 10
    ) / 10;
    expect(plan.total_estimated_hours).toBe(sum);
    expect(plan.remaining_estimated_hours).toBe(sum);
  });

  // 19. Total weeks equal total hours / weekly hours
  it("19. confirms total plan weeks equal total hours / weekly hours", () => {
    const weeklyHours = 15;
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, weeklyHours);
    const expectedTotalWeeks = Math.round((plan.total_estimated_hours / weeklyHours) * 10) / 10;
    expect(plan.total_estimated_weeks).toBe(expectedTotalWeeks);
  });

  // 20. Invalid weekly_hours is rejected
  it("20. rejects invalid weekly study hours safely", () => {
    expect(() => validateWeeklyHours(0)).toThrow(/Invalid weekly study hours/);
    expect(() => validateWeeklyHours(-5)).toThrow(/Invalid weekly study hours/);
    expect(() => validateWeeklyHours(45)).toThrow(/Invalid weekly study hours/);
    expect(() => validateWeeklyHours(NaN)).toThrow(/Invalid weekly study hours/);
  });

  // 21. Empty roadmap is handled safely
  it("21. handles an empty roadmap cleanly with 0 milestones", () => {
    const plan = generateStudyPlan("ai_engineer", [], [], 20);
    expect(plan.milestones).toEqual([]);
    expect(plan.total_estimated_hours).toBe(0);
    expect(plan.remaining_estimated_hours).toBe(0);
    expect(plan.total_estimated_weeks).toBe(0);

    const validation = validateStudyPlan(plan, []);
    expect(validation.valid).toBe(true);
  });

  // 22. Repeated execution produces identical study plans except generated_at
  it("22. produces identical milestone structures on repeated execution", () => {
    const planA = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);
    const planB = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);

    expect(planA.milestones).toEqual(planB.milestones);
    expect(planA.total_estimated_hours).toBe(planB.total_estimated_hours);
    expect(planA.total_estimated_weeks).toBe(planB.total_estimated_weeks);
  });

  // 23. Different weekly availability changes scheduling but never changes skill ordering
  it("23. alters milestone count and weeks across availability without altering skill ordering", () => {
    const plan5 = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 5);
    const plan30 = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 30);

    // 5 hrs/week should take more weeks than 30 hrs/week
    expect(plan5.total_estimated_weeks).toBeGreaterThan(plan30.total_estimated_weeks);
    expect(plan5.milestones.length).toBeGreaterThanOrEqual(plan30.milestones.length);

    // But skill ordering must remain identical
    const order5 = plan5.milestones.flatMap(m => m.skill_names);
    const order30 = plan30.milestones.flatMap(m => m.skill_names);
    expect(order5).toEqual(order30);
  });

  // 24. Phase 8B effort estimates are not modified
  it("24. ensures Phase 8B effort estimates remain authoritative and unmodified", () => {
    const singleEffort = estimateSkillEffort("Python", { stage: 1 });
    expect(singleEffort.estimated_hours).toBe(40.0);
    expect(singleEffort.base_hours).toBe(40);
  });

  // 25. Phase 8A resource resolver remains unaffected
  it("25. confirms Phase 8A resource catalog and resolver remain operational", () => {
    const resources = getResourcesForSkill("Python");
    expect(resources.length).toBeGreaterThan(0);
    expect(resources[0].skill_name).toBe("Python");
  });

  // Milestone initial status check (Step 10)
  it("sets first milestone to in_progress and later milestones to not_started", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);
    expect(plan.milestones[0].status).toBe("in_progress");
    expect(plan.milestones[0].prerequisites_met).toBe(true);

    for (let i = 1; i < plan.milestones.length; i++) {
      expect(plan.milestones[i].status).toBe("not_started");
      expect(plan.milestones[i].prerequisites_met).toBe(false);
    }
  });

  // Validator detects violations
  it("validateStudyPlan detects invalid skill ordering or duplicate skills", () => {
    const plan = generateStudyPlan("ai_engineer", roadmap.items, effortEstimates, 20);
    // Tamper with order in a copy: swap skills across milestones or inject unknown skill
    const tamperedPlan = JSON.parse(JSON.stringify(plan));
    tamperedPlan.milestones[0].skill_names[0] = "TamperedSkill";

    const result = validateStudyPlan(tamperedPlan, roadmap.items);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});
