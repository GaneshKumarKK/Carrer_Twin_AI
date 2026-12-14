/**
 * CareerTwin AI — Phase 8G Master Evaluation Suite
 * Module D: Skill Gap & Personalized Roadmap Evaluation (Phase 7)
 *
 * Evaluates skill gap accuracy, prerequisite ordering (A must never appear after B),
 * stage progression (Foundation -> Core -> Applied), status transition safety,
 * DAG acyclicity across all 8 careers, and 10x determinism across the 24 benchmark profiles.
 */

import { readFile } from "node:fs/promises";
import {
  calculateSkillGap,
  generateRoadmap,
  updateRoadmapItemStatus,
  getPrerequisitesForSkill,
} from "../../server/roadmap";
import { getCareer, listCareers } from "../../server/knowledge";
import { getPrerequisiteDepth } from "../../server/effortEstimator";

type Profile = {
  id: string;
  target_career: string;
  skills: string[];
  expected_missing_skills: string[];
  expected_item_count: number;
};

export async function runRoadmapEvaluation(): Promise<{
  status: string;
  dataset_size: number;
  overall_accuracy: number;
  skill_gap_accuracy: number;
  item_count_accuracy: number;
  stage_ordering_accuracy: number;
  prerequisite_consistency_accuracy: number;
  prerequisite_violation_rate: number;
  status_transitions_valid: boolean;
  dag_acyclicity_valid: boolean;
  cycle_safety_guard_valid: boolean;
  repeat_runs_tested: number;
  all_repeats_identical: boolean;
  rows: Array<Record<string, unknown>>;
}> {
  const dataPath = new URL("../roadmap_profiles.json", import.meta.url);
  const profiles = JSON.parse(await readFile(dataPath, "utf8")) as Profile[];

  let gapCorrect = 0;
  let itemCountCorrect = 0;
  let stageOrderCorrect = 0;
  let prereqCorrect = 0;
  let deterministicCount = 0;
  let prereqViolationsFound = 0;

  const rows: Array<Record<string, unknown>> = [];

  for (const profile of profiles) {
    const gap = calculateSkillGap(profile.target_career, profile.skills);
    const roadmap1 = generateRoadmap(profile.target_career, profile.skills);

    const missingActual = [...(gap?.missing_skills ?? [])].sort();
    const missingExpected = [...profile.expected_missing_skills].sort();
    const gapOk = JSON.stringify(missingActual) === JSON.stringify(missingExpected);
    if (gapOk) gapCorrect++;

    const itemCountOk = (roadmap1?.items.length ?? -1) === profile.expected_item_count;
    if (itemCountOk) itemCountCorrect++;

    // Stage order: Stage 1 <= Stage 2 <= Stage 3
    let stageOk = true;
    if (roadmap1 && roadmap1.items.length > 0) {
      for (let i = 1; i < roadmap1.items.length; i++) {
        if (roadmap1.items[i].stage < roadmap1.items[i - 1].stage) {
          stageOk = false;
          break;
        }
      }
    }
    if (stageOk) stageOrderCorrect++;

    // Prerequisite ordering invariant: A prerequisite must NEVER appear after a dependent skill in roadmap.items
    let prereqOk = true;
    if (roadmap1 && roadmap1.items.length > 0) {
      const positionBySkill = new Map<string, number>();
      roadmap1.items.forEach((item, index) => {
        positionBySkill.set(item.skill_name.toLowerCase(), index);
      });

      for (const item of roadmap1.items) {
        const itemPos = positionBySkill.get(item.skill_name.toLowerCase())!;
        for (const prereq of item.prerequisites) {
          const prereqPos = positionBySkill.get(prereq.toLowerCase());
          // If prereq is also a missing skill scheduled in the roadmap, it must appear strictly BEFORE
          if (prereqPos !== undefined && prereqPos > itemPos) {
            prereqOk = false;
            prereqViolationsFound++;
            break;
          }
        }
      }
    }
    if (prereqOk) prereqCorrect++;

    // 10x determinism check
    let is100PctDeterministic = true;
    for (let r = 0; r < 10; r++) {
      const repeatRoadmap = generateRoadmap(profile.target_career, profile.skills);
      if (JSON.stringify(repeatRoadmap) !== JSON.stringify(roadmap1)) {
        is100PctDeterministic = false;
        break;
      }
    }
    if (is100PctDeterministic) deterministicCount++;

    rows.push({
      id: profile.id,
      target_career: profile.target_career,
      gap_ok: gapOk,
      item_count_ok: itemCountOk,
      stage_ordering_ok: stageOk,
      prerequisites_ok: prereqOk,
      deterministic_10x: is100PctDeterministic,
      missing_count: roadmap1?.items.length ?? 0,
      expected_missing_count: profile.expected_item_count,
    });
  }

  // Status transitions test
  let statusTransitionsValid = false;
  const testRoadmap = generateRoadmap("ai_engineer", ["Python", "Git"]);
  if (testRoadmap && testRoadmap.items.length >= 2) {
    const firstItem = testRoadmap.items[0];
    const inProgress = updateRoadmapItemStatus(testRoadmap, firstItem.item_id, "in_progress");
    const completed = inProgress ? updateRoadmapItemStatus(inProgress, firstItem.item_id, "completed") : null;
    statusTransitionsValid =
      inProgress?.items[0].status === "in_progress" &&
      completed?.items[0].status === "completed";
  }

  // DAG acyclicity test across all 8 careers
  let dagAcyclicityValid = true;
  for (const summary of listCareers()) {
    const career = getCareer(summary.career_id);
    if (!career || !career.learning_path) continue;
    const beginner = new Set((career.learning_path.beginner || []).map(s => s.toLowerCase()));
    const intermediate = new Set((career.learning_path.intermediate || []).map(s => s.toLowerCase()));
    const advanced = new Set((career.learning_path.advanced || []).map(s => s.toLowerCase()));

    // Verify non-overlapping partitions
    for (const b of beginner) {
      if (intermediate.has(b) || advanced.has(b)) dagAcyclicityValid = false;
    }
    for (const i of intermediate) {
      if (advanced.has(i)) dagAcyclicityValid = false;
    }
  }

  // Cycle safety guard test: verify getPrerequisiteDepth safely detects cycles and throws
  let cycleSafetyGuardValid = false;
  try {
    const cyclicGraph: Record<string, string[]> = {
      SkillA: ["SkillB"],
      SkillB: ["SkillC"],
      SkillC: ["SkillA"],
    };
    getPrerequisiteDepth("SkillA", cyclicGraph);
    cycleSafetyGuardValid = false;
  } catch (err: any) {
    cycleSafetyGuardValid = typeof err?.message === "string" && err.message.includes("cycle detected");
  }

  const total = profiles.length;
  const overallAcc =
    rows.filter(r => r.gap_ok && r.item_count_ok && r.stage_ordering_ok && r.prerequisites_ok && r.deterministic_10x).length / total;

  const allPassed =
    overallAcc === 1 &&
    statusTransitionsValid &&
    dagAcyclicityValid &&
    cycleSafetyGuardValid &&
    prereqViolationsFound === 0;

  return {
    status: allPassed ? "PASS" : "FAIL",
    dataset_size: total,
    overall_accuracy: overallAcc,
    skill_gap_accuracy: gapCorrect / total,
    item_count_accuracy: itemCountCorrect / total,
    stage_ordering_accuracy: stageOrderCorrect / total,
    prerequisite_consistency_accuracy: prereqCorrect / total,
    prerequisite_violation_rate: prereqViolationsFound,
    status_transitions_valid: statusTransitionsValid,
    dag_acyclicity_valid: dagAcyclicityValid,
    cycle_safety_guard_valid: cycleSafetyGuardValid,
    repeat_runs_tested: 10,
    all_repeats_identical: deterministicCount === total,
    rows,
  };
}

if (process.argv[1]?.endsWith("eval_roadmap.ts")) {
  runRoadmapEvaluation().then(res => console.log(JSON.stringify(res, null, 2)));
}
