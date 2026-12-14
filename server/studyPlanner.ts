import type { RoadmapItem } from "./roadmap";
import type { StudentSkillInput } from "./careerMatching";
import type { SkillEffortEstimate } from "../shared/types/effort";
import type { StudyPlan, StudyMilestone } from "../shared/types/studyPlan";
import { estimateRoadmapEffort } from "./effortEstimator";

export type { StudyPlan, StudyMilestone };

export const SUPPORTED_WEEKLY_HOURS = [5, 10, 15, 20, 25, 30] as const;

export const STAGE_LABELS: Record<1 | 2 | 3, "Foundation" | "Core skills" | "Applied skills"> = {
  1: "Foundation",
  2: "Core skills",
  3: "Applied skills",
};

export interface GenerateStudyPlanOptions {
  studentSkills?: (StudentSkillInput | string)[];
  customGraph?: Record<string, string[]>;
}

export interface StudyPlanValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates declared weekly study hours.
 * Must be a positive number in the range (0, 40].
 */
export function validateWeeklyHours(weeklyHours: number): void {
  if (typeof weeklyHours !== "number" || isNaN(weeklyHours) || weeklyHours <= 0 || weeklyHours > 40) {
    throw new Error(
      `Invalid weekly study hours: ${weeklyHours}. Availability must be a positive number between 1 and 40 hours per week.`
    );
  }
}

/**
 * Calculates sprint and milestone capacity based on weekly hours.
 * Sprint duration S = 2 weeks.
 * TargetCapacity = 2 * weeklyHours.
 * MaxCapacity = 1.3 * TargetCapacity.
 * MinCapacity = 0.7 * TargetCapacity.
 */
export function getMilestoneCapacity(weeklyHours: number): {
  targetCapacity: number;
  maxCapacity: number;
  minCapacity: number;
} {
  validateWeeklyHours(weeklyHours);
  const targetCapacity = weeklyHours * 2;
  const maxCapacity = targetCapacity * 1.3;
  const minCapacity = targetCapacity * 0.7;
  return { targetCapacity, maxCapacity, minCapacity };
}

/**
 * Generates a deterministic milestone title based on stage and contained skills.
 * Never uses an LLM.
 */
export function generateMilestoneTitle(
  index: number,
  stage: 1 | 2 | 3,
  skillNames: string[]
): string {
  const lowerSkills = skillNames.map(s => s.toLowerCase());

  if (stage === 1) {
    const hasTools = lowerSkills.some(s =>
      ["git", "linux", "testing", "apis", "programming fundamentals", "python"].includes(s)
    );
    if (hasTools) return `Milestone ${index}: Foundations & Tooling`;
    return `Milestone ${index}: Foundation — ${skillNames[0] ?? "Core Skills"}`;
  }

  if (stage === 2) {
    if (lowerSkills.some(s => s.includes("learning") || s.includes("model") || s.includes("scikit"))) {
      return `Milestone ${index}: Core Machine Learning`;
    }
    if (lowerSkills.some(s => s.includes("docker") || s.includes("kubernetes") || s.includes("ci/cd"))) {
      return `Milestone ${index}: Core DevOps & Infrastructure`;
    }
    if (lowerSkills.some(s => s.includes("sql") || s.includes("postgres") || s.includes("warehousing") || s.includes("pandas"))) {
      return `Milestone ${index}: Core Data Engineering`;
    }
    return `Milestone ${index}: Core Skills — ${skillNames[0] ?? "Specialization"}`;
  }

  // Stage 3: Applied skills
  if (lowerSkills.some(s => s.includes("retrieval") || s.includes("embedding") || s.includes("language model") || s.includes("transformer"))) {
    return `Milestone ${index}: Applied AI & Retrieval`;
  }
  if (lowerSkills.some(s => s.includes("cloud") || s.includes("aws") || s.includes("azure") || s.includes("terraform"))) {
    return `Milestone ${index}: Applied Cloud Architecture`;
  }
  if (lowerSkills.some(s => s.includes("deep learning") || s.includes("pytorch") || s.includes("tensorflow"))) {
    return `Milestone ${index}: Applied Deep Learning`;
  }
  return `Milestone ${index}: Applied Skills — ${skillNames[0] ?? "Advanced Topics"}`;
}

/**
 * Generates an ordered study plan and milestones from Phase 7 roadmap items and Phase 8B effort estimates.
 * Pure deterministic scheduling algorithm.
 */
