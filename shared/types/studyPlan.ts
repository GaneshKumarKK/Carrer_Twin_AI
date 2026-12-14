export type MilestoneStatus =
  | "not_started"
  | "in_progress"
  | "completed";

export type StudyMilestone = {
  milestone_index: number;
  title: string;
  stage: 1 | 2 | 3;
  stage_label:
    | "Foundation"
    | "Core skills"
    | "Applied skills";
  skill_names: string[];
  total_hours: number;
  estimated_weeks: number;
  status: MilestoneStatus;
  prerequisites_met: boolean;
};

export type StudyPlan = {
  career_id: string;
  weekly_hours: number;
  total_estimated_hours: number;
  remaining_estimated_hours: number;
  total_estimated_weeks: number;
  milestones: StudyMilestone[];
  generated_at: string;
  guidance_summary?: string;
  guidance_model?: string;
};
