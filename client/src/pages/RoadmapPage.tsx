import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  Flame,
  HelpCircle,
  Info,
  Layers,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { Link, useLocation, useRoute } from "wouter";
import AppShell from "@/components/AppShell";
import { clearToken, getToken } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import type { StudentProfile } from "@/types/profile";
import type {
  LearningResource,
  RoadmapProgressIntelligence,
  StudyGuidanceResponse,
  StudyMilestone,
  StudyPlan,
} from "@shared/types";

type RoadmapStatus = "not_started" | "in_progress" | "completed";
type RoadmapStage = 1 | 2 | 3;

type RoadmapItem = {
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

type GeneratedRoadmap = {
  career_id: string;
  career_name: string;
  current_skills: string[];
  required_skills: string[];
  matched_skills: string[];
  missing_skills: string[];
  match_percentage: number;
  roadmap_id?: number;
  status: "active" | "superseded";
  priority_methodology: string;
  items: RoadmapItem[];
  weeklyHours?: number;
  studyPlan?: StudyPlan | null;
  explanation?: string | null;
  explanationModel?: string | null;
  explanationPromptVersion?: string | null;
};

type CareerSummary = {
  career_id: string;
  career_name: string;
  category: string;
};

type RoadmapApiResponse = {
  roadmap: GeneratedRoadmap;
  career: { career_id: string; career_name: string; category: string; short_description: string };
  skill_gap: {
    current_skills: string[];
    required_skills: string[];
    matched_skills: string[];
    missing_skills: string[];
    match_percentage: number;
  };
  study_plan?: StudyPlan | null;
  progress?: RoadmapProgressIntelligence | null;
};

const WEEKLY_HOURS_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40] as const;

const SUGGESTED_COACH_QUESTIONS = [
  "What should I focus on this week?",
  "Why should I learn prerequisites before advanced topics?",
  "Explain my current milestone and what skills it covers.",
  "How should I allocate my 20 weekly study hours?",
  "What should I complete next?",
] as const;

/**
 * Lightweight formatting helper for grounded AI responses.
 * Parses markdown bold, bullet lists, numbered lists, and headers
 * without requiring heavy third-party markdown packages.
 */
function renderFormattedGuidance(text: string) {
  if (!text) return null;

  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let currentList: { type: "ul" | "ol"; items: string[] } | null = null;

  const renderInlineBold = (str: string): React.ReactNode => {
    const parts = str.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-semibold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return part;
    });
  };

  const flushList = (keyPrefix: number) => {
    if (currentList) {
      if (currentList.type === "ul") {
        elements.push(
          <ul key={`ul-${keyPrefix}`} className="my-2 space-y-1.5 pl-1">
            {currentList.items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-slate-700">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                <span>{renderInlineBold(item)}</span>
              </li>
            ))}
          </ul>
        );
      } else {
        elements.push(
          <ol key={`ol-${keyPrefix}`} className="my-2 space-y-1.5 pl-1">
            {currentList.items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed text-slate-700">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700">
                  {idx + 1}
                </span>
                <span>{renderInlineBold(item)}</span>
              </li>
            ))}
          </ol>
        );
      }
      currentList = null;
    }
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList(idx);
      return;
    }

    // Markdown headers (### or ##)
    if (trimmed.startsWith("### ") || trimmed.startsWith("## ")) {
      flushList(idx);
      const title = trimmed.replace(/^#{2,3}\s+/, "");
      elements.push(
        <h4 key={`h-${idx}`} className="mt-3.5 mb-1.5 flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 inline-block" />
          {renderInlineBold(title)}
        </h4>
      );
      return;
    }

    // Bullet items
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ") || trimmed.startsWith("• ")) {
      const itemText = trimmed.replace(/^[-*•]\s+/, "");
      if (!currentList || currentList.type !== "ul") {
        flushList(idx);
        currentList = { type: "ul", items: [itemText] };
      } else {
        currentList.items.push(itemText);
      }
      return;
    }

    // Numbered items: "1. " or "1) "
    const numMatch = trimmed.match(/^(\d+)[\.\)]\s+(.*)/);
    if (numMatch) {
      const itemText = numMatch[2];
      if (!currentList || currentList.type !== "ol") {
        flushList(idx);
        currentList = { type: "ol", items: [itemText] };
      } else {
        currentList.items.push(itemText);
      }
      return;
    }

    // Standard paragraph line
    flushList(idx);
    elements.push(
      <p key={`p-${idx}`} className="my-1.5 text-xs sm:text-sm leading-relaxed text-slate-700">
        {renderInlineBold(trimmed)}
      </p>
    );
  });

  flushList(lines.length);
  return <div className="space-y-1">{elements}</div>;
}

