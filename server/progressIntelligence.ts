import { getCareer, type CareerKnowledge } from "./knowledge";
import type { RoadmapItem } from "./roadmap";
import type { StudentSkillInput } from "./careerMatching";
import type { SkillEffortEstimate } from "../shared/types/effort";
import type { StudyPlan } from "../shared/types/studyPlan";
import type { RoadmapProgressIntelligence } from "../shared/types/progress";
import { estimateRoadmapEffort, resolveCanonicalSkill } from "./effortEstimator";
import { generateStudyPlan, validateWeeklyHours } from "./studyPlanner";

export type { RoadmapProgressIntelligence };

export interface CalculateProgressInput {
  career: CareerKnowledge | string;
  studentSkills?: (StudentSkillInput | string)[];
  roadmapItems?: RoadmapItem[];
  effortEstimates?: SkillEffortEstimate[];
  studyPlan?: StudyPlan;
  weeklyHours?: number;
}

export interface ProgressValidationResult {
  valid: boolean;
  errors: string[];
}

const clean = (val: string) => val.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Pure deterministic progress intelligence engine.
 * Computes career skill gap, roadmap item completion, effort completion,
 * projected weeks, and active milestone without LLMs or probabilistic inference.
 */
export function calculateProgressIntelligence(
  input: CalculateProgressInput
): RoadmapProgressIntelligence {
  // 1. Resolve career
  const career =
    typeof input.career === "string" ? getCareer(input.career) : input.career;
  if (!career) {
    throw new Error(`Career not found: "${input.career}".`);
  }
  const careerId = career.career_id;

  // 2. Resolve weekly hours
  const weeklyHours = input.weeklyHours ?? input.studyPlan?.weekly_hours ?? 20;
  validateWeeklyHours(weeklyHours);

  // 3. Normalize career required skills
  const requiredSkills = career.required_skills || [];
  const totalSkills = requiredSkills.length;
  const requiredSkillsClean = new Set(requiredSkills.map(s => clean(s.name)));

  // 4. Partition student skills into initial (resume/student) and learning-acquired
  const initialCanonicalSkills = new Set<string>();
  const learningCanonicalSkills = new Set<string>();

  for (const s of input.studentSkills || []) {
    let rawName = "";
    let source: "resume" | "student" | "learning" = "student";

    if (typeof s === "string") {
      rawName = s;
      source = "student";
    } else if (s && typeof s === "object") {
      rawName = s.skillName ?? s.name ?? (s as Record<string, any>).skill_name ?? "";
      source = s.source ?? "student";
    }

    if (rawName) {
      const canonical = resolveCanonicalSkill(rawName) ?? rawName.trim();
      const cleanKey = clean(canonical);
      if (source === "learning") {
        learningCanonicalSkills.add(cleanKey);
      } else {
        initialCanonicalSkills.add(cleanKey);
      }
    }
  }

  // Also include skills from completed roadmap items into learningCanonicalSkills
  const roadmapItems = input.roadmapItems || [];
  for (const item of roadmapItems) {
    if (item.status === "completed") {
      const canonical = resolveCanonicalSkill(item.skill_name) ?? item.skill_name.trim();
      learningCanonicalSkills.add(clean(canonical));
    }
  }

  // 5. Match counts against career required skills
  let matchedSkillsCount = 0;
  let currentMatchedSkillsCount = 0;

  for (const req of requiredSkills) {
    const reqClean = clean(req.name);
    const inInitial = initialCanonicalSkills.has(reqClean);
    const inLearning = learningCanonicalSkills.has(reqClean);

    if (inInitial) {
      matchedSkillsCount++;
    }
    if (inInitial || inLearning) {
      currentMatchedSkillsCount++;
    }
  }

  const missingSkillsCount = totalSkills - matchedSkillsCount;

  // 6. Match percentages
  const initialMatchPercentage =
    totalSkills === 0
      ? 0
      : Math.min(100, Math.round((matchedSkillsCount / totalSkills) * 1000) / 10);

  const currentMatchPercentage =
    totalSkills === 0
      ? 0
      : Math.min(100, Math.round((currentMatchedSkillsCount / totalSkills) * 1000) / 10);

  // 7. Roadmap item status counts
  let completedItemsCount = 0;
  let inProgressItemsCount = 0;
  let notStartedItemsCount = 0;

  for (const item of roadmapItems) {
    if (item.status === "completed") {
      completedItemsCount++;
    } else if (item.status === "in_progress") {
      inProgressItemsCount++;
    } else {
      notStartedItemsCount++;
    }
  }

  // 8. Effort calculations using Phase 8B estimates
  let effortEstimates = input.effortEstimates;
  if (!effortEstimates && roadmapItems.length > 0) {
    effortEstimates = estimateRoadmapEffort(roadmapItems, input.studentSkills);
  }

  const effortBySkill = new Map<string, number>();
  for (const est of effortEstimates || []) {
    effortBySkill.set(clean(est.skill_name), est.estimated_hours);
  }

  let totalHours = 0;
  let completedHours = 0;

  for (const item of roadmapItems) {
    const hours = effortBySkill.get(clean(item.skill_name)) ?? 30.0;
    totalHours += hours;
    if (item.status === "completed") {
      completedHours += hours;
    }
  }

  totalHours = Math.round(totalHours * 10) / 10;
  completedHours = Math.round(completedHours * 10) / 10;
  const remainingHours = Math.max(0, Math.round((totalHours - completedHours) * 10) / 10);

  // 9. Completion percentages
  const effortCompletionPercentage =
    totalHours === 0
      ? 0
      : Math.min(100, Math.max(0, Math.round((completedHours / totalHours) * 1000) / 10));

  const skillCompletionPercentage =
    roadmapItems.length === 0
      ? 0
      : Math.min(100, Math.max(0, Math.round((completedItemsCount / roadmapItems.length) * 1000) / 10));

  // 10. Projected completion weeks
  const projectedCompletionWeeks =
    remainingHours <= 0 ? 0 : Math.ceil(remainingHours / weeklyHours);

  // 11. Active milestone index
  let activeMilestoneIndex: number | null = null;

  let studyPlan = input.studyPlan;
  if (!studyPlan && roadmapItems.length > 0) {
    studyPlan = generateStudyPlan(
      careerId,
      roadmapItems,
      effortEstimates,
      weeklyHours
    );
  }

  if (studyPlan && studyPlan.milestones.length > 0) {
    const completedSkillSet = new Set(
      roadmapItems.filter(i => i.status === "completed").map(i => clean(i.skill_name))
    );

    // A milestone is completed if its status is 'completed' OR all its skills are completed
    const firstIncomplete = studyPlan.milestones.find(m => {
      if (m.status === "completed") return false;
      const allSkillsDone = m.skill_names.length > 0 && m.skill_names.every(s => completedSkillSet.has(clean(s)));
      return !allSkillsDone;
    });

    activeMilestoneIndex = firstIncomplete ? firstIncomplete.milestone_index : null;
  }

  return {
    career_id: careerId,
    total_skills: totalSkills,
    matched_skills_count: matchedSkillsCount,
    missing_skills_count: missingSkillsCount,
    completed_items_count: completedItemsCount,
    in_progress_items_count: inProgressItemsCount,
    not_started_items_count: notStartedItemsCount,
    effort_completion_percentage: effortCompletionPercentage,
    skill_completion_percentage: skillCompletionPercentage,
    initial_match_percentage: initialMatchPercentage,
    current_match_percentage: currentMatchPercentage,
    total_hours: totalHours,
    completed_hours: completedHours,
    remaining_hours: remainingHours,
    weekly_hours: weeklyHours,
    projected_completion_weeks: projectedCompletionWeeks,
    active_milestone_index: activeMilestoneIndex,
  };
}

