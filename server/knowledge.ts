import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export type CareerSkill = { name: string; importance: "core" | "common" | "useful"; category: string };
export type CareerKnowledge = {
  schema_version: string;
  career_id: string;
  career_name: string;
  category: string;
  short_description: string;
  responsibilities: string[];
  required_skills: CareerSkill[];
  programming_languages: string[];
  frameworks: string[];
  databases: string[];
  cloud_platforms: string[];
  tools: string[];
  AI_ML_skills: string[];
  soft_skills: string[];
  education_requirements: string[];
  certifications: string[];
  typical_projects: string[];
  beginner_skills: string[];
  intermediate_skills: string[];
  advanced_skills: string[];
  related_careers: string[];
  learning_path: { beginner: string[]; intermediate: string[]; advanced: string[] };
  industry_context: string;
  source_notes: string[];
};

type TaxonomySkill = { canonical_name: string; aliases: string[]; category: string };

const root = path.resolve(process.cwd(), "knowledge");
const careersRoot = path.join(root, "careers");
const taxonomyPath = path.join(root, "skills", "taxonomy.json");
let careerCache: CareerKnowledge[] | null = null;
let taxonomyCache: TaxonomySkill[] | null = null;

function loadCareerFiles(): CareerKnowledge[] {
  if (!careerCache) {
    careerCache = readdirSync(careersRoot).filter(file => file.endsWith(".json")).sort().map(file => JSON.parse(readFileSync(path.join(careersRoot, file), "utf8")) as CareerKnowledge);
  }
  return careerCache;
}

function loadTaxonomy(): TaxonomySkill[] {
  if (!taxonomyCache) taxonomyCache = (JSON.parse(readFileSync(taxonomyPath, "utf8")) as { skills: TaxonomySkill[] }).skills;
  return taxonomyCache;
}

export function listCareers() {
  return loadCareerFiles().map(career => ({ career_id: career.career_id, career_name: career.career_name, category: career.category, short_description: career.short_description, related_careers: career.related_careers, required_skills: career.required_skills }));
}

export function getCareer(careerId: string) {
  return loadCareerFiles().find(career => career.career_id === careerId);
}

export function listSkills() {
  return loadTaxonomy();
}

export function getCareerSkills(careerId: string) {
  const career = getCareer(careerId);
  if (!career) return undefined;
  return {
    career_id: career.career_id,
    career_name: career.career_name,
    required_skills: career.required_skills,
    programming_languages: career.programming_languages,
    frameworks: career.frameworks,
    databases: career.databases,
    cloud_platforms: career.cloud_platforms,
    tools: career.tools,
    AI_ML_skills: career.AI_ML_skills,
    soft_skills: career.soft_skills,
  };
}

export function clearKnowledgeCache() { careerCache = null; taxonomyCache = null; }
