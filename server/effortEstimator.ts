import { listSkills, getCareer } from "./knowledge";
import type { RoadmapItem } from "./roadmap";
import type { StudentSkillInput } from "./careerMatching";
import type { SkillEffortEstimate } from "../shared/types/effort";

export type { SkillEffortEstimate };

export interface EstimateSkillEffortOptions {
  stage?: number;
  careerId?: string;
  studentSkills?: (StudentSkillInput | string)[];
  customGraph?: Record<string, string[]>;
}

// 7 Base-Hour Categories & Base Hours
export const CATEGORY_BASE_HOURS: Record<string, number> = {
  "Programming": 40,
  "AI/ML": 45,
  "Generative AI": 35,
  "Data Engineering / Databases": 30,
  "DevOps / Cloud": 30,
  "Security / Testing": 25,
  "Tools / Foundational": 15,
};

// All 53 Canonical Skills mapped to their Base-Hour Category
export const SKILL_CATEGORY_MAP: Record<string, string> = {
  // Programming (40 hrs) - 13 skills
  "Python": "Programming",
  "JavaScript": "Programming",
  "TypeScript": "Programming",
  "Java": "Programming",
  "C++": "Programming",
  "Go": "Programming",
  "Programming fundamentals": "Programming",
  "Data structures and algorithms": "Programming",
  "React": "Programming",
  "FastAPI": "Programming",
  "Django": "Programming",
  "Spring Boot": "Programming",
  "APIs": "Programming",

  // AI/ML (45 hrs) - 8 skills
  "Machine Learning": "AI/ML",
  "Supervised Learning": "AI/ML",
  "Model Evaluation": "AI/ML",
  "Feature Engineering": "AI/ML",
  "scikit-learn": "AI/ML",
  "Deep Learning": "AI/ML",
  "PyTorch": "AI/ML",
  "TensorFlow": "AI/ML",

  // Generative AI (35 hrs) - 5 skills
  "Transformers": "Generative AI",
  "Large Language Models": "Generative AI",
  "Embeddings": "Generative AI",
  "Retrieval-Augmented Generation": "Generative AI",
  "LLM Evaluation": "Generative AI",

  // Data Engineering / Databases (30 hrs) - 11 skills
  "SQL": "Data Engineering / Databases",
  "PostgreSQL": "Data Engineering / Databases",
  "MySQL": "Data Engineering / Databases",
  "MongoDB": "Data Engineering / Databases",
  "Redis": "Data Engineering / Databases",
  "Data Warehousing": "Data Engineering / Databases",
  "ETL": "Data Engineering / Databases",
  "Pandas": "Data Engineering / Databases",
  "NumPy": "Data Engineering / Databases",
  "Data Visualization": "Data Engineering / Databases",
  "Experimentation": "Data Engineering / Databases",

  // DevOps / Cloud (30 hrs) - 8 skills
  "Docker": "DevOps / Cloud",
  "Kubernetes": "DevOps / Cloud",
  "CI/CD": "DevOps / Cloud",
  "Terraform": "DevOps / Cloud",
  "Cloud platforms": "DevOps / Cloud",
  "AWS": "DevOps / Cloud",
  "Microsoft Azure": "DevOps / Cloud",
  "Google Cloud": "DevOps / Cloud",

  // Security / Testing (25 hrs) - 4 skills
  "Network Security": "Security / Testing",
  "Identity and Access Management": "Security / Testing",
  "Threat Modeling": "Security / Testing",
  "Testing": "Security / Testing",

  // Tools / Foundational (15 hrs) - 4 skills
  "Git": "Tools / Foundational",
  "Linux": "Tools / Foundational",
  "Statistics": "Tools / Foundational",
  "Problem Solving": "Tools / Foundational",
};