/**
 * Validates consistency invariants of a RoadmapProgressIntelligence object.
 */
export function validateProgressIntelligence(
  progress: RoadmapProgressIntelligence,
  context?: { totalRoadmapItems?: number; studyPlan?: StudyPlan }
): ProgressValidationResult {
  const errors: string[] = [];

  // Invariant 1-3: Non-negative counts
  if (progress.total_skills < 0) errors.push(`total_skills must be >= 0, got ${progress.total_skills}.`);
  if (progress.matched_skills_count < 0) errors.push(`matched_skills_count must be >= 0, got ${progress.matched_skills_count}.`);
  if (progress.missing_skills_count < 0) errors.push(`missing_skills_count must be >= 0, got ${progress.missing_skills_count}.`);

  // Invariant 4: matched + missing = total
  if (progress.matched_skills_count + progress.missing_skills_count !== progress.total_skills) {
    errors.push(
      `matched (${progress.matched_skills_count}) + missing (${progress.missing_skills_count}) !== total (${progress.total_skills}).`
    );
  }

  // Invariant 5: Status sum matches total roadmap items
  const statusSum =
    progress.completed_items_count +
    progress.in_progress_items_count +
    progress.not_started_items_count;
  if (context?.totalRoadmapItems !== undefined && statusSum !== context.totalRoadmapItems) {
    errors.push(
      `Roadmap item status sum (${statusSum}) !== expected total items (${context.totalRoadmapItems}).`
    );
  }

  // Invariant 6-7: Hours consistency
  if (progress.completed_hours > progress.total_hours + 0.05) {
    errors.push(
      `completed_hours (${progress.completed_hours}) cannot exceed total_hours (${progress.total_hours}).`
    );
  }
  const expectedRemaining = Math.max(0, Math.round((progress.total_hours - progress.completed_hours) * 10) / 10);
  if (Math.abs(progress.remaining_hours - expectedRemaining) > 0.1) {
    errors.push(
      `remaining_hours (${progress.remaining_hours}) !== total - completed (${expectedRemaining}).`
    );
  }

  // Invariant 8: Percentages in [0, 100]
  const pctFields: [string, number][] = [
    ["effort_completion_percentage", progress.effort_completion_percentage],
    ["skill_completion_percentage", progress.skill_completion_percentage],
    ["initial_match_percentage", progress.initial_match_percentage],
    ["current_match_percentage", progress.current_match_percentage],
  ];
  for (const [name, val] of pctFields) {
    if (val < 0 || val > 100) {
      errors.push(`${name} must be between 0 and 100, got ${val}.`);
    }
  }

  // Invariant 9: Projected weeks non-negative
  if (progress.projected_completion_weeks < 0) {
    errors.push(`projected_completion_weeks must be >= 0, got ${progress.projected_completion_weeks}.`);
  }

  // Invariant 10: Current match cannot be less than initial match
  if (progress.current_match_percentage < progress.initial_match_percentage - 0.05) {
    errors.push(
      `current_match_percentage (${progress.current_match_percentage}) cannot be less than initial_match_percentage (${progress.initial_match_percentage}).`
    );
  }

  // Invariant 11: Active milestone validity
  if (context?.studyPlan) {
    const milestones = context.studyPlan.milestones;
    const allCompleted = milestones.every(m => m.status === "completed");
    if (allCompleted && progress.active_milestone_index !== null) {
      errors.push(`All milestones are completed, but active_milestone_index is ${progress.active_milestone_index}. Expected null.`);
    }
    if (progress.active_milestone_index !== null) {
      const exists = milestones.some(m => m.milestone_index === progress.active_milestone_index);
      if (!exists) {
        errors.push(`active_milestone_index (${progress.active_milestone_index}) does not exist in study plan milestones.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
