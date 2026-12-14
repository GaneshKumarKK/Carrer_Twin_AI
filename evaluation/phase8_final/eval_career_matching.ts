/**
 * CareerTwin AI — Phase 8G Master Evaluation Suite
 * Module C: Deterministic Career Matching Evaluation (Phase 6)
 *
 * Evaluates skill normalization, matched skill precision, missing skill correctness,
 * deterministic scoring across the 20 benchmark profiles, and 10x repeated execution determinism.
 */

import { readFile } from "node:fs/promises";
import { getCareerMatch, normalizeStudentSkills } from "../../server/careerMatching";

type MatchProfile = {
  id: string;
  skills: string[];
  target_career: string;
  expected_score: number;
  expected_matched_skills: string[];
  expected_missing_skills: string[];
  expected_normalized_skills: string[];
};

export async function runCareerMatchingEvaluation(): Promise<{
  status: string;
  dataset_size: number;
  accuracy: number;
  normalization_accuracy: number;
  matched_skills_precision: number;
  missing_skills_correctness: number;
  deterministic_consistency: number;
  repeat_runs_tested: number;
  all_repeats_identical: boolean;
  rows: Array<Record<string, unknown>>;
}> {
  const dataPath = new URL("../career_matching_profiles.json", import.meta.url);
  const profiles = JSON.parse(await readFile(dataPath, "utf8")) as MatchProfile[];

  let scoreOkCount = 0;
  let normOkCount = 0;
  let matchedOkCount = 0;
  let missingOkCount = 0;
  let deterministicCount = 0;
  const rows: Array<Record<string, unknown>> = [];

  for (const p of profiles) {
    const result1 = getCareerMatch(p.target_career, p.skills);
    if (!result1) throw new Error(`Could not compute career match for ${p.target_career}`);

    const normalized = normalizeStudentSkills(p.skills);

    // Normalization check
    const normOk =
      JSON.stringify([...new Set(normalized)].sort()) ===
      JSON.stringify([...new Set(p.expected_normalized_skills)].sort());
    if (normOk) normOkCount++;

    // Score calculation check
    const scoreOk = result1.match_percentage === p.expected_score;
    if (scoreOk) scoreOkCount++;

    // Matched skills check
    const matchedOk = JSON.stringify(result1.matched_skills) === JSON.stringify(p.expected_matched_skills);
    if (matchedOk) matchedOkCount++;

    // Missing skills check
    const missingOk = JSON.stringify(result1.missing_skills) === JSON.stringify(p.expected_missing_skills);
    if (missingOk) missingOkCount++;

    // Repeatability test: 10 repeated evaluations of this profile
    let is100PctDeterministic = true;
    for (let r = 0; r < 10; r++) {
      const repeatResult = getCareerMatch(p.target_career, p.skills);
      if (JSON.stringify(repeatResult) !== JSON.stringify(result1)) {
        is100PctDeterministic = false;
        break;
      }
    }
    if (is100PctDeterministic) deterministicCount++;

    rows.push({
      id: p.id,
      target_career: p.target_career,
      actual_score: result1.match_percentage,
      expected_score: p.expected_score,
      score_ok: scoreOk,
      normalization_ok: normOk,
      matched_ok: matchedOk,
      missing_ok: missingOk,
      deterministic_10x: is100PctDeterministic,
    });
  }

  const allPassed =
    scoreOkCount === profiles.length &&
    normOkCount === profiles.length &&
    matchedOkCount === profiles.length &&
    missingOkCount === profiles.length &&
    deterministicCount === profiles.length;

  return {
    status: allPassed ? "PASS" : "FAIL",
    dataset_size: profiles.length,
    accuracy: scoreOkCount / profiles.length,
    normalization_accuracy: normOkCount / profiles.length,
    matched_skills_precision: matchedOkCount / profiles.length,
    missing_skills_correctness: missingOkCount / profiles.length,
    deterministic_consistency: deterministicCount / profiles.length,
    repeat_runs_tested: 10,
    all_repeats_identical: deterministicCount === profiles.length,
    rows,
  };
}

if (process.argv[1]?.endsWith("eval_career_matching.ts")) {
  runCareerMatchingEvaluation().then(res => console.log(JSON.stringify(res, null, 2)));
}
