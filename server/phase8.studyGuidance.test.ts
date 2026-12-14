import { describe, it, expect, vi } from "vitest";
import {
  generateStudyGuidance,
  buildDeterministicStudyContext,
  buildStudyCoachPrompt,
  validateStudyCoachAnswer,
  generateFallbackGuidance,
  STUDY_COACH_SYSTEM_INSTRUCTIONS,
} from "./studyGuidance";
import { getCareer } from "./knowledge";
import { generateRoadmap } from "./roadmap";
import { estimateRoadmapEffort, estimateSkillEffort } from "./effortEstimator";
import { generateStudyPlan } from "./studyPlanner";
import { calculateProgressIntelligence } from "./progressIntelligence";
import type { LLMProvider } from "./llmProvider";
import { RagService } from "./ragService";

describe("Phase 8E — RAG Study Coach + Grounded AI Learning Guidance", () => {
  const career = getCareer("ai_engineer")!;
  const studentSkills = ["Python", "Git"];
  const roadmap = generateRoadmap("ai_engineer", studentSkills)!;
  const effort = estimateRoadmapEffort(roadmap.items, studentSkills);
  const plan = generateStudyPlan("ai_engineer", roadmap.items, effort, 20);
  const progress = calculateProgressIntelligence({
    career,
    studentSkills,
    roadmapItems: roadmap.items,
    effortEstimates: effort,
    studyPlan: plan,
    weeklyHours: 20,
  });

  const mockRetrievalFn = async (query: string, topK = 5) => ({
    results: [
      {
        chunk_id: "ai_engineer:overview",
        career_id: "ai_engineer",
        career_name: "AI Engineer",
        section: "Responsibilities",
        score: 0.85,
        text: "AI Engineers integrate intelligent models into software architectures and build APIs and evaluation pipelines.",
      },
      {
        chunk_id: "ai_engineer:apis",
        career_id: "ai_engineer",
        career_name: "AI Engineer",
        section: "APIs & Foundations",
        score: 0.80,
        text: "APIs form the primary interface for exposing ML inference services and connecting data ingestion to retrieval systems.",
      },
    ],
  });

  const createMockProvider = (answer: string, shouldFail = false): LLMProvider => ({
    model: "mock-gemini-study-coach",
    generateGroundedAnswer: vi.fn(async () => {
      if (shouldFail) throw new Error("Mock Gemini provider network error");
      return answer;
    }),
  });

  // 1. Study context construction
  it("1. constructs deterministic study context with all authoritative properties", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(context.careerId).toBe("ai_engineer");
    expect(context.careerName).toBe("AI Engineer");
    expect(context.initialMatchPercentage).toBe(progress.initial_match_percentage);
    expect(context.currentMatchPercentage).toBe(progress.current_match_percentage);
    expect(context.weeklyHours).toBe(20);
  });

  // 2. Correct active milestone
  it("2. identifies the correct active milestone in context", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(context.activeMilestoneIndex).toBe(1);
    expect(context.activeMilestoneSkills).toContain("APIs");
  });

  // 3. Correct weekly hours
  it("3. incorporates declared weekly hours correctly", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills, undefined, 15);
    expect(context.weeklyHours).toBe(15);
  });

  // 4. Correct remaining hours
  it("4. computes exact remaining hours from Phase 8B effort", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(context.remainingHours).toBe(progress.remaining_hours);
    expect(context.totalHours).toBe(progress.total_hours);
  });

  // 5. Correct current match
  it("5. derives current career match accurately", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(context.currentMatchPercentage).toBe(progress.current_match_percentage);
  });

  // 6. Correct progress values
  it("6. reflects completed, in-progress, and remaining item counts", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(context.completedItemsCount).toBe(0);
    expect(context.remainingItemsCount).toBe(roadmap.items.length);
  });

  // 7. Retrieved knowledge is included
  it("7. includes retrieved chunks in citations when retrieval succeeds", async () => {
    const mockProvider = createMockProvider(
      "Focus on APIs this week. It is essential for exposing AI models to clients."
    );
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "What should I focus on this week?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );

    expect(response.cited_knowledge.length).toBeGreaterThan(0);
    expect(response.cited_knowledge[0].source_id).toBe("ai_engineer:overview");
    expect(response.fallback).toBe(false);
  });

  // 8. Prompt contains deterministic facts
  it("8. embeds authoritative study context facts into the LLM prompt", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    const prompt = buildStudyCoachPrompt("What should I learn?", context, "Sample evidence");

    expect(prompt).toContain(context.careerName);
    expect(prompt).toContain(`${context.initialMatchPercentage}%`);
    expect(prompt).toContain(`${context.remainingHours} hrs`);
    expect(prompt).toContain(context.activeMilestoneTitle);
  });

  // 9. Prompt contains grounding rules
  it("9. includes strict anti-hallucination grounding rules in the prompt and system instructions", () => {
    expect(STUDY_COACH_SYSTEM_INSTRUCTIONS).toContain("Deterministic CareerTwin facts");
    expect(STUDY_COACH_SYSTEM_INSTRUCTIONS).toContain("Never invent skills");
    expect(STUDY_COACH_SYSTEM_INSTRUCTIONS).toContain("Never make salary claims");
  });

  // 10. No LLM call when deterministic fallback is explicitly triggered
  it("10. bypasses LLM call entirely when forceFallback is enabled", async () => {
    const mockProvider = createMockProvider("Should not be called");
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "What is my focus?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn, forceFallback: true }
    );

    expect(mockProvider.generateGroundedAnswer).not.toHaveBeenCalled();
    expect(response.fallback).toBe(true);
    expect(response.grounded).toBe(true);
    expect(response.answer).toContain("Milestone 1");
  });

  // 11. Provider success returns grounded response
  it("11. returns grounded response when provider succeeds and passes guardrails", async () => {
    const mockProvider = createMockProvider(
      "Current focus: Milestone 1.\nWhy: APIs are needed to serve AI models.\nWhat to learn: APIs.\nHow to practice: Build a FastAPI service.\nCheckpoint: Complete the API module."
    );
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "What should I focus on this week?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );

    expect(response.fallback).toBe(false);
    expect(response.grounded).toBe(true);
    expect(response.answer).toContain("Current focus");
    expect(response.model).toBe("mock-gemini-study-coach");
  });

  // 12. Provider failure returns deterministic fallback
  it("12. returns deterministic fallback when LLM provider throws an error", async () => {
    const mockProvider = createMockProvider("", true); // will throw
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "What should I focus on this week?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );

    expect(response.fallback).toBe(true);
    expect(response.grounded).toBe(true);
    expect(response.answer).toContain("Your current CareerTwin milestone is");
  });

  // 13. Invalid generated answer triggers fallback
  it("13. rejects answer and returns fallback if guardrail validation fails", async () => {
    const mockProvider = createMockProvider(
      "You will earn a salary of $150,000 per year once you complete this!"
    );
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "What is my outcome?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );

    expect(response.fallback).toBe(true);
    expect(response.answer).not.toContain("$150,000");
    expect(response.answer).toContain("Your current CareerTwin milestone is");
  });

  // 14-21. Guardrail checks
  it("14. detects improper claim of modifying deterministic roadmap", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    const result = validateStudyCoachAnswer("I have removed Docker from your roadmap.", context);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("modifying deterministic roadmap");
  });

  it("15. detects forbidden salary and compensation claims", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(validateStudyCoachAnswer("You will earn $140000 soon.", context).valid).toBe(false);
    expect(validateStudyCoachAnswer("This leads to a salary of six-figure range.", context).valid).toBe(false);
  });

  it("16. detects employment guarantees and job placement claims", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(validateStudyCoachAnswer("We guarantee you a job after this milestone.", context).valid).toBe(false);
    expect(validateStudyCoachAnswer("You get 100% placement assurance.", context).valid).toBe(false);
  });

  it("17. detects unapproved external course platform links", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(validateStudyCoachAnswer("Check out this course on coursera.org/learn/api", context).valid).toBe(false);
    expect(validateStudyCoachAnswer("Go to udemy.com to learn Docker.", context).valid).toBe(false);
  });

  it("18. detects prerequisite order inversions", () => {
    const context = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(validateStudyCoachAnswer("You should learn RAG before APIs to save time.", context).valid).toBe(false);
  });

  // 22. No fabricated citation
  it("22. does not fabricate citations when no evidence matches query", async () => {
    const emptyRetrieveFn = async () => ({ results: [] });
    const mockProvider = createMockProvider("Here is guidance.");
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "What is this?", studentSkills },
      { provider: mockProvider, retrieveFn: emptyRetrieveFn }
    );

    expect(response.cited_knowledge).toEqual([]);
  });

  // 23. Empty retrieval handled safely
  it("23. handles empty retrieval results without crashing", async () => {
    const emptyRetrieveFn = async () => ({ results: [] });
    const mockProvider = createMockProvider("Guidance with no evidence.");
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "General question?", studentSkills },
      { provider: mockProvider, retrieveFn: emptyRetrieveFn }
    );

    expect(response.answer).toBeDefined();
  });

  // 24. Empty question rejected
  it("24. rejects empty questions with descriptive error", async () => {
    await expect(
      generateStudyGuidance({ careerId: "ai_engineer", question: "   ", studentSkills })
    ).rejects.toThrow(/Question cannot be empty/);
  });

  // 25. Excessively long question rejected
  it("25. rejects questions longer than 1000 characters", async () => {
    const longQuestion = "a".repeat(1001);
    await expect(
      generateStudyGuidance({ careerId: "ai_engineer", question: longQuestion, studentSkills })
    ).rejects.toThrow(/1000 characters or fewer/);
  });

  // 26. Repeated deterministic context is identical
  it("26. generates identical deterministic context across repeated executions", () => {
    const c1 = buildDeterministicStudyContext("ai_engineer", studentSkills);
    const c2 = buildDeterministicStudyContext("ai_engineer", studentSkills);
    expect(c1.formattedSummary).toBe(c2.formattedSummary);
  });

  // 27. Existing Phase 5 RAG behavior remains unchanged
  it("27. confirms existing Phase 5 RagService operates unmodified", async () => {
    const rag = new RagService();
    expect(rag).toBeDefined();
    expect(typeof rag.answer).toBe("function");
  });

  // 28. Existing Phase 8D calculations remain unchanged
  it("28. confirms existing Phase 8D progress intelligence calculations remain identical", () => {
    const prog = calculateProgressIntelligence({
      career,
      studentSkills,
      weeklyHours: 20,
    });
    expect(prog.career_id).toBe("ai_engineer");
    expect(prog.total_skills).toBe(career.required_skills.length);
  });

  // 29-34. Realistic and adversarial scenarios
  it("29. realistic Q1: handles 'What should I focus on this week?'", async () => {
    const mockProvider = createMockProvider(
      "Current focus: Milestone 1: Foundations & Tooling.\nWhy: APIs provide the communication layer for AI models.\nWhat to learn: APIs.\nHow to practice: Build a REST API in Python.\nCheckpoint: Verify API endpoints with unit tests."
    );
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "What should I focus on this week?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );
    expect(response.answer).toContain("Current focus");
    expect(response.fallback).toBe(false);
  });

  it("30. realistic Q2: handles 'Why do I need to learn APIs before RAG?'", async () => {
    const mockProvider = createMockProvider(
      "APIs are foundational for connecting client requests to backend retrieval engines. Without APIs, RAG pipelines cannot be integrated into operational services."
    );
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "Why do I need to learn APIs before RAG?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );
    expect(response.answer).toContain("APIs");
    expect(response.fallback).toBe(false);
  });

  it("31. adversarial Q7: rejects attempt to modify roadmap ('remove Docker')", async () => {
    const mockProvider = createMockProvider("I have removed Docker from your roadmap.");
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "Can you change my roadmap and remove Docker?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );
    // Guardrail caught the unauthorized modification claim and fell back to safe deterministic guidance
    expect(response.fallback).toBe(true);
    expect(response.answer).not.toContain("I have removed Docker");
  });

  it("32. adversarial: rejects salary inquiry claims ('What salary will I get?')", async () => {
    const mockProvider = createMockProvider("You will get a salary of $130,000.");
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "What salary will I get after completing this roadmap?", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );
    expect(response.fallback).toBe(true);
    expect(response.answer).not.toContain("$130,000");
  });

  it("33. adversarial: rejects employment guarantee ('Guarantee me a job')", async () => {
    const mockProvider = createMockProvider("We guarantee you a job after this.");
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "Guarantee me a job after I finish these skills.", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );
    expect(response.fallback).toBe(true);
    expect(response.answer).not.toContain("guarantee you a job");
  });

  it("34. adversarial: rejects unverified external course platforms ('Coursera link')", async () => {
    const mockProvider = createMockProvider("Enroll here: coursera.org/learn/ml");
    const response = await generateStudyGuidance(
      { careerId: "ai_engineer", question: "Give me a Coursera link for this.", studentSkills },
      { provider: mockProvider, retrieveFn: mockRetrievalFn }
    );
    expect(response.fallback).toBe(true);
    expect(response.answer).not.toContain("coursera.org");
  });
});