// Canonical direct prerequisite graph for all 53 skills
export const CANONICAL_PREREQUISITES: Record<string, string[]> = {
  // Tools / Foundational & zero-prereq roots
  "Programming fundamentals": [],
  "Problem Solving": [],
  "Git": [],
  "Linux": [],
  "Statistics": [],
  "SQL": [],
  "Cloud platforms": [],
  "Network Security": [],
  "MongoDB": [],
  "Redis": [],

  // Programming languages & fundamental applications
  "Python": [],
  "JavaScript": [],
  "Java": [],
  "C++": [],
  "Go": [],
  "Data structures and algorithms": ["Programming fundamentals"],
  "Testing": ["Programming fundamentals"],

  // APIs & Frameworks
  "APIs": ["Python"],
  "FastAPI": ["APIs", "Python"],
  "Django": ["APIs", "Python"],
  "TypeScript": ["JavaScript"],
  "React": ["JavaScript"],
  "Spring Boot": ["Java", "APIs"],

  // Databases & Data Engineering
  "PostgreSQL": ["SQL"],
  "MySQL": ["SQL"],
  "Data Warehousing": ["SQL"],
  "ETL": ["SQL", "Python"],
  "Pandas": ["Python"],
  "NumPy": ["Python"],
  "Data Visualization": ["Pandas"],
  "Experimentation": ["Statistics"],

  // AI / ML
  "Machine Learning": ["Python", "Statistics"],
  "Supervised Learning": ["Machine Learning"],
  "Model Evaluation": ["Machine Learning"],
  "Feature Engineering": ["Machine Learning", "Pandas"],
  "scikit-learn": ["Machine Learning", "Python"],
  "Deep Learning": ["Machine Learning"],
  "PyTorch": ["Deep Learning", "Python"],
  "TensorFlow": ["Deep Learning", "Python"],

  // Generative AI
  "Embeddings": ["APIs"],
  "Retrieval-Augmented Generation": ["Embeddings"],
  "Transformers": ["Deep Learning"],
  "Large Language Models": ["Transformers"],
  "LLM Evaluation": ["Large Language Models", "Model Evaluation"],

  // DevOps & Cloud
  "Docker": ["Linux"],
  "Kubernetes": ["Docker"],
  "CI/CD": ["Git", "Docker"],
  "Terraform": ["Cloud platforms"],
  "AWS": ["Cloud platforms"],
  "Microsoft Azure": ["Cloud platforms"],
  "Google Cloud": ["Cloud platforms"],

  // Security
  "Identity and Access Management": ["Network Security"],
  "Threat Modeling": ["Network Security"],
};

// Skill synergy clusters: defines related skills that unlock synergy discounts
export const SKILL_SYNERGY_MAP: Record<string, string[]> = {
  // Programming languages
  "Python": ["Programming fundamentals", "Data structures and algorithms"],
  "JavaScript": ["Programming fundamentals", "TypeScript"],
  "TypeScript": ["JavaScript", "Programming fundamentals"],
  "Java": ["Programming fundamentals", "C++"],
  "C++": ["Programming fundamentals", "Java"],
  "Go": ["Programming fundamentals", "C++", "Java"],
  "Programming fundamentals": ["Python", "JavaScript", "Java", "C++"],
  "Data structures and algorithms": ["Programming fundamentals", "Python", "C++", "Java"],

  // Python Frameworks & Libraries
  "FastAPI": ["Python", "APIs", "Django"],
  "Django": ["Python", "APIs", "FastAPI"],
  "Pandas": ["Python", "NumPy", "SQL"],
  "NumPy": ["Python", "Pandas", "Statistics"],
  "APIs": ["Python", "FastAPI", "Django", "JavaScript"],
  "React": ["JavaScript", "TypeScript"],
  "Spring Boot": ["Java", "APIs"],
  "Testing": ["Python", "JavaScript", "Java"],

  // AI / ML
  "Machine Learning": ["Python", "Statistics", "scikit-learn"],
  "Supervised Learning": ["Machine Learning", "scikit-learn"],
  "Model Evaluation": ["Machine Learning", "Supervised Learning", "Statistics"],
  "Feature Engineering": ["Machine Learning", "Pandas", "Statistics"],
  "scikit-learn": ["Machine Learning", "Python", "Supervised Learning"],
  "Deep Learning": ["Machine Learning", "PyTorch", "TensorFlow"],
  "PyTorch": ["Deep Learning", "Python", "TensorFlow"],
  "TensorFlow": ["Deep Learning", "Python", "PyTorch"],

  // Generative AI
  "Embeddings": ["Machine Learning", "Python", "APIs", "Deep Learning"],
  "Transformers": ["Deep Learning", "PyTorch", "Machine Learning"],
  "Large Language Models": ["Transformers", "Deep Learning", "Machine Learning"],
  "Retrieval-Augmented Generation": ["Embeddings", "APIs", "Large Language Models", "Python"],
  "LLM Evaluation": ["Large Language Models", "Model Evaluation"],

  // Databases & Data Engineering
  "PostgreSQL": ["SQL", "MySQL"],
  "MySQL": ["SQL", "PostgreSQL"],
  "SQL": ["PostgreSQL", "MySQL", "Data Warehousing"],
  "MongoDB": ["PostgreSQL", "MySQL", "Redis"],
  "Redis": ["PostgreSQL", "MySQL", "MongoDB"],
  "Data Warehousing": ["SQL", "ETL", "PostgreSQL"],
  "ETL": ["SQL", "Python", "Data Warehousing", "Pandas"],
  "Data Visualization": ["Pandas", "Python", "Statistics"],
  "Experimentation": ["Statistics", "Model Evaluation"],

  // DevOps & Cloud
  "Docker": ["Linux", "Kubernetes", "CI/CD"],
  "Kubernetes": ["Docker", "Linux", "Cloud platforms"],
  "CI/CD": ["Git", "Docker", "Linux"],
  "Terraform": ["Cloud platforms", "AWS", "Docker"],
  "Cloud platforms": ["AWS", "Google Cloud", "Microsoft Azure", "Linux"],
  "AWS": ["Cloud platforms", "Google Cloud", "Microsoft Azure"],
  "Microsoft Azure": ["Cloud platforms", "AWS", "Google Cloud"],
  "Google Cloud": ["Cloud platforms", "AWS", "Microsoft Azure"],
  "Git": ["Linux", "CI/CD"],
  "Linux": ["Git", "Docker"],

  // Security
  "Network Security": ["Linux", "Cloud platforms"],
  "Identity and Access Management": ["Network Security", "Cloud platforms"],
  "Threat Modeling": ["Network Security", "Testing"],

  // Tools & Foundational
  "Statistics": ["Experimentation", "Machine Learning"],
  "Problem Solving": ["Programming fundamentals", "Data structures and algorithms"],
};