export function generateStudyPlan(
  careerId: string,
  roadmapItems: RoadmapItem[],
  effortOrWeekly?: SkillEffortEstimate[] | number,
  weeklyHoursParam?: number,
  options?: GenerateStudyPlanOptions
): StudyPlan {
  let weeklyHours: number;
  let effortEstimates: SkillEffortEstimate[];

  if (typeof effortOrWeekly === "number") {
    weeklyHours = effortOrWeekly;
    effortEstimates = estimateRoadmapEffort(roadmapItems, options?.studentSkills, options?.customGraph);
  } else if (Array.isArray(effortOrWeekly)) {
    effortEstimates = effortOrWeekly;
    weeklyHours = weeklyHoursParam ?? 20;
  } else {
    weeklyHours = weeklyHoursParam ?? 20;
    effortEstimates = estimateRoadmapEffort(roadmapItems, options?.studentSkills, options?.customGraph);
  }

  validateWeeklyHours(weeklyHours);

  const { maxCapacity } = getMilestoneCapacity(weeklyHours);

  // Map skill name to its estimated hours
  const effortBySkill = new Map<string, number>();
  for (let i = 0; i < effortEstimates.length; i++) {
    const est = effortEstimates[i];
    effortBySkill.set(est.skill_name.trim().toLowerCase(), est.estimated_hours);
  }

  if (roadmapItems.length === 0) {
    return {
      career_id: careerId,
      weekly_hours: weeklyHours,
      total_estimated_hours: 0,
      remaining_estimated_hours: 0,
      total_estimated_weeks: 0,
      milestones: [],
      generated_at: new Date().toISOString(),
    };
  }

  const scheduledSkills = new Set<string>();
  const milestones: StudyMilestone[] = [];

  let currentSkills: string[] = [];
  let currentHours = 0;
  let currentStages: (1 | 2 | 3)[] = [];
  let previousStage: 1 | 2 | 3 = 1;

  function finalizeMilestone() {
    if (currentSkills.length === 0) return;
    const milestoneIndex = milestones.length + 1;
    const stage = (currentStages.length > 0
      ? Math.max(...currentStages)
      : 1) as 1 | 2 | 3;
    const stageLabel = STAGE_LABELS[stage];
    const totalHours = Math.round(currentHours * 10) / 10;
    const estimatedWeeks = Math.round((totalHours / weeklyHours) * 10) / 10;

    milestones.push({
      milestone_index: milestoneIndex,
      title: generateMilestoneTitle(milestoneIndex, stage, currentSkills),
      stage,
      stage_label: stageLabel,
      skill_names: [...currentSkills],
      total_hours: totalHours,
      estimated_weeks: estimatedWeeks,
      status: milestoneIndex === 1 ? "in_progress" : "not_started",
      prerequisites_met: milestoneIndex === 1,
    });

    currentSkills = [];
    currentHours = 0;
    currentStages = [];
  }

  for (let i = 0; i < roadmapItems.length; i++) {
    const item = roadmapItems[i];
    const itemKey = item.skill_name.trim().toLowerCase();

    // Verify stage boundary: stage order should never regress
    if (item.stage < previousStage) {
      throw new Error(
        `Invalid roadmap ordering: Stage ${item.stage} skill "${item.skill_name}" cannot appear after Stage ${previousStage} skills.`
      );
    }
    previousStage = item.stage;

    // Verify prerequisites: all prerequisites must be completed or scheduled
    if (item.prerequisites && item.prerequisites.length > 0) {
      for (const prereq of item.prerequisites) {
        const prereqKey = prereq.trim().toLowerCase();
        // If prerequisite is in the roadmap items, it must appear before this item
        const prereqInRoadmap = roadmapItems.some(
          r => r.skill_name.trim().toLowerCase() === prereqKey
        );
        if (prereqInRoadmap && !scheduledSkills.has(prereqKey)) {
          throw new Error(
            `Prerequisite violation: skill "${item.skill_name}" requires "${prereq}", which has not been scheduled yet.`
          );
        }
      }
    }

    const itemHours = effortBySkill.get(itemKey) ?? 30.0;

    // Capacity rule: If adding this skill exceeds 1.3 * TargetCapacity AND milestone already has at least one skill:
    // close current milestone and create the next one.
    if (currentSkills.length > 0 && currentHours + itemHours > maxCapacity) {
      finalizeMilestone();
    }

    currentSkills.push(item.skill_name);
    currentHours += itemHours;
    currentStages.push(item.stage);
    scheduledSkills.add(itemKey);
  }

  // Finalize last milestone
  if (currentSkills.length > 0) {
    finalizeMilestone();
  }

  const totalEstimatedHours = Math.round(
    milestones.reduce((acc, m) => acc + m.total_hours, 0) * 10
  ) / 10;
  const totalEstimatedWeeks = Math.round(
    (totalEstimatedHours / weeklyHours) * 10
  ) / 10;

  return {
    career_id: careerId,
    weekly_hours: weeklyHours,
    total_estimated_hours: totalEstimatedHours,
    remaining_estimated_hours: totalEstimatedHours,
    total_estimated_weeks: totalEstimatedWeeks,
    milestones,
    generated_at: new Date().toISOString(),
  };
}

