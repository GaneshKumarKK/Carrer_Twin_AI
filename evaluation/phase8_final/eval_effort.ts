/**
 * Phase 8G — Module E: Learning-Effort Estimator Evaluation
 *
 * Verifies:
 * - 53/53 canonical skills mapped to positive base hours
 * - Stage factors: 1.0 (Foundation), 1.25 (Core), 1.5 (Applied)
 * - Prerequisite depth scaling: +8% per level
 * - Synergy discounts: 0% (0 related), 10% (1 related), 20% (2+ related cap)
 * - Formula adherence: Base * Stage * (1 + 0.08*Depth) * (1 - Synergy)
 * - Error handling for invalid stages, unknown skills, and cyclic graphs
 * - 10x determinism: identical results across repeated evaluations
 */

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
  SKILL_SYNERGY_MAP,
} from "../../server/effortEstimator";
import { listSkills } from "../../server/knowledge";

export interface EffortEvalResult {
  status: "PASS" | "FAIL";
  total_skills_evaluated: number;
  canonical_skills_coverage: number; // 53/53 = 1.0
  base_hours_accuracy: number;
  stage_factors_accuracy: number;
  prereq_depth_accuracy: number;
  synergy_discount_accuracy: number;
  formula_exact_match_rate: number;
  error_handling_passed: boolean;
  repeat_runs_tested: number;
  all_repeats_identical: boolean;
  sample_estimations: Array<{
    skill: string;
    stage: number;
    base: number;
    stage_factor: number;
    prereq_depth: number;
    synergy: number;
    estimated_hours: number;
  }>;
}

export function evaluateEffort(): EffortEvalResult {
  const canonicalSkills = listSkills();
  const totalSkills = canonicalSkills.length;

  let baseHoursValidCount = 0;
  let prereqDepthValidCount = 0;
  let formulaMatches = 0;

  const samples: EffortEvalResult["sample_estimations"] = [];

  for (const s of canonicalSkills) {
    const name = s.canonical_name;

    // 1. Base hours test
    const base = getBaseHours(name);
    if (base > 0 && typeof base === "number") {
      baseHoursValidCount++;
    }

    // 2. Prereq depth test
    const depth = getPrerequisiteDepth(name);
    if (depth >= 0 && typeof depth === "number") {
      prereqDepthValidCount++;
    }

    // 3. Formula test across stages 1, 2, 3
    for (const stage of [1, 2, 3]) {
      const estimate = estimateSkillEffort(name, { stage });
      const expectedStageFactor = stage === 1 ? 1.0 : stage === 2 ? 1.25 : 1.5;
      const expectedRaw = base * expectedStageFactor * (1 + 0.08 * depth) * 1.0;
      const expectedRounded = Math.round(expectedRaw * 10) / 10;

      if (
        estimate.base_hours === base &&
        estimate.stage_factor === expectedStageFactor &&
        estimate.prerequisite_depth === depth &&
        estimate.synergy_discount === 0 &&
        estimate.estimated_hours === expectedRounded
      ) {
        formulaMatches++;
      }
    }

    if (samples.length < 5) {
      const sampleEst = estimateSkillEffort(name, { stage: 2 });
      samples.push({
        skill: name,
        stage: 2,
        base: sampleEst.base_hours,
        stage_factor: sampleEst.stage_factor,
        prereq_depth: sampleEst.prerequisite_depth,
        synergy: sampleEst.synergy_discount,
        estimated_hours: sampleEst.estimated_hours,
      });
    }
  }

  // Stage factor validation
  const stage1Ok = getStageFactor(1) === 1.0;
  const stage2Ok = getStageFactor(2) === 1.25;
  const stage3Ok = getStageFactor(3) === 1.5;
  const stageFactorsOk = stage1Ok && stage2Ok && stage3Ok;

  // Synergy discount validation
  // Python has related: ["Programming fundamentals", "Data structures and algorithms"]
  const syn0 = getSynergyDiscount("Python", []);
  const syn1 = getSynergyDiscount("Python", ["Programming fundamentals"]);
  const syn2 = getSynergyDiscount("Python", ["Programming fundamentals", "Data structures and algorithms"]);
  const synCap = getSynergyDiscount("Python", [
    "Programming fundamentals",
    "Data structures and algorithms",
    "Extra Skill 1",
    "Extra Skill 2",
  ]);
  const synergyOk = syn0 === 0.0 && syn1 === 0.1 && syn2 === 0.2 && synCap === 0.2;

  // Error handling validation
  let errorHandlingOk = true;
  try {
    getStageFactor(0);
    errorHandlingOk = false;
  } catch {}
  try {
    getStageFactor(4);
    errorHandlingOk = false;
  } catch {}
  try {
    getBaseHours("TotallyFakeSkill12345");
    errorHandlingOk = false;
  } catch {}
  try {
    getPrerequisiteDepth("SkillA", { SkillA: ["SkillB"], SkillB: ["SkillA"] });
    errorHandlingOk = false;
  } catch {}

  // 10x Determinism
  let determinism10x = true;
  const baseEstimates = canonicalSkills.map(s => estimateSkillEffort(s.canonical_name, { stage: 2 }));
  for (let run = 0; run < 10; run++) {
    const repeatEstimates = canonicalSkills.map(s => estimateSkillEffort(s.canonical_name, { stage: 2 }));
    for (let i = 0; i < canonicalSkills.length; i++) {
      if (
        baseEstimates[i].estimated_hours !== repeatEstimates[i].estimated_hours ||
        baseEstimates[i].prerequisite_depth !== repeatEstimates[i].prerequisite_depth
      ) {
        determinism10x = false;
        break;
      }
    }
  }

  const formulaRate = formulaMatches / (totalSkills * 3);
  const passed =
    totalSkills === 53 &&
    baseHoursValidCount === 53 &&
    prereqDepthValidCount === 53 &&
    stageFactorsOk &&
    synergyOk &&
    formulaRate === 1.0 &&
    errorHandlingOk &&
    determinism10x;

  return {
    status: passed ? "PASS" : "FAIL",
    total_skills_evaluated: totalSkills,
    canonical_skills_coverage: totalSkills / 53,
    base_hours_accuracy: baseHoursValidCount / totalSkills,
    stage_factors_accuracy: stageFactorsOk ? 1.0 : 0.0,
    prereq_depth_accuracy: prereqDepthValidCount / totalSkills,
    synergy_discount_accuracy: synergyOk ? 1.0 : 0.0,
    formula_exact_match_rate: formulaRate,
    error_handling_passed: errorHandlingOk,
    repeat_runs_tested: 10,
    all_repeats_identical: determinism10x,
    sample_estimations: samples,
  };
}

// Direct execution
if (process.argv[1]?.includes("eval_effort")) {
  const result = evaluateEffort();
  console.log(JSON.stringify(result, null, 2));
}
