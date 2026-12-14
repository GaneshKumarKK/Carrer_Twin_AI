import { getCareer, type CareerKnowledge } from "./knowledge";
import { getCareerMatch, normalizeStudentSkills, type StudentSkillInput } from "./careerMatching";

export const ROADMAP_PRIORITY_VERSION = "v1";
export type RoadmapStatus = "not_started" | "in_progress" | "completed";
export type RoadmapStage = 1 | 2 | 3;
export type RoadmapItem = {
  item_id: string;
  skill_id: string;
  skill_name: string;
  priority: number;
  stage: RoadmapStage;
  stage_label: "Foundation" | "Core skills" | "Applied skills";
  status: RoadmapStatus;
  reason: string;
  prerequisites: string[];
  prerequisites_met?: boolean;
  career_relevance: string;
};
export type SkillGap = {
  career_id: string;
  career_name: string;
  current_skills: string[];
  required_skills: string[];
  matched_skills: string[];
  missing_skills: string[];
  match_percentage: number;
};
export type GeneratedRoadmap = SkillGap & {
  roadmap_id?: number;
  status: "active" | "superseded";
  priority_methodology: string;
  items: RoadmapItem[];
};

const importanceRank: Record<string, number> = { core: 0, common: 1, useful: 2 };
const stageLabels: Record<RoadmapStage, RoadmapItem["stage_label"]> = { 1: "Foundation", 2: "Core skills", 3: "Applied skills" };
const clean = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

function learningPathIndex(career: CareerKnowledge) {
  const index = new Map<string, { stage: RoadmapStage; order: number }>();
  (["beginner", "intermediate", "advanced"] as const).forEach((level, levelIndex) => {
    career.learning_path[level].forEach((skill, order) => {
      const key = clean(skill);
      if (!index.has(key)) index.set(key, { stage: (levelIndex + 1) as RoadmapStage, order });
    });
  });
  return index;
}

function canonicalName(career: CareerKnowledge, name: string) {
  return career.required_skills.find(skill => clean(skill.name) === clean(name))?.name ?? name;
}

export function getPrerequisitesForSkill(career: CareerKnowledge, skillName: string, pathIndex?: Map<string, { stage: RoadmapStage; order: number }>): string[] {
  const index = pathIndex ?? learningPathIndex(career);
  const currentPath = index.get(clean(skillName));
  const currentStage = currentPath?.stage ?? (2 as RoadmapStage);
  if (currentStage <= 1) return [];

  const prereqs: string[] = [];
  for (const req of career.required_skills) {
    if (clean(req.name) === clean(skillName)) continue;
    const reqPath = index.get(clean(req.name));
    const reqStage = reqPath?.stage ?? (2 as RoadmapStage);
    if (reqStage < currentStage && !prereqs.includes(req.name)) {
      prereqs.push(req.name);
    }
  }
  return prereqs;
}

export function calculateSkillGap(careerId: string, studentSkills: StudentSkillInput[]): SkillGap | undefined {
  const career = getCareer(careerId);
  const match = getCareerMatch(careerId, studentSkills);
  if (!career || !match) return undefined;
  return {
    career_id: career.career_id,
    career_name: career.career_name,
    current_skills: normalizeStudentSkills(studentSkills),
    required_skills: career.required_skills.map(skill => skill.name),
    matched_skills: match.matched_skills,
    missing_skills: match.missing_skills,
    match_percentage: match.match_percentage,
  };
}