/**
 * Validates a generated StudyPlan against input roadmap items and prerequisite constraints.
 * Deterministic validator returning structured error messages.
 */
export function validateStudyPlan(
  plan: StudyPlan,
  roadmapItems: RoadmapItem[]
): StudyPlanValidationResult {
  const errors: string[] = [];

  // 1. Validate weekly hours
  try {
    validateWeeklyHours(plan.weekly_hours);
  } catch (err) {
    errors.push((err as Error).message);
  }

  // 2. Empty roadmap check
  if (roadmapItems.length === 0) {
    if (plan.milestones.length !== 0) {
      errors.push(`Expected 0 milestones for empty roadmap, got ${plan.milestones.length}.`);
    }
    return { valid: errors.length === 0, errors };
  }

  // 3. Verify sequential milestone indexes
  for (let i = 0; i < plan.milestones.length; i++) {
    if (plan.milestones[i].milestone_index !== i + 1) {
      errors.push(
        `Milestone at index ${i} has milestone_index ${plan.milestones[i].milestone_index}, expected ${i + 1}.`
      );
    }
  }

  // 4. Verify all roadmap items appear exactly once and order is preserved
  const allPlanSkills: string[] = [];
  const skillToMilestone = new Map<string, number>();

  for (const milestone of plan.milestones) {
    for (const skill of milestone.skill_names) {
      allPlanSkills.push(skill);
      skillToMilestone.set(skill.trim().toLowerCase(), milestone.milestone_index);
    }
  }

  if (allPlanSkills.length !== roadmapItems.length) {
    errors.push(
      `Plan contains ${allPlanSkills.length} skills, but roadmap contains ${roadmapItems.length} skills.`
    );
  }

  for (let i = 0; i < roadmapItems.length; i++) {
    const expectedSkill = roadmapItems[i].skill_name;
    const actualSkill = allPlanSkills[i];
    if (expectedSkill !== actualSkill) {
      errors.push(
        `Skill order mismatch at index ${i}: expected "${expectedSkill}", received "${actualSkill}".`
      );
    }
  }

  // Check duplicates
  const seenSkills = new Set<string>();
  for (const s of allPlanSkills) {
    const key = s.trim().toLowerCase();
    if (seenSkills.has(key)) {
      errors.push(`Duplicate skill in plan: "${s}".`);
    }
    seenSkills.add(key);
  }

  // 5. Verify prerequisite constraints: MilestoneIndex(p) <= MilestoneIndex(s)
  for (const item of roadmapItems) {
    const sKey = item.skill_name.trim().toLowerCase();
    const sMilestone = skillToMilestone.get(sKey);
    if (sMilestone === undefined) continue;

    for (const prereq of item.prerequisites || []) {
      const pKey = prereq.trim().toLowerCase();
      const pMilestone = skillToMilestone.get(pKey);
      if (pMilestone !== undefined && pMilestone > sMilestone) {
        errors.push(
          `Prerequisite constraint violated: "${prereq}" (Milestone ${pMilestone}) scheduled after "${item.skill_name}" (Milestone ${sMilestone}).`
        );
      }
    }
  }

  // 6. Verify stage ordering: milestone stages should not decrease
  for (let i = 1; i < plan.milestones.length; i++) {
    if (plan.milestones[i].stage < plan.milestones[i - 1].stage) {
      errors.push(
        `Stage ordering violated: Milestone ${i + 1} has Stage ${plan.milestones[i].stage} following Stage ${plan.milestones[i - 1].stage}.`
      );
    }
  }

  // 7. Verify hours consistency
  let sumMilestoneHours = 0;
  for (const m of plan.milestones) {
    sumMilestoneHours += m.total_hours;
    const expectedWeeks = Math.round((m.total_hours / plan.weekly_hours) * 10) / 10;
    if (Math.abs(m.estimated_weeks - expectedWeeks) > 0.05) {
      errors.push(
        `Milestone ${m.milestone_index} estimated_weeks mismatch: recorded ${m.estimated_weeks}, expected ${expectedWeeks}.`
      );
    }
  }

  sumMilestoneHours = Math.round(sumMilestoneHours * 10) / 10;
  if (Math.abs(plan.total_estimated_hours - sumMilestoneHours) > 0.05) {
    errors.push(
      `Plan total_estimated_hours mismatch: recorded ${plan.total_estimated_hours}, sum of milestones is ${sumMilestoneHours}.`
    );
  }

  return { valid: errors.length === 0, errors };
}
