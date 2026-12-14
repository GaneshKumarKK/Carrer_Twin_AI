/**
 * Phase 8G — Module L: Determinism & Latency Benchmarking
 *
 * Evaluates:
 * 1. Determinism Invariant:
 *    - 10 consecutive runs with fixed inputs across all core engines
 *    - Career Matching, Roadmap Generation, Effort Estimator, Study Planner, Progress Intelligence, Resource Resolver
 *    - Verifies 0 variance / bit-identical JSON serialization
 * 2. Latency Benchmarks (Cold vs Warm execution across 50 iterations):
 *    - Cold start latency (ms)
 *    - Warm Mean, Median (P50), P95, Min, Max (ms)
 *    - Benchmarked engines:
 *      a. Career Matching
 *      b. Roadmap Generation
 *      c. Learning Effort Estimator (53 skills)
 *      d. Study Planner & Scheduler
 *      e. Progress Intelligence
 *      f. Learning Resource Resolver (53 skills)
 *      g. Combined Full Pipeline
 */

import { performance } from "node:perf_hooks";
import { getCareer, listCareers } from "../../server/knowledge";
import { getCareerMatch } from "../../server/careerMatching";
import { generateRoadmap } from "../../server/roadmap";
import { estimateSkillEffort, estimateRoadmapEffort } from "../../server/effortEstimator";
import { generateStudyPlan } from "../../server/studyPlanner";
import { calculateProgressIntelligence } from "../../server/progressIntelligence";
import { getResourcesForSkill, loadResourceCatalog } from "../../server/learningResources";

export interface LatencyMetric {
  engine: string;
  cold_ms: number;
  warm_mean_ms: number;
  warm_p50_ms: number;
  warm_p95_ms: number;
  warm_min_ms: number;
  warm_max_ms: number;
  iterations: number;
}

export interface EngineDeterminism {
  engine: string;
  runs_tested: number;
  identical_rate: number;
  deterministic: boolean;
}

export interface DeterminismPerfEvalResult {
  status: "PASS" | "FAIL";
  all_engines_deterministic: boolean;
  determinism_results: EngineDeterminism[];
  latency_benchmarks: LatencyMetric[];
}

function computePercentile(numbers: number[], p: number): number {
  if (numbers.length === 0) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return Math.round(sorted[Math.max(0, Math.min(index, sorted.length - 1))] * 100) / 100;
}

