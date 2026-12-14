import { readFile, writeFile } from "node:fs/promises";
import { calculateSkillGap, generateRoadmap } from "../server/roadmap";

type Profile = {
  id: string;
  target_career: string;
  skills: string[];
  expected_missing_skills: string[];
  expected_item_count: number;
};

const profiles = JSON.parse(
  await readFile(new URL("../evaluation/roadmap_profiles.json", import.meta.url), "utf8")
) as Profile[];

let gapCorrect = 0;
let stageOrderingCorrect = 0;
let prerequisiteCorrect = 0;
let itemCountCorrect = 0;
let deterministicCorrect = 0;

const rows = profiles.map(profile => {
  const gap = calculateSkillGap(profile.target_career, profile.skills);
  const first = generateRoadmap(profile.target_career, profile.skills);
  const second = generateRoadmap(profile.target_career, profile.skills);

  const missingActual = [...(gap?.missing_skills ?? [])].sort();
  const missingExpected = [...profile.expected_missing_skills].sort();
  const gapOk = JSON.stringify(missingActual) === JSON.stringify(missingExpected);

  const itemCountOk = (first?.items.length ?? -1) === profile.expected_item_count;

  // Verify stage monotonicity: Stage 1 <= Stage 2 <= Stage 3
  let stageOk = true;
  if (first && first.items.length > 0) {
    for (let i = 1; i < first.items.length; i++) {
      if (first.items[i].stage < first.items[i - 1].stage) {
        stageOk = false;
        break;
      }
    }
  }

  // Verify prerequisite validity: Stage 1 items have no prerequisites
  let prereqOk = true;
  if (first && first.items.length > 0) {
    for (const item of first.items) {
      if (item.stage === 1 && item.prerequisites.length > 0) {
        prereqOk = false;
        break;
      }
    }
  }

  // Deterministic behavior
  const deterministicOk = JSON.stringify(first) === JSON.stringify(second);

  if (gapOk) gapCorrect += 1;
  if (itemCountOk) itemCountCorrect += 1;
  if (stageOk) stageOrderingCorrect += 1;
  if (prereqOk) prerequisiteCorrect += 1;
  if (deterministicOk) deterministicCorrect += 1;

  return {
    id: profile.id,
    target_career: profile.target_career,
    gap_ok: gapOk,
    item_count_ok: itemCountOk,
    stage_ordering_ok: stageOk,
    prerequisites_ok: prereqOk,
    deterministic: deterministicOk,
    missing_count: first?.items.length ?? 0,
    expected_missing_count: profile.expected_item_count,
  };
});

const total = profiles.length;
const output = {
  dataset_size: total,
  skill_gap_accuracy: gapCorrect / total,
  roadmap_item_count_accuracy: itemCountCorrect / total,
  stage_ordering_accuracy: stageOrderingCorrect / total,
  prerequisite_consistency_accuracy: prerequisiteCorrect / total,
  deterministic_behavior: deterministicCorrect / total,
  overall_accuracy:
    rows.filter(
      r => r.gap_ok && r.item_count_ok && r.stage_ordering_ok && r.prerequisites_ok && r.deterministic
    ).length / total,
  evaluated_with:
    "Existing eight CareerTwin career records, centralized taxonomy, and 3-stage prerequisite hierarchy; 100% deterministic (no LLM is used for ordering or gap calculation).",
  rows,
};

await writeFile(new URL("../evaluation/roadmap_results.json", import.meta.url), JSON.stringify(output, null, 2));
console.log(JSON.stringify(output, null, 2));