export function prioritizeMissingSkills(careerId: string, studentSkills: StudentSkillInput[]) {
  const career = getCareer(careerId);
  const gap = calculateSkillGap(careerId, studentSkills);
  if (!career || !gap) return undefined;
  const pathIndex = learningPathIndex(career);
  const requiredByName = new Map(career.required_skills.map(skill => [clean(skill.name), skill]));
  return gap.missing_skills.map((skillName, originalIndex) => {
    const skill = requiredByName.get(clean(skillName));
    const path = pathIndex.get(clean(skillName));
    return { skill_name: skillName, stage: path?.stage ?? (2 as RoadmapStage), path_order: path?.order ?? Number.MAX_SAFE_INTEGER, importance: skill?.importance ?? "useful", originalIndex };
  }).sort((a, b) => a.stage - b.stage || (importanceRank[a.importance] ?? 2) - (importanceRank[b.importance] ?? 2) || a.path_order - b.path_order || a.skill_name.localeCompare(b.skill_name)).map(item => item.skill_name);
}

export function generateRoadmap(careerId: string, studentSkills: StudentSkillInput[], approvedPriority?: string[]): GeneratedRoadmap | undefined {
  const career = getCareer(careerId);
  const gap = calculateSkillGap(careerId, studentSkills);
  if (!career || !gap) return undefined;
  const validMissing = new Set(gap.missing_skills.map(clean));
  const defaultOrder = prioritizeMissingSkills(careerId, studentSkills) ?? [];
  const chosen = approvedPriority ? approvedPriority.map(name => canonicalName(career, name)).filter(name => validMissing.has(clean(name))) : defaultOrder;
  const uniqueChosen = Array.from(new Set(chosen.map(name => canonicalName(career, name))));
  const pathIndex = learningPathIndex(career);
  const byName = new Map(career.required_skills.map(skill => [clean(skill.name), skill]));
  const matchedClean = new Set(gap.matched_skills.map(clean));
  const items = uniqueChosen.map((skillName, index): RoadmapItem => {
    const skill = byName.get(clean(skillName));
    const path = pathIndex.get(clean(skillName));
    const stage = path?.stage ?? (2 as RoadmapStage);
    const importance = skill?.importance ?? "useful";
    const prerequisites = getPrerequisitesForSkill(career, skillName, pathIndex);
    const prerequisites_met = prerequisites.every(p => matchedClean.has(clean(p)));
    return {
      item_id: `${career.career_id}:${clean(skillName).replace(/[^a-z0-9]+/g, "-")}`,
      skill_id: `${career.career_id}:${clean(skillName)}`,
      skill_name: skillName,
      priority: index + 1,
      stage,
      stage_label: stageLabels[stage],
      status: "not_started",
      reason: path ? `This required skill is placed in the ${stageLabels[stage].toLowerCase()} stage using the existing ${path.stage === 1 ? "beginner" : path.stage === 2 ? "intermediate" : "advanced"} learning-path order.` : `This ${importance} required skill is placed after documented learning-path skills using the deterministic fallback order.`,
      prerequisites,
      prerequisites_met,
      career_relevance: `${skillName} is documented as a ${importance} requirement for ${career.career_name}.`,
    };
  });
  return { ...gap, status: "active", priority_methodology: "Priority v1: prerequisite-aware learning-path stages (Foundation -> Core skills -> Applied skills); documented learning-path order; structured career requirement importance (core, common, useful); then stable alphabetical order.", items };
}

export function updateRoadmapItemStatus(roadmap: GeneratedRoadmap, itemId: string, status: RoadmapStatus): GeneratedRoadmap | undefined {
  if (!["not_started", "in_progress", "completed"].includes(status)) return undefined;
  if (!roadmap.items.some(item => item.item_id === itemId)) return undefined;
  const updatedItems = roadmap.items.map(item => item.item_id === itemId ? { ...item, status } : item);
  const completedSkillNames = new Set([
    ...roadmap.matched_skills.map(clean),
    ...updatedItems.filter(i => i.status === "completed").map(i => clean(i.skill_name)),
  ]);
  const refreshedItems = updatedItems.map(item => ({
    ...item,
    prerequisites_met: item.prerequisites.every(p => completedSkillNames.has(clean(p))),
  }));
  return { ...roadmap, items: refreshedItems };
}
