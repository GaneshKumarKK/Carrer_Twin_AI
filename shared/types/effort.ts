export interface SkillEffortEstimate {
  skill_name: string;
  base_hours: number;
  stage_factor: number;
  prerequisite_depth: number;
  synergy_discount: number;
  estimated_hours: number;
}