export function evaluateDeterminismAndPerf(): DeterminismPerfEvalResult {
  const careerId = "ai_engineer";
  const career = getCareer(careerId)!;
  const studentSkills = ["Python", "Git", "SQL"];
  const iterations = 50;

  // ----------------------------------------------------
  // 1. DETERMINISM VERIFICATION (10 RUNS)
  // ----------------------------------------------------
  const determinismResults: EngineDeterminism[] = [];

  // A. Matching
  const matchBase = JSON.stringify(getCareerMatch(careerId, studentSkills));
  let matchOk = true;
  for (let i = 0; i < 10; i++) {
    if (JSON.stringify(getCareerMatch(careerId, studentSkills)) !== matchBase) matchOk = false;
  }
  determinismResults.push({
    engine: "Career Matching",
    runs_tested: 10,
    identical_rate: matchOk ? 1.0 : 0.0,
    deterministic: matchOk,
  });

  // B. Roadmap
  const rmBase = JSON.stringify(generateRoadmap(careerId, studentSkills));
  let rmOk = true;
  for (let i = 0; i < 10; i++) {
    if (JSON.stringify(generateRoadmap(careerId, studentSkills)) !== rmBase) rmOk = false;
  }
  determinismResults.push({
    engine: "Roadmap Generation",
    runs_tested: 10,
    identical_rate: rmOk ? 1.0 : 0.0,
    deterministic: rmOk,
  });

  // C. Effort
  const roadmap = generateRoadmap(careerId, studentSkills)!;
  const effBase = JSON.stringify(estimateRoadmapEffort(roadmap.items, studentSkills));
  let effOk = true;
  for (let i = 0; i < 10; i++) {
    if (JSON.stringify(estimateRoadmapEffort(roadmap.items, studentSkills)) !== effBase) effOk = false;
  }
  determinismResults.push({
    engine: "Effort Estimator",
    runs_tested: 10,
    identical_rate: effOk ? 1.0 : 0.0,
    deterministic: effOk,
  });

  // D. Study Planner (omit generated_at metadata timestamp to test algorithmic determinism)
  const effortEstimates = estimateRoadmapEffort(roadmap.items, studentSkills);
  const stripTimestamp = (p: any) => {
    const { generated_at, ...rest } = p;
    return JSON.stringify(rest);
  };
  const planBase = stripTimestamp(generateStudyPlan(careerId, roadmap.items, effortEstimates, 20));
  let planOk = true;
  for (let i = 0; i < 10; i++) {
    if (stripTimestamp(generateStudyPlan(careerId, roadmap.items, effortEstimates, 20)) !== planBase) planOk = false;
  }
  determinismResults.push({
    engine: "Study Planner",
    runs_tested: 10,
    identical_rate: planOk ? 1.0 : 0.0,
    deterministic: planOk,
  });

  // E. Progress Intelligence
  const studyPlan = generateStudyPlan(careerId, roadmap.items, effortEstimates, 20);
  const progBase = JSON.stringify(
    calculateProgressIntelligence({
      career,
      studentSkills,
      roadmapItems: roadmap.items,
      effortEstimates,
      studyPlan,
      weeklyHours: 20,
    })
  );
  let progOk = true;
  for (let i = 0; i < 10; i++) {
    const r = JSON.stringify(
      calculateProgressIntelligence({
        career,
        studentSkills,
        roadmapItems: roadmap.items,
        effortEstimates,
        studyPlan,
        weeklyHours: 20,
      })
    );
    if (r !== progBase) progOk = false;
  }
  determinismResults.push({
    engine: "Progress Intelligence",
    runs_tested: 10,
    identical_rate: progOk ? 1.0 : 0.0,
    deterministic: progOk,
  });

  // F. Resource Resolver
  const resBase = JSON.stringify(roadmap.items.map(i => getResourcesForSkill(i.skill_name)));
  let resOk = true;
  for (let i = 0; i < 10; i++) {
    const r = JSON.stringify(roadmap.items.map(i => getResourcesForSkill(i.skill_name)));
    if (r !== resBase) resOk = false;
  }
  determinismResults.push({
    engine: "Resource Resolver",
    runs_tested: 10,
    identical_rate: resOk ? 1.0 : 0.0,
    deterministic: resOk,
  });

  // ----------------------------------------------------
  // 2. LATENCY BENCHMARKING (COLD + 50 WARM ITERATIONS)
  // ----------------------------------------------------
  const benchmarkEngine = (name: string, fn: () => void): LatencyMetric => {
    // Cold run
    const coldStart = performance.now();
    fn();
    const coldMs = Math.round((performance.now() - coldStart) * 100) / 100;

    // Warm runs
    const warmTimes: number[] = [];
    for (let i = 0; i < iterations; i++) {
      const t0 = performance.now();
      fn();
      warmTimes.push(performance.now() - t0);
    }

    const mean = Math.round((warmTimes.reduce((a, b) => a + b, 0) / warmTimes.length) * 100) / 100;
    const p50 = computePercentile(warmTimes, 50);
    const p95 = computePercentile(warmTimes, 95);
    const min = Math.round(Math.min(...warmTimes) * 100) / 100;
    const max = Math.round(Math.max(...warmTimes) * 100) / 100;

    return {
      engine: name,
      cold_ms: coldMs,
      warm_mean_ms: mean,
      warm_p50_ms: p50,
      warm_p95_ms: p95,
      warm_min_ms: min,
      warm_max_ms: max,
      iterations,
    };
  };

  const latencyMetrics: LatencyMetric[] = [
    benchmarkEngine("Career Matching", () => {
      getCareerMatch(careerId, studentSkills);
    }),
    benchmarkEngine("Roadmap Generation", () => {
      generateRoadmap(careerId, studentSkills);
    }),
    benchmarkEngine("Effort Estimator (Roadmap)", () => {
      estimateRoadmapEffort(roadmap.items, studentSkills);
    }),
    benchmarkEngine("Study Planner (Scheduler)", () => {
      generateStudyPlan(careerId, roadmap.items, effortEstimates, 20);
    }),
    benchmarkEngine("Progress Intelligence", () => {
      calculateProgressIntelligence({
        career,
        studentSkills,
        roadmapItems: roadmap.items,
        effortEstimates,
        studyPlan,
        weeklyHours: 20,
      });
    }),
    benchmarkEngine("Resource Resolver (Roadmap Items)", () => {
      for (const item of roadmap.items) {
        getResourcesForSkill(item.skill_name);
      }
    }),
    benchmarkEngine("Full Combined Pipeline", () => {
      const m = getCareerMatch(careerId, studentSkills);
      const rm = generateRoadmap(careerId, studentSkills)!;
      const eff = estimateRoadmapEffort(rm.items, studentSkills);
      const sp = generateStudyPlan(careerId, rm.items, eff, 20);
      const prog = calculateProgressIntelligence({
        career,
        studentSkills,
        roadmapItems: rm.items,
        effortEstimates: eff,
        studyPlan: sp,
        weeklyHours: 20,
      });
      const res = rm.items.map(i => getResourcesForSkill(i.skill_name));
    }),
  ];

  const allDeterministic = determinismResults.every(d => d.deterministic);

  return {
    status: allDeterministic ? "PASS" : "FAIL",
    all_engines_deterministic: allDeterministic,
    determinism_results: determinismResults,
    latency_benchmarks: latencyMetrics,
  };
}

// Direct execution
if (process.argv[1]?.includes("eval_determinism_perf")) {
  const result = evaluateDeterminismAndPerf();
  console.log(JSON.stringify(result, null, 2));
}
