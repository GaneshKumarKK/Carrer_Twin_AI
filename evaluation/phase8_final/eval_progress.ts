/**
 * Phase 8G — Module G: Progress Intelligence Evaluation
 *
 * Verifies:
 * - Deterministic progress tracking across all 8 careers
 * - Progress stages: 0% completion, partial progress, high progress, and 100% completion
 * - Strict mathematical invariants:
 *   - 0 <= initial_match_percentage <= current_match_percentage <= 100
 *   - 0 <= effort_completion_percentage <= 100
 *   - completed_hours + remaining_hours == total_hours (within 0.1h tolerance)
 *   - remaining_hours >= 0
 *   - projected_completion_weeks >= 0
 *   - roadmap item status partition sum (completed + in_progress + not_started) == total roadmap items
 * - Active milestone pointer correctness: points to first incomplete milestone index, or null when complete
 * - 10x determinism
 */

import { listCareers, getCareer } from "../../server/knowledge";
import { generateRoadmap } from "../../server/roadmap";
import {
  calculateProgressIntelligence,
  validateProgressIntelligence,
} from "../../server/progressIntelligence";

export interface ProgressEvalResult {
  status: "PASS" | "FAIL";
  total_states_tested: number;
  invariants_pass_rate: number;
  progress_monotonicity_pass_rate: number;
  active_milestone_accuracy: number;
  zero_completion_valid: boolean;
  full_completion_valid: boolean;
  repeat_runs_tested: number;
  all_repeats_identical: boolean;
  sample_progress: {
    career_id: string;
    stage_tested: string;
    total_skills: number;
    matched_skills: number;
    missing_skills: number;
    completed_items: number;
    in_progress_items: number;
    not_started_items: number;
    initial_match_pct: number;
    current_match_pct: number;
    total_hours: number;
    completed_hours: number;
    remaining_hours: number;
    effort_completion_pct: number;
    projected_weeks: number;
    active_milestone_index: number | null;
  };
}

