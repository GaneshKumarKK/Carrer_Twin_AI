export type ResourceType =
  | "documentation"
  | "interactive"
  | "book"
  | "course"
  | "project_guide";

export type ResourceDifficulty =
  | "beginner"
  | "intermediate"
  | "advanced";

export type LearningResource = {
  resource_id: string;
  skill_name: string;
  title: string;
  type: ResourceType;
  provider: string;
  url?: string;
  estimated_hours: number;
  difficulty: ResourceDifficulty;
  summary: string;
  verified: boolean;
};