const clean = (val: string) => val.trim().toLowerCase().replace(/\s+/g, " ");

let aliasToCanonicalMap: Map<string, string> | null = null;

function buildAliasMap(): Map<string, string> {
  if (aliasToCanonicalMap) return aliasToCanonicalMap;
  const map = new Map<string, string>();
  const skills = listSkills();
  for (const s of skills) {
    map.set(clean(s.canonical_name), s.canonical_name);
    for (const alias of s.aliases) {
      map.set(clean(alias), s.canonical_name);
    }
  }
  aliasToCanonicalMap = map;
  return aliasToCanonicalMap;
}

export function resolveCanonicalSkill(skillName: string): string | undefined {
  if (!skillName || typeof skillName !== "string") return undefined;
  const map = buildAliasMap();
  return map.get(clean(skillName));
}

/**
 * Returns the base learning hours for a skill based on its taxonomy category.
 * Throws an Error for unknown skills or missing category mappings.
 */
export function getBaseHours(skillName: string): number {
  const canonical = resolveCanonicalSkill(skillName);
  if (!canonical) {
    throw new Error(`Unknown skill: "${skillName}". Not found in canonical taxonomy.`);
  }

  const category = SKILL_CATEGORY_MAP[canonical];
  if (!category) {
    throw new Error(`Missing category mapping for skill: "${canonical}".`);
  }

  const hours = CATEGORY_BASE_HOURS[category];
  if (hours === undefined || hours <= 0) {
    throw new Error(`Invalid base hours for category: "${category}".`);
  }

  return hours;
}

/**
 * Returns the stage multiplier factor.
 * Stage 1 (Foundation): 1.0
 * Stage 2 (Core skills): 1.25
 * Stage 3 (Applied skills): 1.5
 * Throws an Error for invalid stage numbers.
 */
export function getStageFactor(stage: number): number {
  if (stage === 1) return 1.0;
  if (stage === 2) return 1.25;
  if (stage === 3) return 1.5;
  throw new Error(`Invalid stage: ${stage}. Expected 1 (Foundation), 2 (Core), or 3 (Applied).`);
}

/**
 * Computes prerequisite depth (D_prereq) as the count of all unique direct and indirect prerequisites.
 * Cycle-safe, deterministic, and rejects unknown skills or cycles.
 */
export function getPrerequisiteDepth(
  skillName: string,
  customGraph?: Record<string, string[]>
): number {
  const canonical = resolveCanonicalSkill(skillName);
  if (!canonical && !customGraph?.[skillName]) {
    throw new Error(`Unknown skill: "${skillName}". Not found in canonical taxonomy.`);
  }

  const target = canonical || skillName;
  const graph = customGraph || CANONICAL_PREREQUISITES;

  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  function dfs(current: string) {
    if (recursionStack.has(current)) {
      throw new Error(`Invalid prerequisite cycle detected for skill: ${current}`);
    }
    recursionStack.add(current);
    const prereqs = graph[current] || [];
    for (const prereq of prereqs) {
      const canonicalPrereq = resolveCanonicalSkill(prereq) || prereq;
      visited.add(canonicalPrereq);
      dfs(canonicalPrereq);
    }
    recursionStack.delete(current);
  }

  dfs(target);
  return visited.size;
}

