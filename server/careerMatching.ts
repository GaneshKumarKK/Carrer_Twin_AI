import { getCareer, listCareers, listSkills, type CareerKnowledge } from "./knowledge";

export const CAREER_MATCH_THRESHOLDS = {
  strong: Number(process.env.MATCH_STRONG_THRESHOLD || 80),
  good: Number(process.env.MATCH_GOOD_THRESHOLD || 60),
  developing: Number(process.env.MATCH_DEVELOPING_THRESHOLD || 40),
} as const;

export type StudentSkillInput = string | { skillName?: string; name?: string; source?: "resume" | "student" | "learning"; confidence?: number | null };
export type MatchedCareer = {
  career_id: string;
  career_name: string;
  category: string;
  description: string;
  match_percentage: number;
  match_category: "Strong Match" | "Good Match" | "Developing Match" | "Early Match";
  matched_skills: string[];
  partially_matched_skills: string[];
  missing_skills: string[];
  required_skills: Array<{ name: string; importance: "core" | "common" | "useful"; category: string; matched: boolean }>;
  total_required_skills: number;
  matched_skill_count: number;
  partial_skill_count: number;
  missing_skill_count: number;
  factual_explanation: string;
  evidence: Array<{ chunk_id: string; section: string; description: string }>;
  related_careers: string[];
};

const clean = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

function supportedSkillMap() {
  const map = new Map<string, string>();
  for (const skill of listSkills()) {
    map.set(clean(skill.canonical_name), skill.canonical_name);
    for (const alias of skill.aliases) map.set(clean(alias), skill.canonical_name);
  }
  // Career requirements are also source-of-truth vocabulary. Exact matching is
  // allowed for fields not yet represented in the taxonomy (for example APIs).
  for (const career of listCareers()) {
    for (const required of career.required_skills) map.set(clean(required.name), required.name);
  }
  return map;
}

export function normalizeStudentSkills(inputs: StudentSkillInput[]): string[] {
  const supported = supportedSkillMap();
  const normalized = new Set<string>();
  for (const input of inputs) {
    const raw = typeof input === "string" ? input : input.skillName ?? input.name ?? "";
    const canonical = supported.get(clean(raw));
    if (canonical) normalized.add(canonical);
  }
  return Array.from(normalized).sort((a, b) => a.localeCompare(b));
}

export function matchCategory(percentage: number): MatchedCareer["match_category"] {
  if (percentage >= CAREER_MATCH_THRESHOLDS.strong) return "Strong Match";
  if (percentage >= CAREER_MATCH_THRESHOLDS.good) return "Good Match";
  if (percentage >= CAREER_MATCH_THRESHOLDS.developing) return "Developing Match";
  return "Early Match";
}

export function matchCareer(career: CareerKnowledge, studentSkills: StudentSkillInput[]): MatchedCareer {
  const normalizedStudent = new Set(normalizeStudentSkills(studentSkills));
  const requirements = career.required_skills.map(skill => ({ ...skill, canonical: supportedSkillMap().get(clean(skill.name)) ?? skill.name }));
  const matched = requirements.filter(skill => normalizedStudent.has(skill.canonical));
  const missing = requirements.filter(skill => !normalizedStudent.has(skill.canonical));
  const percentage = requirements.length === 0 ? 0 : Math.round((matched.length / requirements.length) * 1000) / 10;
  const matchedNames = matched.map(skill => skill.name);
  const missingNames = missing.map(skill => skill.name);
  return {
    career_id: career.career_id,
    career_name: career.career_name,
    category: career.category,
    description: career.short_description,
    match_percentage: percentage,
    match_category: matchCategory(percentage),
    matched_skills: matchedNames,
    partially_matched_skills: [],
    missing_skills: missingNames,
    required_skills: requirements.map(skill => ({ name: skill.name, importance: skill.importance, category: skill.category, matched: normalizedStudent.has(skill.canonical) })),
    total_required_skills: requirements.length,
    matched_skill_count: matched.length,
    partial_skill_count: 0,
    missing_skill_count: missing.length,
    factual_explanation: `You currently match ${matched.length} of ${requirements.length} required skills in the CareerTwin knowledge base. This describes skill alignment only; it is not an employability or job-outcome prediction.`,
    evidence: [
      { chunk_id: `knowledge:${career.career_id}:required_skills`, section: "required_skills", description: "Structured career requirements from the Career Knowledge Base." },
      { chunk_id: `knowledge:${career.career_id}:description`, section: "short_description", description: "Structured career description from the Career Knowledge Base." },
    ],
    related_careers: career.related_careers,
  };
}

export function matchCareers(studentSkills: StudentSkillInput[], limit?: number): MatchedCareer[] {
  const results = listCareers().map(summary => matchCareer(getCareer(summary.career_id)!, studentSkills));
  const ranked = results.sort((a, b) => b.match_percentage - a.match_percentage || a.career_name.localeCompare(b.career_name));
  return typeof limit === "number" && Number.isFinite(limit) ? ranked.slice(0, Math.max(1, Math.min(8, Math.floor(limit)))) : ranked;
}

export function getCareerMatch(careerId: string, studentSkills: StudentSkillInput[]) {
  const career = getCareer(careerId);
  return career ? matchCareer(career, studentSkills) : undefined;
}
