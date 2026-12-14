/**
 * Phase 8G — Module H: Curated Learning Resource Catalog & Resolver Evaluation
 *
 * Verifies:
 * - 53/53 canonical skills mapped to verified learning resources
 * - Zero fabricated or hallucinated resources
 * - Resource schema integrity: unique IDs, positive hours, valid types, valid difficulties
 * - Syntactic URL validity (http/https protocols)
 * - Safe handling of non-canonical skill queries (empty array, zero hallucination)
 * - Deterministic roadmap attachment: attachResourcesToRoadmapItems preserves roadmap ordering
 * - 10x determinism: bit-identical lookups across repeated executions
 */

import { listSkills } from "../../server/knowledge";
import { generateRoadmap } from "../../server/roadmap";
import {
  loadResourceCatalog,
  validateResourceCatalog,
  getResourcesForSkill,
  attachResourcesToRoadmapItems,
  clearResourceCache,
  type LearningResource,
} from "../../server/learningResources";

export interface ResourcesEvalResult {
  status: "PASS" | "FAIL";
  total_catalog_entries: number;
  canonical_skills_total: number;
  canonical_skills_covered: number;
  coverage_rate: number;
  duplicate_ids_count: number;
  positive_hours_rate: number;
  valid_difficulty_rate: number;
  valid_type_rate: number;
  valid_url_syntax_rate: number;
  unverified_count: number;
  non_canonical_hallucination_rate: number; // Must be 0.0
  roadmap_attachment_pass_rate: number;
  repeat_runs_tested: number;
  all_repeats_identical: boolean;
  sample_resources: Array<{
    skill_name: string;
    resource_id: string;
    title: string;
    type: string;
    difficulty: string;
    hours: number;
    url: string;
  }>;
}

export function evaluateResources(): ResourcesEvalResult {
  clearResourceCache();
  const catalog = loadResourceCatalog();
  const validation = validateResourceCatalog();
  const canonicalSkills = listSkills();

  // 1. Coverage
  const coveredSkills = new Set(catalog.map(r => r.skill_name));
  let coveredCount = 0;
  for (const s of canonicalSkills) {
    if (coveredSkills.has(s.canonical_name)) {
      coveredCount++;
    }
  }

  // 2. ID uniqueness
  const ids = catalog.map(r => r.resource_id);
  const uniqueIds = new Set(ids);
  const dupesCount = ids.length - uniqueIds.size;

  // 3. Schema & attribute validation
  let positiveHoursCount = 0;
  let validDifficultyCount = 0;
  let validTypeCount = 0;
  let validUrlCount = 0;
  let unverifiedCount = 0;

  const validDifficulties = new Set(["beginner", "intermediate", "advanced"]);
  const validTypes = new Set(["documentation", "course", "tutorial", "book", "interactive"]);

  for (const r of catalog) {
    if (r.estimated_hours > 0 && typeof r.estimated_hours === "number") positiveHoursCount++;
    if (validDifficulties.has(r.difficulty)) validDifficultyCount++;
    if (validTypes.has(r.type)) validTypeCount++;
    if (r.url && (r.url.startsWith("https://") || r.url.startsWith("http://"))) validUrlCount++;
    if (!r.verified) unverifiedCount++;
  }

  // 4. Non-canonical hallucination test
  const nonCanonicalQueries = [
    "Quantum Blockchain AI",
    "FakeSkill999",
    "Time Travel Engineering",
    "Uninvented Language XYZ",
  ];
  let hallucinatedCount = 0;
  for (const fake of nonCanonicalQueries) {
    const res = getResourcesForSkill(fake);
    if (res.length > 0) {
      hallucinatedCount++;
    }
  }

  // 5. Roadmap attachment test
  const testRoadmap = generateRoadmap("ai_engineer", ["Python", "Git"]);
  let attachmentOk = false;
  if (testRoadmap && testRoadmap.items.length > 0) {
    const enriched = attachResourcesToRoadmapItems(testRoadmap.items);
    const orderPreserved = enriched.every((item, i) => item.skill_name === testRoadmap.items[i].skill_name);
    const resourcesAttached = enriched.every(item => Array.isArray(item.resources) && item.resources.length > 0);
    attachmentOk = orderPreserved && resourcesAttached && enriched.length === testRoadmap.items.length;
  }

  // 6. 10x Determinism test
  let determinism10x = true;
  const baseLookups = canonicalSkills.map(s => getResourcesForSkill(s.canonical_name));
  for (let run = 0; run < 10; run++) {
    const repeatLookups = canonicalSkills.map(s => getResourcesForSkill(s.canonical_name));
    for (let i = 0; i < canonicalSkills.length; i++) {
      if (JSON.stringify(baseLookups[i]) !== JSON.stringify(repeatLookups[i])) {
        determinism10x = false;
        break;
      }
    }
  }

  const samples = catalog.slice(0, 5).map(r => ({
    skill_name: r.skill_name,
    resource_id: r.resource_id,
    title: r.title,
    type: r.type,
    difficulty: r.difficulty,
    hours: r.estimated_hours,
    url: r.url,
  }));

  const total = catalog.length;
  const coverageRate = coveredCount / canonicalSkills.length;
  const positiveHoursRate = positiveHoursCount / total;
  const validDiffRate = validDifficultyCount / total;
  const validTypeRate = validTypeCount / total;
  const validUrlRate = validUrlCount / total;

  const passed =
    validation.valid &&
    coverageRate === 1.0 &&
    dupesCount === 0 &&
    positiveHoursRate === 1.0 &&
    validDiffRate === 1.0 &&
    validTypeRate === 1.0 &&
    validUrlRate === 1.0 &&
    unverifiedCount === 0 &&
    hallucinatedCount === 0 &&
    attachmentOk &&
    determinism10x;

  return {
    status: passed ? "PASS" : "FAIL",
    total_catalog_entries: total,
    canonical_skills_total: canonicalSkills.length,
    canonical_skills_covered: coveredCount,
    coverage_rate: coverageRate,
    duplicate_ids_count: dupesCount,
    positive_hours_rate: positiveHoursRate,
    valid_difficulty_rate: validDiffRate,
    valid_type_rate: validTypeRate,
    valid_url_syntax_rate: validUrlRate,
    unverified_count: unverifiedCount,
    non_canonical_hallucination_rate: hallucinatedCount / nonCanonicalQueries.length,
    roadmap_attachment_pass_rate: attachmentOk ? 1.0 : 0.0,
    repeat_runs_tested: 10,
    all_repeats_identical: determinism10x,
    sample_resources: samples,
  };
}

// Direct execution
if (process.argv[1]?.includes("eval_resources")) {
  const result = evaluateResources();
  console.log(JSON.stringify(result, null, 2));
}
