import { readFileSync } from "node:fs";
import path from "node:path";
import { listSkills } from "./knowledge";
import type { RoadmapItem } from "./roadmap";
import type {
  LearningResource,
  ResourceDifficulty,
  ResourceType,
} from "../shared/types/resources";

export type RoadmapItemWithResources = RoadmapItem & {
  resources: LearningResource[];
};

export const VALID_RESOURCE_TYPES = new Set<ResourceType>([
  "documentation",
  "interactive",
  "book",
  "course",
  "project_guide",
]);

export const VALID_RESOURCE_DIFFICULTIES = new Set<ResourceDifficulty>([
  "beginner",
  "intermediate",
  "advanced",
]);

const clean = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

const resourcesPath = path.join(
  path.resolve(process.cwd(), "knowledge"),
  "resources",
  "resources.json"
);

type RawCatalog = {
  version: string;
  description: string;
  resources: LearningResource[];
};

let cachedResources: LearningResource[] | null = null;
let cachedBySkill: Map<string, LearningResource[]> | null = null;
let cachedSkillNormalizer: Map<string, string> | null = null;

function getSkillNormalizer(): Map<string, string> {
  if (cachedSkillNormalizer) return cachedSkillNormalizer;
  const normalizer = new Map<string, string>();
  for (const skill of listSkills()) {
    normalizer.set(clean(skill.canonical_name), skill.canonical_name);
    for (const alias of skill.aliases) {
      normalizer.set(clean(alias), skill.canonical_name);
    }
  }
  cachedSkillNormalizer = normalizer;
  return normalizer;
}

export function loadResourceCatalog(): LearningResource[] {
  if (cachedResources) return cachedResources;
  const raw = JSON.parse(readFileSync(resourcesPath, "utf8")) as RawCatalog;
  if (!Array.isArray(raw.resources)) {
    throw new Error("Invalid resource catalog format: 'resources' must be an array.");
  }

  const seenIds = new Set<string>();
  const bySkill = new Map<string, LearningResource[]>();
  const normalizer = getSkillNormalizer();

  for (const resource of raw.resources) {
    if (!resource.resource_id || typeof resource.resource_id !== "string") {
      throw new Error(`Invalid resource_id in catalog: ${JSON.stringify(resource)}`);
    }
    if (seenIds.has(resource.resource_id)) {
      throw new Error(`Duplicate resource ID detected: ${resource.resource_id}`);
    }
    seenIds.add(resource.resource_id);

    const canonical = normalizer.get(clean(resource.skill_name));
    if (!canonical) {
      throw new Error(
        `Resource ${resource.resource_id} references unknown or non-canonical skill: "${resource.skill_name}"`
      );
    }

    const key = clean(canonical);
    const existing = bySkill.get(key) ?? [];
    existing.push(resource);
    bySkill.set(key, existing);
  }

  cachedResources = raw.resources;
  cachedBySkill = bySkill;
  return cachedResources;
}

export function clearResourceCache(): void {
  cachedResources = null;
  cachedBySkill = null;
  cachedSkillNormalizer = null;
}

/**
 * Returns all verified learning resources for a given skill.
 * Normalizes input skill name against the canonical taxonomy.
 * Returns empty array if no resources exist or skill is unknown.
 */
export function getResourcesForSkill(skillName: string): LearningResource[] {
  if (!skillName || typeof skillName !== "string") return [];
  loadResourceCatalog();
  const normalizer = getSkillNormalizer();
  const canonical = normalizer.get(clean(skillName));
  if (!canonical || !cachedBySkill) return [];
  const list = cachedBySkill.get(clean(canonical)) ?? [];
  return list.map(item => ({ ...item }));
}

/**
 * Attaches curated learning resources to each roadmap item.
 * Preserves exact array length, item order, priorities, and prerequisite metadata.
 */
export function attachResourcesToRoadmapItems(
  items: RoadmapItem[]
): RoadmapItemWithResources[] {
  if (!Array.isArray(items)) return [];
  return items.map(item => ({
    ...item,
    resources: getResourcesForSkill(item.skill_name),
  }));
}