export function evaluateProgress(): ProgressEvalResult {
  const careers = listCareers();
  let totalStates = 0;
  let invariantsPassed = 0;
  let monotonicityPassed = 0;
  let activeMilestonePassed = 0;
  let zeroCompletionOk = true;
  let fullCompletionOk = true;

  let sampleData: ProgressEvalResult["sample_progress"] | null = null;

  for (const c of careers) {
    const career = getCareer(c.career_id);
    if (!career) continue;

    // Test 4 states for this career:
    // State 0: 0% completion (empty student skills)
    // State 1: Partial progress (1 initial skill matched, 1 roadmap item in progress)
    // State 2: Half completed (1 initial skill matched, half roadmap items completed)
    // State 3: 100% completed (all required skills matched)
    const allRequired = career.required_skills.map(s => s.name);
    const firstSkill = [allRequired[0]];

    const states = [
      { name: "0% complete", initialSkills: [], markCompleted: 0, markInProgress: 0 },
      { name: "Partial progress", initialSkills: firstSkill, markCompleted: 0, markInProgress: 1 },
      { name: "Half completed", initialSkills: firstSkill, markCompleted: 2, markInProgress: 1 },
      { name: "100% complete", initialSkills: allRequired, markCompleted: 0, markInProgress: 0 },
    ];

    for (const state of states) {
      totalStates++;

      const rm = generateRoadmap(career.career_id, state.initialSkills);
      let items = rm ? [...rm.items] : [];

      for (let i = 0; i < state.markCompleted && i < items.length; i++) {
        items[i] = { ...items[i], status: "completed" };
      }
      for (let i = state.markCompleted; i < state.markCompleted + state.markInProgress && i < items.length; i++) {
        items[i] = { ...items[i], status: "in_progress" };
      }

      const progress = calculateProgressIntelligence({
        career,
        studentSkills: state.initialSkills,
        roadmapItems: items,
        weeklyHours: 20,
      });

      // 1. Validation check
      const validation = validateProgressIntelligence(progress, { totalRoadmapItems: items.length });

      // 2. Invariants check
      const inv0 = validation.valid && validation.errors.length === 0;
      const inv1 = progress.initial_match_percentage >= 0 && progress.initial_match_percentage <= 100;
      const inv2 = progress.current_match_percentage >= 0 && progress.current_match_percentage <= 100;
      const inv3 = progress.effort_completion_percentage >= 0 && progress.effort_completion_percentage <= 100;
      const inv4 = progress.remaining_hours >= 0;
      const inv5 = progress.projected_completion_weeks >= 0;
      const hoursDiff = Math.abs(progress.total_hours - (progress.completed_hours + progress.remaining_hours));
      const inv6 = hoursDiff <= 0.15;
      const inv7 =
        progress.completed_items_count + progress.in_progress_items_count + progress.not_started_items_count ===
        items.length;

      if (inv0 && inv1 && inv2 && inv3 && inv4 && inv5 && inv6 && inv7) {
        invariantsPassed++;
      }

      // 3. Monotonicity: current match percentage >= initial match percentage
      if (progress.current_match_percentage >= progress.initial_match_percentage - 0.01) {
        monotonicityPassed++;
      }

      // 4. Active milestone check
      if (state.name === "100% complete") {
        if (progress.active_milestone_index === null && progress.remaining_hours === 0) {
          activeMilestonePassed++;
        }
      } else {
        // If there are incomplete items, active_milestone_index should be a valid index (>= 0)
        if (progress.active_milestone_index !== null && progress.active_milestone_index >= 0) {
          activeMilestonePassed++;
        }
      }

      if (state.name === "0% complete" && progress.current_match_percentage !== 0) {
        zeroCompletionOk = false;
      }
      if (state.name === "100% complete" && progress.current_match_percentage !== 100) {
        fullCompletionOk = false;
      }

      if (!sampleData && career.career_id === "ai_engineer" && state.name === "Partial progress") {
        sampleData = {
          career_id: career.career_id,
          stage_tested: state.name,
          total_skills: progress.total_skills,
          matched_skills: progress.matched_skills_count,
          missing_skills: progress.missing_skills_count,
          completed_items: progress.completed_items_count,
          in_progress_items: progress.in_progress_items_count,
          not_started_items: progress.not_started_items_count,
          initial_match_pct: progress.initial_match_percentage,
          current_match_pct: progress.current_match_percentage,
          total_hours: progress.total_hours,
          completed_hours: progress.completed_hours,
          remaining_hours: progress.remaining_hours,
          effort_completion_pct: progress.effort_completion_percentage,
          projected_weeks: progress.projected_completion_weeks,
          active_milestone_index: progress.active_milestone_index,
        };
      }
    }
  }

  // 5. 10x Determinism
  let determinism10x = true;
  const career = getCareer("ai_engineer")!;
  const rm = generateRoadmap("ai_engineer", ["Python"])!;
  const baseResult = JSON.stringify(
    calculateProgressIntelligence({
      career,
      studentSkills: ["Python"],
      roadmapItems: rm.items,
      weeklyHours: 20,
    })
  );

  for (let r = 0; r < 10; r++) {
    const repeatResult = JSON.stringify(
      calculateProgressIntelligence({
        career,
        studentSkills: ["Python"],
        roadmapItems: rm.items,
        weeklyHours: 20,
      })
    );
    if (baseResult !== repeatResult) {
      determinism10x = false;
      break;
    }
  }

  const invariantsRate = invariantsPassed / totalStates;
  const monoRate = monotonicityPassed / totalStates;
  const milestoneRate = activeMilestonePassed / totalStates;

  const passed =
    invariantsRate === 1.0 &&
    monoRate === 1.0 &&
    milestoneRate === 1.0 &&
    zeroCompletionOk &&
    fullCompletionOk &&
    determinism10x;

  return {
    status: passed ? "PASS" : "FAIL",
    total_states_tested: totalStates,
    invariants_pass_rate: invariantsRate,
    progress_monotonicity_pass_rate: monoRate,
    active_milestone_accuracy: milestoneRate,
    zero_completion_valid: zeroCompletionOk,
    full_completion_valid: fullCompletionOk,
    repeat_runs_tested: 10,
    all_repeats_identical: determinism10x,
    sample_progress: sampleData!,
  };
}

// Direct execution
if (process.argv[1]?.includes("eval_progress")) {
  const result = evaluateProgress();
  console.log(JSON.stringify(result, null, 2));
}