export default function RoadmapPage() {
  const [, setLocation] = useLocation();
  const [match, params] = useRoute<{ careerId: string }>("/roadmap/:careerId");
  const [token] = useState(getToken);
  const { data: student, isLoading: studentLoading, error: studentError } = trpc.students.me.useQuery(
    { token: token ?? "" },
    { enabled: Boolean(token), retry: false }
  );

  const [careers, setCareers] = useState<CareerSummary[]>([]);
  const [selectedCareerId, setSelectedCareerId] = useState<string>(params?.careerId || "ai_engineer");
  const [roadmapData, setRoadmapData] = useState<RoadmapApiResponse | null>(null);
  const [studyPlan, setStudyPlan] = useState<StudyPlan | null>(null);
  const [progress, setProgress] = useState<RoadmapProgressIntelligence | null>(null);
  const [weeklyHours, setWeeklyHours] = useState<number>(20);

  const [activeTab, setActiveTab] = useState<"stages" | "milestones" | "coach">("stages");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [savingHours, setSavingHours] = useState(false);
  const [error, setError] = useState("");

  // Resource Modal state
  const [resourceModal, setResourceModal] = useState<{
    isOpen: boolean;
    skillName: string;
    itemId: string;
    loading: boolean;
    resources: LearningResource[];
    error: string;
  }>({
    isOpen: false,
    skillName: "",
    itemId: "",
    loading: false,
    resources: [],
    error: "",
  });

  // AI Study Coach state
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState("");
  const [coachResponse, setCoachResponse] = useState<StudyGuidanceResponse | null>(null);

  useEffect(() => {
    if (!token || studentError) {
      clearToken();
      setLocation(studentError ? "/login" : "/");
    }
  }, [studentError, token, setLocation]);

  // Load career list for selector
  useEffect(() => {
    if (!token) return;
    fetch("/api/careers", { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data.careers)) {
          setCareers(data.careers);
        }
      })
      .catch(() => {});
  }, [token]);

  // Sync selectedCareerId with URL params
  useEffect(() => {
    if (params?.careerId && params.careerId !== selectedCareerId) {
      setSelectedCareerId(params.careerId);
    }
  }, [params?.careerId]);

  const loadRoadmap = async (careerId: string) => {
    if (!token || !careerId) return;
    setLoading(true);
    setError("");
    setCoachResponse(null);
    setCoachError("");

    try {
      const res = await fetch(`/api/roadmap/${careerId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load roadmap.");
      setRoadmapData(data as RoadmapApiResponse);
      if (data.study_plan) {
        setStudyPlan(data.study_plan);
        setWeeklyHours(data.study_plan.weekly_hours);
      }
      if (data.progress) {
        setProgress(data.progress);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load roadmap.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoadmap(selectedCareerId);
  }, [token, selectedCareerId]);

  const handleCareerChange = (newCareerId: string) => {
    setSelectedCareerId(newCareerId);
    setLocation(`/roadmap/${newCareerId}`);
  };

  const handleGenerateRoadmap = async () => {
    if (!token || !selectedCareerId) return;
    setGenerating(true);
    setError("");
    try {
      const res = await fetch(`/api/roadmap/${selectedCareerId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to generate roadmap.");

      // Reload fresh roadmap, study plan, and progress data
      const refreshRes = await fetch(`/api/roadmap/${selectedCareerId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const refreshed: RoadmapApiResponse = await refreshRes.json();
      setRoadmapData(refreshed);
      if (refreshed.study_plan) {
        setStudyPlan(refreshed.study_plan);
        setWeeklyHours(refreshed.study_plan.weekly_hours);
      }
      if (refreshed.progress) {
        setProgress(refreshed.progress);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate roadmap.");
    } finally {
      setGenerating(false);
    }
  };

  const handleUpdateItemStatus = async (itemId: string, newStatus: RoadmapStatus) => {
    if (!token || !selectedCareerId) return;
    setUpdatingItemId(itemId);
    try {
      const res = await fetch(`/api/roadmap/${selectedCareerId}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update item status.");

      if (roadmapData) {
        setRoadmapData({
          ...roadmapData,
          roadmap: data.roadmap,
        });
      }
      if (data.study_plan) {
        setStudyPlan(data.study_plan);
      }

      // Re-fetch progress intelligence
      const progressRes = await fetch(`/api/roadmap/${selectedCareerId}/progress`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (progressRes.ok) {
        const progressData = await progressRes.json();
        setProgress(progressData.progress ?? progressData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update item status.");
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleWeeklyHoursChange = async (newHours: number) => {
    if (!token || !selectedCareerId || newHours === weeklyHours) return;
    setSavingHours(true);
    setError("");
    try {
      const res = await fetch(`/api/roadmap/${selectedCareerId}/study-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ weekly_hours: newHours }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update study plan.");

      const updatedPlan = data.study_plan ?? data.studyPlan;
      setStudyPlan(updatedPlan);
      setWeeklyHours(newHours);

      // Refresh progress metrics
      const progressRes = await fetch(`/api/roadmap/${selectedCareerId}/progress`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (progressRes.ok) {
        const progressData = await progressRes.json();
        setProgress(progressData.progress ?? progressData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update weekly hours.");
    } finally {
      setSavingHours(false);
    }
  };

  const handleOpenResources = async (item: RoadmapItem) => {
    if (!token || !selectedCareerId) return;
    setResourceModal({
      isOpen: true,
      skillName: item.skill_name,
      itemId: item.item_id,
      loading: true,
      resources: [],
      error: "",
    });

    try {
      const res = await fetch(`/api/roadmap/${selectedCareerId}/items/${item.item_id}/resources`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load resources.");
      setResourceModal(prev => ({
        ...prev,
        loading: false,
        resources: Array.isArray(data.resources) ? data.resources : [],
      }));
    } catch (err) {
      setResourceModal(prev => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : "Could not load resources.",
      }));
    }
  };

  const handleAskCoach = async (suggestedText?: string) => {
    const questionToAsk = (suggestedText || coachQuestion).trim();
    if (!token || !selectedCareerId || !questionToAsk) return;

    setCoachLoading(true);
    setCoachError("");
    setCoachQuestion(questionToAsk);

    try {
      const res = await fetch(`/api/roadmap/${selectedCareerId}/study-guidance`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question: questionToAsk, weekly_hours: weeklyHours }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to get study coach guidance.");
      setCoachResponse(data);
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : "Could not reach study coach.");
    } finally {
      setCoachLoading(false);
    }
  };

  if (studentLoading || !student) return <LoadingScreen />;

  const roadmap = roadmapData?.roadmap;
  const items = roadmap?.items ?? [];
  const completedCount = items.filter(i => i.status === "completed").length;
  const inProgressCount = items.filter(i => i.status === "in_progress").length;
  const notStartedCount = items.filter(i => i.status === "not_started").length;

  const stage1Items = items.filter(i => i.stage === 1);
  const stage2Items = items.filter(i => i.stage === 2);
  const stage3Items = items.filter(i => i.stage === 3);

  // Authoritative progress values from server or fallback
  const effortPercent = progress?.effort_completion_percentage ?? 0;
  const skillPercent = progress?.skill_completion_percentage ?? (items.length > 0 ? Math.round((completedCount / items.length) * 100) : 100);
  const totalEffortHours = progress?.total_hours ?? studyPlan?.total_estimated_hours ?? 0;
  const completedEffortHours = progress?.completed_hours ?? 0;
  const remainingEffortHours = progress?.remaining_hours ?? studyPlan?.remaining_estimated_hours ?? 0;
  const projectedWeeks = progress?.projected_completion_weeks ?? studyPlan?.total_estimated_weeks ?? 0;
  const activeMilestoneIndex = progress?.active_milestone_index ?? (studyPlan?.milestones.find(m => m.status === "in_progress")?.milestone_index ?? null);

  return (
    <AppShell student={student as StudentProfile} onLogout={() => { clearToken(); setLocation("/"); }}>
      <div className="animate-page-in space-y-6">
        {/* Navigation & Career Selector Top Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/career-intelligence" className="back-link">
            <ArrowLeft size={15} /> Back to career intelligence
          </Link>
          <div className="flex items-center gap-2">
            <label htmlFor="careerSelect" className="text-xs font-semibold text-slate-500 whitespace-nowrap">
              Target career:
            </label>
            <select
              id="careerSelect"
              value={selectedCareerId}
              onChange={e => handleCareerChange(e.target.value)}
              className="field-input py-1.5 px-3 text-sm font-medium w-auto"
            >
              {careers.map(c => (
                <option key={c.career_id} value={c.career_id}>
                  {c.career_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && !loading && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <XCircle size={16} className="text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => loadRoadmap(selectedCareerId)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-rose-700 shrink-0"
            >
              <RefreshCw size={12} /> Retry
            </button>
          </div>
        )}

        {loading ? (
          <RoadmapSkeleton />
        ) : !roadmap ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
            <XCircle size={36} className="mx-auto text-slate-400 mb-3" />
            <h3 className="text-base font-bold text-slate-800">Roadmap Not Available</h3>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              We couldn't compute roadmap data for this career. Try generating a fresh roadmap.
            </p>
            <button
              type="button"
              onClick={handleGenerateRoadmap}
              disabled={generating}
              className="button-primary mt-4 py-2 px-4 text-xs font-semibold"
            >
              Generate Roadmap
            </button>
          </div>
        ) : (
          <>
            {/* HERO SECTION (Compact, Modern Visual Hierarchy) */}
            <div className="roadmap-hero">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="section-kicker text-indigo-200 tracking-wider">
                      CAREERTWIN AI · INTELLIGENT LEARNING
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-100 backdrop-blur border border-white/15">
                      Grounded & Prerequisite-Aware
                    </span>
                  </div>
                  <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {roadmap.career_name} Roadmap
                  </h1>
                  <p className="mt-1.5 max-w-2xl text-xs sm:text-sm leading-relaxed text-indigo-100/90">
                    Prerequisite-aware curriculum paired with deterministic learning-effort estimation, sprint scheduling, and grounded study guidance.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-white backdrop-blur">
                    <Target size={20} className="text-indigo-200 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase font-bold text-indigo-200 tracking-wider">Career Alignment</p>
                      <p className="text-xl font-bold leading-none mt-0.5">
                        {progress?.initial_match_percentage !== undefined && progress.current_match_percentage !== progress.initial_match_percentage ? (
                          <span>
                            <span className="text-indigo-200 font-normal line-through text-sm mr-1.5">{progress.initial_match_percentage}%</span>
                            {progress.current_match_percentage}%
                          </span>
                        ) : (
                          <span>{roadmap.match_percentage}%</span>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleGenerateRoadmap}
                    disabled={generating}
                    className="button-primary text-xs font-semibold py-2.5 px-4 shadow-md hover:shadow-indigo-500/25 shrink-0"
                  >
                    {generating ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Generating roadmap…
                      </>
                    ) : (
                      <>
                        <RefreshCw size={14} />
                        {roadmap.roadmap_id ? "Regenerate Roadmap" : "Save & Generate"}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Dual Progress Bars */}
              <div className="mt-5 grid gap-4 border-t border-white/15 pt-4 md:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-xs text-indigo-100 font-medium">
                    <span>Skill Completion: {completedCount} of {items.length} skills</span>
                    <span className="font-bold">{skillPercent}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
                    <span
                      className="block h-full rounded-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${skillPercent}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-indigo-100 font-medium">
                    <span>Effort Completion: {completedEffortHours}h of {totalEffortHours}h</span>
                    <span className="font-bold">{effortPercent}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
                    <span
                      className="block h-full rounded-full bg-indigo-300 transition-all duration-300"
                      style={{ width: `${effortPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* METRIC CARDS GRID (Clear Hierarchy & Authoritative Values) */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="roadmap-progress-card">
                <div className="flex items-center gap-3">
                  <div className="feature-icon bg-indigo-50 text-indigo-600"><Clock size={18} /></div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total Learning Effort</p>
                    <p className="text-2xl font-bold text-slate-900">{totalEffortHours} <span className="text-sm font-medium text-slate-500">hours</span></p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>{completedEffortHours}h completed</span>
                  <span className="font-semibold text-amber-600">{remainingEffortHours}h remaining</span>
                </div>
              </div>

              <div className="roadmap-progress-card">
                <div className="flex items-center gap-3">
                  <div className="feature-icon bg-emerald-50 text-emerald-600"><Calendar size={18} /></div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Projected Duration</p>
                    <p className="text-2xl font-bold text-emerald-600">{projectedWeeks} <span className="text-sm font-medium text-emerald-500">weeks</span></p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>Weekly pace:</span>
                  <span className="font-semibold text-slate-700">{weeklyHours} hours/week</span>
                </div>
              </div>

              <div className="roadmap-progress-card">
                <div className="flex items-center gap-3">
                  <div className="feature-icon bg-amber-50 text-amber-600"><Layers size={18} /></div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Active Milestone</p>
                    <p className="text-xl font-bold text-slate-900">
                      {activeMilestoneIndex !== null ? `Milestone ${activeMilestoneIndex}` : "All Completed"}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>Milestones:</span>
                  <span className="font-semibold text-slate-700">{studyPlan?.milestones.length ?? 0} total sprints</span>
                </div>
              </div>

              <div className="roadmap-progress-card">
                <div className="flex items-center gap-3">
                  <div className="feature-icon bg-purple-50 text-purple-600"><CheckCircle2 size={18} /></div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Roadmap Skills</p>
                    <p className="text-2xl font-bold text-slate-900">{items.length} <span className="text-sm font-medium text-slate-500">missing</span></p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>{completedCount} completed</span>
                  <span className="text-amber-600 font-semibold">{inProgressCount} in progress</span>
                </div>
              </div>
            </div>

            {/* TAB NAVIGATION */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
              <button
                type="button"
                onClick={() => setActiveTab("stages")}
                className={`nav-tab-button ${activeTab === "stages" ? "nav-tab-button-active" : ""}`}
              >
                <Layers size={16} />
                Curriculum Stages
                <span className="rounded-full bg-slate-200/60 px-2 py-0.5 text-[10px] text-slate-700">
                  {items.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("milestones")}
                className={`nav-tab-button ${activeTab === "milestones" ? "nav-tab-button-active" : ""}`}
              >
                <Calendar size={16} />
                Study Plan & Milestones
                {studyPlan && (
                  <span className="rounded-full bg-slate-200/60 px-2 py-0.5 text-[10px] text-slate-700">
                    {studyPlan.milestones.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("coach")}
                className={`nav-tab-button ${activeTab === "coach" ? "nav-tab-button-active" : ""}`}
              >
                <Sparkles size={16} className="text-indigo-500" />
                AI Study Coach
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  Grounded
                </span>
              </button>
            </div>

            {/* TAB 1: CURRICULUM STAGES */}
            {activeTab === "stages" && (
              <div className="space-y-6">
                {roadmap.explanation && (
                  <section className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <Sparkles size={18} className="text-indigo-600" />
                        <h2 className="text-sm sm:text-base font-bold text-slate-900">Personalized Learning Guidance</h2>
                      </div>
                      <span className="explanation-meta">
                        {roadmap.explanationModel || "Gemini Grounded"} · {roadmap.explanationPromptVersion || "v1"}
                      </span>
                    </div>
                    <div className="mt-3.5 bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                      {renderFormattedGuidance(roadmap.explanation)}
                    </div>
                    <p className="mt-3 text-[11px] text-slate-400">
                      {roadmap.priority_methodology}
                    </p>
                  </section>
                )}

                {items.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
                    <CheckCircle2 size={36} className="mx-auto text-emerald-500 mb-3" />
                    <h3 className="text-lg font-bold text-slate-800">You already possess all required skills!</h3>
                    <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                      Your current profile matches 100% of the documented requirements for {roadmap.career_name}.
                    </p>
                  </div>
                ) : (
                  <>
                    {stage1Items.length > 0 && (
                      <StageSection
                        stageNumber={1}
                        stageTitle="Stage 1: Foundation"
                        tagClass="stage-tag-1"
                        description="Essential prerequisites and core tools needed before tackling intermediate competencies."
                        items={stage1Items}
                        onStatusChange={handleUpdateItemStatus}
                        updatingItemId={updatingItemId}
                        onOpenResources={handleOpenResources}
                      />
                    )}

                    {stage2Items.length > 0 && (
                      <StageSection
                        stageNumber={2}
                        stageTitle="Stage 2: Core Skills"
                        tagClass="stage-tag-2"
                        description="Primary day-to-day requirements and technical proficiencies for this career."
                        items={stage2Items}
                        onStatusChange={handleUpdateItemStatus}
                        updatingItemId={updatingItemId}
                        onOpenResources={handleOpenResources}
                      />
                    )}

                    {stage3Items.length > 0 && (
                      <StageSection
                        stageNumber={3}
                        stageTitle="Stage 3: Applied Skills"
                        tagClass="stage-tag-3"
                        description="Advanced domain technologies, deployment methodologies, and specialized workflows."
                        items={stage3Items}
                        onStatusChange={handleUpdateItemStatus}
                        updatingItemId={updatingItemId}
                        onOpenResources={handleOpenResources}
                      />
                    )}
                  </>
                )}
              </div>
            )}

            {/* TAB 2: STUDY PLAN & MILESTONES */}
            {activeTab === "milestones" && (
              <div className="space-y-6">
                {/* Weekly Availability Selector Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Weekly Study Availability</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Adjust your weekly study commitment to recalculate milestone durations and sprint pace.
                      </p>
                    </div>
                    {savingHours && (
                      <div className="flex items-center gap-2 text-xs text-indigo-600 font-semibold">
                        <Loader2 size={14} className="animate-spin" />
                        Recalculating study schedule…
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {WEEKLY_HOURS_OPTIONS.map(hours => (
                      <button
                        key={hours}
                        type="button"
                        onClick={() => handleWeeklyHoursChange(hours)}
                        disabled={savingHours}
                        className={`hours-pill-btn ${weeklyHours === hours ? "hours-pill-btn-active" : ""}`}
                      >
                        {hours} hrs/wk
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 border border-slate-100 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      At <strong>{weeklyHours} hours/week</strong>, your projected completion is <strong>{projectedWeeks} weeks</strong> across <strong>{studyPlan?.milestones.length ?? 0} milestones</strong>.
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                      2-week sprint capacity: ~{weeklyHours * 2} hrs
                    </span>
                  </div>
                </div>

                {/* Milestone Cards List */}
                {!studyPlan || studyPlan.milestones.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
                    <CheckCircle2 size={36} className="mx-auto text-emerald-500 mb-3" />
                    <h3 className="text-lg font-bold text-slate-800">No pending study milestones</h3>
                    <p className="text-sm text-slate-500 mt-1">All career requirements are met.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {studyPlan.milestones.map(m => {
                      const isActive = m.milestone_index === activeMilestoneIndex;
                      return (
                        <div
                          key={m.milestone_index}
                          className={`milestone-card ${isActive ? "milestone-card-active" : ""}`}
                        >
                          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 font-bold text-indigo-700 text-xs shrink-0">
                                  #{m.milestone_index}
                                </span>
                                <h3 className="text-sm sm:text-base font-bold text-slate-900">{m.title}</h3>
                                <span className={`roadmap-stage-tag ${m.stage === 1 ? "stage-tag-1" : m.stage === 2 ? "stage-tag-2" : "stage-tag-3"}`}>
                                  {m.stage_label}
                                </span>
                                {isActive && (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                                    <Flame size={12} /> Current Focus
                                  </span>
                                )}
                              </div>

                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-slate-400">Skills in this sprint:</span>
                                {m.skill_names.map(skill => (
                                  <span
                                    key={skill}
                                    className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                                  >
                                    {skill}
                                  </span>
                                ))}
                              </div>

                              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                                  <Clock size={13} className="text-indigo-600" /> {m.total_hours} hrs total
                                </span>
                                <span>·</span>
                                <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                                  <Calendar size={13} className="text-indigo-600" /> ~{m.estimated_weeks} weeks
                                </span>
                                <span>·</span>
                                <span>
                                  {m.prerequisites_met ? (
                                    <span className="prereq-badge-met">
                                      <CheckCircle2 size={11} /> Prerequisites satisfied
                                    </span>
                                  ) : (
                                    <span className="prereq-badge-pending">
                                      <Info size={11} /> Prerequisites pending
                                    </span>
                                  )}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-2 shrink-0">
                              <span
                                className={`status-pill ${
                                  m.status === "completed"
                                    ? "status-pill-completed"
                                    : m.status === "in_progress"
                                    ? "status-pill-in-progress"
                                    : "status-pill-not-started"
                                }`}
                              >
                                {m.status === "completed" ? (
                                  <CheckCircle2 size={12} />
                                ) : m.status === "in_progress" ? (
                                  <Clock size={12} />
                                ) : (
                                  <Circle size={12} />
                                )}
                                {m.status === "completed"
                                  ? "Completed"
                                  : m.status === "in_progress"
                                  ? "In Progress"
                                  : "Not Started"}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: AI STUDY COACH */}
            {activeTab === "coach" && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
                      <Sparkles size={20} />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">CareerTwin Grounded Study Coach</h2>
                      <p className="text-xs text-slate-500">
                        Ask questions about your study schedule, learning sequence, or specific skills. Grounded strictly in verified curriculum knowledge.
                      </p>
                    </div>
                  </div>

                  {/* 5 Suggested Question Chips */}
                  <div className="mt-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Suggested Questions</p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {SUGGESTED_COACH_QUESTIONS.map(q => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleAskCoach(q)}
                          disabled={coachLoading}
                          className="coach-chip-btn"
                        >
                          "{q}"
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Question Input Form */}
                  <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={coachQuestion}
                      onChange={e => setCoachQuestion(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleAskCoach();
                        }
                      }}
                      placeholder="Ask the study coach anything about your learning roadmap…"
                      className="field-input flex-1 py-2.5 px-4 text-xs sm:text-sm"
                      disabled={coachLoading}
                    />
                    <button
                      type="button"
                      onClick={() => handleAskCoach()}
                      disabled={coachLoading || !coachQuestion.trim()}
                      className="button-primary py-2.5 px-5 text-xs font-semibold flex items-center justify-center gap-2 shrink-0"
                    >
                      {coachLoading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                      Ask Coach
                    </button>
                  </div>

                  {coachError && (
                    <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                      {coachError}
                    </div>
                  )}

                  {/* Coach Formatted Guidance Display */}
                  {coachResponse && (
                    <div className="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5">
                      <div className="flex items-center justify-between border-b border-indigo-100 pb-3">
                        <div className="flex items-center gap-2">
                          <Sparkles size={16} className="text-indigo-600" />
                          <span className="text-xs font-bold text-indigo-950">Study Coach Guidance</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {coachResponse.fallback && (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Deterministic Fallback
                            </span>
                          )}
                          <span className="explanation-meta">
                            {coachResponse.model || "Gemini Grounded"}
                          </span>
                        </div>
                      </div>

                      {/* Structured markdown/bullet formatter output */}
                      <div className="mt-4">
                        {renderFormattedGuidance(coachResponse.answer)}
                      </div>

                      {/* Knowledge Citations */}
                      {coachResponse.cited_knowledge && coachResponse.cited_knowledge.length > 0 && (
                        <div className="mt-5 border-t border-indigo-100 pt-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Cited Knowledge Sources</p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {coachResponse.cited_knowledge.map((k, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-900 shadow-2xs"
                              >
                                <BookOpen size={11} className="text-indigo-500" />
                                {k.title || k.source_id}
                                {k.score !== undefined && (
                                  <span className="text-[10px] text-slate-400">({Math.round(k.score * 100)}%)</span>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* LEARNING RESOURCES MODAL */}
      {resourceModal.isOpen && (
        <div className="resource-modal-overlay" onClick={() => setResourceModal(prev => ({ ...prev, isOpen: false }))}>
          <div className="resource-modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <BookOpen size={18} className="text-indigo-600" />
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    {resourceModal.skillName} Resources
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Curated and verified learning materials from authoritative industry providers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResourceModal(prev => ({ ...prev, isOpen: false }))}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4">
              {resourceModal.loading ? (
                <div className="py-12 text-center">
                  <Loader2 size={24} className="mx-auto animate-spin text-indigo-600" />
                  <p className="mt-2 text-xs text-slate-500">Loading verified resources…</p>
                </div>
              ) : resourceModal.error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
                  {resourceModal.error}
                </div>
              ) : resourceModal.resources.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No verified resources found for this skill.
                </div>
              ) : (
                <div className="space-y-3">
                  {resourceModal.resources.map(res => (
                    <article
                      key={res.resource_id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition-all hover:border-indigo-300 hover:bg-white"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={res.url || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-bold text-slate-900 hover:text-indigo-600 flex items-center gap-1.5"
                            >
                              {res.title}
                              <ExternalLink size={13} className="text-slate-400 shrink-0" />
                            </a>
                            {res.verified && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                                <Check size={10} /> Verified
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600 leading-relaxed">{res.summary}</p>
                          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-700">{res.provider}</span>
                            <span>·</span>
                            <span className="capitalize">{res.type.replace("_", " ")}</span>
                            <span>·</span>
                            <span className="capitalize">{res.difficulty}</span>
                            <span>·</span>
                            <span className="font-semibold text-indigo-700">{res.estimated_hours} hrs</span>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setResourceModal(prev => ({ ...prev, isOpen: false }))}
                className="button-secondary py-2 px-4 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function StageSection({
  stageNumber,
  stageTitle,
  tagClass,
  description,
  items,
  onStatusChange,
  updatingItemId,
  onOpenResources,
}: {
  stageNumber: number;
  stageTitle: string;
  tagClass: string;
  description: string;
  items: RoadmapItem[];
  onStatusChange: (itemId: string, status: RoadmapStatus) => void;
  updatingItemId: string | null;
  onOpenResources: (item: RoadmapItem) => void;
}) {
  const stageCompleted = items.filter(i => i.status === "completed").length;
  const stagePercent = items.length > 0 ? Math.round((stageCompleted / items.length) * 100) : 100;

  return (
    <div className="roadmap-stage-group">
      <div className="roadmap-stage-heading">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="roadmap-stage-title">
              <span>{stageTitle}</span>
              <span className={`roadmap-stage-tag ${tagClass}`}>
                {items.length} {items.length === 1 ? "skill" : "skills"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 shrink-0">
            <span>{stageCompleted} of {items.length} completed</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 font-bold border border-slate-200">
              {stagePercent}%
            </span>
          </div>
        </div>
      </div>

      <div className="roadmap-grid">
        {items.map(item => (
          <RoadmapItemCard
            key={item.item_id}
            item={item}
            onStatusChange={onStatusChange}
            isUpdating={updatingItemId === item.item_id}
            onOpenResources={onOpenResources}
          />
        ))}
      </div>
    </div>
  );
}

function RoadmapItemCard({
  item,
  onStatusChange,
  isUpdating,
  onOpenResources,
}: {
  item: RoadmapItem;
  onStatusChange: (itemId: string, status: RoadmapStatus) => void;
  isUpdating: boolean;
  onOpenResources: (item: RoadmapItem) => void;
}) {
  const cardStateClass =
    item.status === "completed"
      ? "roadmap-card-completed"
      : item.status === "in_progress"
      ? "roadmap-card-in-progress"
      : "roadmap-card-not-started";

  return (
    <article className={`roadmap-card ${cardStateClass}`}>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-600">
            #{item.priority}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900">{item.skill_name}</h3>
              <span
                className={`importance-chip importance-${
                  item.reason.includes("core") ? "core" : item.reason.includes("common") ? "common" : "useful"
                }`}
              >
                {item.reason.includes("core")
                  ? "Core requirement"
                  : item.reason.includes("common")
                  ? "Common requirement"
                  : "Useful skill"}
              </span>
              <span className="text-xs text-slate-400">· {item.stage_label}</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{item.career_relevance}</p>
            <p className="mt-1 text-xs text-slate-400">{item.reason}</p>

            {/* Prerequisites & Resources action row */}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {item.prerequisites.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-400">Prerequisites:</span>
                  {item.prerequisites_met ? (
                    <span className="prereq-badge-met">
                      <CheckCircle2 size={12} />
                      {item.prerequisites.join(", ")} (Satisfied)
                    </span>
                  ) : (
                    <span className="prereq-badge-pending">
                      <Info size={12} />
                      Needs: {item.prerequisites.join(", ")}
                    </span>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => onOpenResources(item)}
                className="resource-btn"
                title="View curated learning resources for this skill"
              >
                <BookOpen size={13} className="text-indigo-600" />
                View Resources
              </button>
            </div>
          </div>
        </div>

        {/* Status Actions */}
        <div className="flex items-center gap-2 self-end md:self-center shrink-0">
          {isUpdating ? (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 py-1 px-2">
              <Loader2 size={14} className="animate-spin text-indigo-500" />
              Saving…
            </div>
          ) : (
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => onStatusChange(item.item_id, "not_started")}
                className={`status-pill ${
                  item.status === "not_started" ? "status-pill-not-started" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <Circle size={12} />
                Not Started
              </button>
              <button
                type="button"
                onClick={() => onStatusChange(item.item_id, "in_progress")}
                className={`status-pill ${
                  item.status === "in_progress" ? "status-pill-in-progress" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <Clock size={12} />
                In Progress
              </button>
              <button
                type="button"
                onClick={() => onStatusChange(item.item_id, "completed")}
                className={`status-pill ${
                  item.status === "completed" ? "status-pill-completed" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <CheckCircle2 size={12} />
                Completed
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function RoadmapSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Hero skeleton */}
      <div className="h-48 rounded-2xl bg-slate-200/80" />
      {/* 4 Metric cards skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-28 rounded-2xl bg-slate-200/80" />
        <div className="h-28 rounded-2xl bg-slate-200/80" />
        <div className="h-28 rounded-2xl bg-slate-200/80" />
        <div className="h-28 rounded-2xl bg-slate-200/80" />
      </div>
      {/* Tabs skeleton */}
      <div className="h-10 w-80 rounded-xl bg-slate-200/80" />
      {/* Stage group skeleton */}
      <div className="space-y-3">
        <div className="h-24 rounded-2xl bg-slate-200/80" />
        <div className="h-24 rounded-2xl bg-slate-200/80" />
        <div className="h-24 rounded-2xl bg-slate-200/80" />
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f7fb]">
      <div className="text-center">
        <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-600" />
        <p className="mt-4 text-sm text-slate-500">Opening your workspace…</p>
      </div>
    </div>
  );
}