/**
 * Comprehensive validation engine verifying catalog invariants A-J.
 */
export function validateResourceCatalog(): {
  valid: boolean;
  errors: string[];
  stats: {
    canonicalSkillsCount: number;
    skillsCoveredCount: number;
    resourcesCount: number;
  };
} {
  const errors: string[] = [];
  const taxonomySkills = listSkills();
  const canonicalNames = new Set(taxonomySkills.map(s => s.canonical_name));
  const canonicalKeys = new Set(taxonomySkills.map(s => clean(s.canonical_name)));

  let resources: LearningResource[];
  try {
    clearResourceCache();
    resources = loadResourceCatalog();
  } catch (err) {
    return {
      valid: false,
      errors: [err instanceof Error ? err.message : String(err)],
      stats: { canonicalSkillsCount: canonicalNames.size, skillsCoveredCount: 0, resourcesCount: 0 },
    };
  }

  const seenIds = new Set<string>();
  const coveredSkillKeys = new Set<string>();

  for (const res of resources) {
    // C. Unique resource_id
    if (seenIds.has(res.resource_id)) {
      errors.push(`Duplicate resource_id: ${res.resource_id}`);
    }
    seenIds.add(res.resource_id);

    // A & H. Must reference a real canonical skill
    if (!canonicalNames.has(res.skill_name)) {
      errors.push(
        `Resource ${res.resource_id} has non-canonical skill name: "${res.skill_name}"`
      );
    }
    coveredSkillKeys.add(clean(res.skill_name));

    // D. Valid type
    if (!VALID_RESOURCE_TYPES.has(res.type)) {
      errors.push(`Resource ${res.resource_id} has invalid type: "${res.type}"`);
    }

    // E. Valid difficulty
    if (!VALID_RESOURCE_DIFFICULTIES.has(res.difficulty)) {
      errors.push(
        `Resource ${res.resource_id} has invalid difficulty: "${res.difficulty}"`
      );
    }

    // F. estimated_hours > 0
    if (typeof res.estimated_hours !== "number" || res.estimated_hours <= 0) {
      errors.push(
        `Resource ${res.resource_id} must have estimated_hours > 0, got: ${res.estimated_hours}`
      );
    }

    // G. verified is boolean
    if (typeof res.verified !== "boolean") {
      errors.push(`Resource ${res.resource_id} verified flag must be boolean`);
    }

    // Content completeness
    if (!res.title || typeof res.title !== "string" || !res.title.trim()) {
      errors.push(`Resource ${res.resource_id} must have a non-empty title`);
    }
    if (!res.provider || typeof res.provider !== "string" || !res.provider.trim()) {
      errors.push(`Resource ${res.resource_id} must have a non-empty provider`);
    }
    if (!res.summary || typeof res.summary !== "string" || !res.summary.trim()) {
      errors.push(`Resource ${res.resource_id} must have a non-empty summary`);
    }
  }

  // B. Every canonical skill must have >= 1 resource
  for (const canonical of Array.from(canonicalNames)) {
    if (!coveredSkillKeys.has(clean(canonical))) {
      errors.push(`Canonical skill has no learning resources: "${canonical}"`);
    }
  }

  // J. Resolver test: returns only resources belonging to requested skill
  for (const canonical of Array.from(canonicalNames)) {
    const resolved = getResourcesForSkill(canonical);
    if (!resolved.length) {
      errors.push(`Resolver returned 0 resources for canonical skill: "${canonical}"`);
    }
    for (const r of resolved) {
      if (clean(r.skill_name) !== clean(canonical)) {
        errors.push(
          `Resolver returned mismatched skill resource: requested "${canonical}", got "${r.skill_name}"`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    stats: {
      canonicalSkillsCount: canonicalNames.size,
      skillsCoveredCount: coveredSkillKeys.size,
      resourcesCount: resources.length,
    },
  };
}
