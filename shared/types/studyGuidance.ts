export type StudyGuidanceRequest = {
  career_id: string;
  question: string;
};

export type StudyGuidanceResponse = {
  answer: string;
  career_id: string;
  active_milestone_index: number | null;
  cited_knowledge: Array<{
    source_id: string;
    title?: string;
    score?: number;
  }>;
  model?: string;
  grounded: boolean;
  fallback: boolean;
};
