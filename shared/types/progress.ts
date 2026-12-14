export type RoadmapProgressIntelligence = {
  career_id: string;

  total_skills: number;
  matched_skills_count: number;
  missing_skills_count: number;

  completed_items_count: number;
  in_progress_items_count: number;
  not_started_items_count: number;

  effort_completion_percentage: number;
  skill_completion_percentage: number;

  initial_match_percentage: number;
  current_match_percentage: number;

  total_hours: number;
  completed_hours: number;
  remaining_hours: number;

  weekly_hours: number;
  projected_completion_weeks: number;

  active_milestone_index: number | null;
};