/**
 * Computes the synergy discount (delta_synergy) based on student's existing skills.
 * 0 related skills -> 0.0
 * 1 related skill -> 0.10
 * 2+ related skills -> 0.20 (max 20%)
 * Always bounded in [0.0, 0.20].
 */
export function getSynergyDiscount(
  skillName: string,
  studentSkills: (StudentSkillInput | string)[] = []
): number {
  const canonical = resolveCanonicalSkill(skillName);
  if (!canonical) {
    throw new Error(`Unknown skill: "${skillName}". Not found in canonical taxonomy.`);
  }

  const normalizedPossessed = new Set<string>();
  for (const s of studentSkills) {
    const raw = typeof s === "string" ? s : s?.skillName ?? s?.name ?? (s as Record<string, any>)?.skill_name;
    if (raw) {
      const c = resolveCanonicalSkill(raw);
      if (c) normalizedPossessed.add(c);
      else normalizedPossessed.add(clean(raw));
    }
  }

  const related = SKILL_SYNERGY_MAP[canonical] || [];
  let matchCount = 0;
  for (const rel of related) {
    if (normalizedPossessed.has(rel)) {
      matchCount++;
    }
  }

  let discount = 0.0;
  if (matchCount === 1) {
    discount = 0.10;
  } else if (matchCount >= 2) {
    discount = 0.20;
  }

  // Safety clamps
  return Math.min(0.20, Math.max(0.0, discount));
}

/**
 * Estimates the learning effort for a single skill using the deterministic formula:
 * EstimatedHours(s) = BaseHours(Category(s)) * StageFactor(Stage(s)) * (1 + 0.08 * D_prereq(s)) * (1 - delta_synergy(s))
 */
export function estimateSkillEffort(
  skillName: string,
  options?: EstimateSkillEffortOptions
): SkillEffortEstimate {
  const canonical = resolveCanonicalSkill(skillName);
  if (!canonical) {
    throw new Error(`Unknown skill: "${skillName}". Not found in canonical taxonomy.`);
  }

  const baseHours = getBaseHours(canonical);

  // Determine stage factor
  let stageNumber = 2; // Default to Stage 2 (Core skills)
  if (options?.stage !== undefined) {
    stageNumber = options.stage;
  } else if (options?.careerId) {
    const career = getCareer(options.careerId);
    if (career) {
      const cleanTarget = clean(canonical);
      if (career.learning_path.beginner.some(s => clean(s) === cleanTarget)) {
        stageNumber = 1;
      } else if (career.learning_path.intermediate.some(s => clean(s) === cleanTarget)) {
        stageNumber = 2;
      } else if (career.learning_path.advanced.some(s => clean(s) === cleanTarget)) {
        stageNumber = 3;
      }
    }
  }

  const stageFactor = getStageFactor(stageNumber);
  const prereqDepth = getPrerequisiteDepth(canonical, options?.customGraph);
  const synergyDiscount = getSynergyDiscount(canonical, options?.studentSkills ?? []);

  const depthMultiplier = 1 + 0.08 * prereqDepth;
  const synergyMultiplier = 1 - synergyDiscount;
  const rawHours = baseHours * stageFactor * depthMultiplier * synergyMultiplier;

  if (rawHours <= 0 || isNaN(rawHours)) {
    throw new Error(`Invalid calculated effort hours (${rawHours}) for skill: "${canonical}". Estimated hours must be positive.`);
  }

  // Stable rounded value to 1 decimal place
  const estimatedHours = Math.round(rawHours * 10) / 10;

  return {
    skill_name: canonical,
    base_hours: baseHours,
    stage_factor: stageFactor,
    prerequisite_depth: prereqDepth,
    synergy_discount: synergyDiscount,
    estimated_hours: estimatedHours,
  };
}

/**
 * Estimates learning effort for all items in a roadmap.
 * Preserves the exact item order and item count of the input roadmap.
 */
export function estimateRoadmapEffort(
  items: RoadmapItem[],
  studentSkills?: (StudentSkillInput | string)[],
  customGraph?: Record<string, string[]>
): SkillEffortEstimate[] {
  return items.map(item =>
    estimateSkillEffort(item.skill_name, {
      stage: item.stage,
      studentSkills,
      customGraph,
    })
  );
}
