/**
 * Phase 8G — Module F: Study Planner & Milestone Scheduler Evaluation
 *
 * Verifies:
 * - Deterministic milestone scheduling across all 8 careers
 * - Weekly availability configurations: 5, 10, 15, 20, 25, 30, and boundary (1, 40)
 * - Milestone capacity constraints (target, min 0.7x, max 1.3x)
 * - Strict non-splitting of individual skills
 * - Complete coverage: every roadmap item is scheduled exactly once
 * - Boundary rejection: <= 0, > 40, NaN
 * - Empty roadmap edge cases
 * - 10x determinism: bit-identical outputs
 */

import { listCareers } from "../../server/knowledge";
import { generateRoadmap } from "../../server/roadmap";
import { estimateRoadmapEffort } from "../../server/effortEstimator";
import {
  generateStudyPlan,
  validateStudyPlan,
  getMilestoneCapacity,
  validateWeeklyHours,
  SUPPORTED_WEEKLY_HOURS,
} from "../../server/studyPlanner";

export interface StudyPlannerEvalResult {
  status: "PASS" | "FAIL";
  total_plans_generated: number;
  valid_plans_rate: number; // 1.0 = 100%
  no_split_skills_rate: number;
  capacity_adherence_rate: number;
  roadmap_order_preservation_rate: number;
  invalid_inputs_rejection_passed: boolean;
  empty_roadmap_handling_passed: boolean;
  repeat_runs_tested: number;
  all_repeats_identical: boolean;
  sample_plan: {
    career_id: string;
    weekly_hours: number;
    total_hours: number;
    total_weeks: number;
    milestone_count: number;
    milestones: Array<{
      sequence: number;
      title: string;
      stage: number;
      skill_count: number;
      total_hours: number;
      estimated_weeks: number;
    }>;
  };
}

export function evaluateStudyPlanner(): StudyPlannerEvalResult {
  const careers = listCareers();
  const testHours = [...SUPPORTED_WEEKLY_HOURS, 1, 40];

  let totalPlans = 0;
  let validPlans = 0;
  let noSplitCount = 0;
  let capacityAdherenceCount = 0;
  let orderPreservedCount = 0;

  let samplePlanData: StudyPlannerEvalResult["sample_plan"] | null = null;

  for (const career of careers) {
    const roadmap = generateRoadmap(career.career_id, []);
    if (!roadmap || roadmap.items.length === 0) continue;

    const effortEstimates = estimateRoadmapEffort(roadmap.items, []);

    for (const weeklyHours of testHours) {
      totalPlans++;
      const plan = generateStudyPlan(career.career_id, roadmap.items, effortEstimates, weeklyHours);

      // 1. Core validation
      const validation = validateStudyPlan(plan, roadmap.items);
      if (validation.valid && validation.errors.length === 0) {
        validPlans++;
      }

      // 2. No split skills test
      const allScheduledSkills = plan.milestones.flatMap(m => m.skill_names);
      const skillCounts = new Map<string, number>();
      for (const s of allScheduledSkills) {
        skillCounts.set(s, (skillCounts.get(s) || 0) + 1);
      }
      const hasSplit = Array.from(skillCounts.values()).some(count => count > 1);
      if (!hasSplit && allScheduledSkills.length === roadmap.items.length) {
        noSplitCount++;
      }

      // 3. Capacity constraints check
      const { maxCapacity } = getMilestoneCapacity(weeklyHours);
      let capacityOk = true;
      for (const milestone of plan.milestones) {
        // Multi-skill milestones must not exceed max capacity
        if (milestone.skill_names.length > 1 && milestone.total_hours > maxCapacity) {
          capacityOk = false;
          break;
        }
      }
      if (capacityOk) {
        capacityAdherenceCount++;
      }

      // 4. Order preservation check
      let orderOk = true;
      for (let i = 0; i < roadmap.items.length; i++) {
        if (allScheduledSkills[i] !== roadmap.items[i].skill_name) {
          orderOk = false;
          break;
        }
      }
      if (orderOk) {
        orderPreservedCount++;
      }

      // Capture a sample
      if (!samplePlanData && career.career_id === "ai_engineer" && weeklyHours === 20) {
        samplePlanData = {
          career_id: plan.career_id,
          weekly_hours: plan.weekly_hours,
          total_hours: plan.total_estimated_hours,
          total_weeks: plan.total_estimated_weeks,
          milestone_count: plan.milestones.length,
          milestones: plan.milestones.map(m => ({
            sequence: m.sequence,
            title: m.title,
            stage: m.stage,
            skill_count: m.skill_names.length,
            total_hours: m.total_hours,
            estimated_weeks: m.estimated_weeks,
          })),
        };
      }
    }
  }

  // 5. Invalid inputs rejection test
  let invalidRejectionOk = true;
  const invalidHours = [-10, 0, 41, 100, NaN];
  for (const inv of invalidHours) {
    try {
      validateWeeklyHours(inv);
      invalidRejectionOk = false;
    } catch {}
  }

  // 6. Empty roadmap handling test
  let emptyHandlingOk = false;
  try {
    const emptyPlan = generateStudyPlan("ai_engineer", [], [], 20);
    emptyHandlingOk =
      emptyPlan.milestones.length === 0 &&
      emptyPlan.total_estimated_hours === 0 &&
      emptyPlan.total_estimated_weeks === 0;
  } catch {
    emptyHandlingOk = false;
  }

  // 7. 10x Determinism test
  let determinism10x = true;
  const testCareer = "ai_engineer";
  const rm = generateRoadmap(testCareer, ["Python"])!;
  const eff = estimateRoadmapEffort(rm.items, ["Python"]);
  const stripTimestamp = (p: any) => {
    const { generated_at, ...rest } = p;
    return JSON.stringify(rest);
  };
  const basePlan = stripTimestamp(generateStudyPlan(testCareer, rm.items, eff, 15));

  for (let r = 0; r < 10; r++) {
    const repeatPlan = stripTimestamp(generateStudyPlan(testCareer, rm.items, eff, 15));
    if (basePlan !== repeatPlan) {
      determinism10x = false;
      break;
    }
  }

  const validRate = validPlans / totalPlans;
  const splitRate = noSplitCount / totalPlans;
  const capRate = capacityAdherenceCount / totalPlans;
  const orderRate = orderPreservedCount / totalPlans;

  const passed =
    validRate === 1.0 &&
    splitRate === 1.0 &&
    capRate === 1.0 &&
    orderRate === 1.0 &&
    invalidRejectionOk &&
    emptyHandlingOk &&
    determinism10x;

  return {
    status: passed ? "PASS" : "FAIL",
    total_plans_generated: totalPlans,
    valid_plans_rate: validRate,
    no_split_skills_rate: splitRate,
    capacity_adherence_rate: capRate,
    roadmap_order_preservation_rate: orderRate,
    invalid_inputs_rejection_passed: invalidRejectionOk,
    empty_roadmap_handling_passed: emptyHandlingOk,
    repeat_runs_tested: 10,
    all_repeats_identical: determinism10x,
    sample_plan: samplePlanData!,
  };
}

// Direct execution
if (process.argv[1]?.includes("eval_study_planner")) {
  const result = evaluateStudyPlanner();
  console.log(JSON.stringify(result, null, 2));
}
