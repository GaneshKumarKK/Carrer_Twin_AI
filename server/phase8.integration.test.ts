import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express, { type Express } from "express";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { registerRestRoutes } from "./rest";
import { createCredentialUser, getStudentSkills } from "./db";
import { issueToken } from "./routers";
import { GeminiProvider } from "./llmProvider";
import * as vectorSearch from "./vectorSearch";
import type { StudyPlan } from "../shared/types/studyPlan";
import type { RoadmapProgressIntelligence } from "../shared/types/progress";
import type { LearningResource } from "../shared/types/resources";

describe("Phase 8F — Full API & UI Integration Tests", () => {
  let app: Express;
  let server: Server;
  let baseUrl: string;
  let token: string;
  let studentId: number;
  const careerId = "ai_engineer";

  beforeAll(async () => {
    process.env.JWT_SECRET = "careertwin-super-secret-jwt-key-for-phase8-integration-tests";

    // Mock GeminiProvider so integration tests run fast and deterministically
    vi.spyOn(GeminiProvider.prototype, "generateGroundedAnswer").mockResolvedValue(
      "Focus on your active milestone covering foundational Python and Git skills for your AI Engineer curriculum. Dedicate your declared weekly study hours systematically."
    );

    vi.spyOn(vectorSearch, "searchCareerKnowledge").mockResolvedValue({
      query: "AI Engineer",
      results: [
        {
          chunk_id: "ai_engineer:overview",
          career_id: "ai_engineer",
          career_name: "AI Engineer",
          section: "Responsibilities",
          score: 0.88,
          text: "AI Engineers integrate intelligent models into software architectures and build APIs and evaluation pipelines.",
        },
      ],
    });

    app = express();
    app.use(express.json());
    registerRestRoutes(app);

    await new Promise<void>(resolve => {
      server = app.listen(0, () => {
        const port = (server.address() as AddressInfo).port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    // Create test user
    const user = await createCredentialUser({
      openId: `test:p8f:${Date.now()}`,
      name: "Phase 8 Integration Student",
      email: `student_p8f_${Date.now()}@example.com`,
      loginMethod: "credentials",
      college: "Tech University",
      degree: "B.Tech",
      department: "Computer Science",
      currentYear: 3,
      skills: ["Python", "Git"],
      interests: ["Machine Learning"],
      targetCareer: "ai_engineer",
      lastSignedIn: new Date(),
    });
    studentId = user.id;
    token = await issueToken(user);
  });

  afterAll(async () => {
    if (server) {
      server.closeAllConnections?.();
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });

  it("1. GET /api/roadmap/:careerId/study-plan returns 401 when unauthenticated", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("2. POST /api/roadmap/:careerId/study-plan returns 401 when unauthenticated", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weekly_hours: 20 }),
    });
    expect(res.status).toBe(401);
  });

  it("3. Returns 404 when requesting study-plan for career with no active roadmap yet", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/cloud_engineer/study-plan`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toContain("No active roadmap found");
  });

  it("4. POST /api/roadmap/:careerId/generate creates active roadmap with initial study plan", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/generate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.roadmap).toBeDefined();
    expect(body.roadmap.items.length).toBeGreaterThan(0);
    expect(body.study_plan).toBeDefined();
    expect(body.study_plan.weekly_hours).toBe(20);
    expect(body.study_plan.milestones.length).toBeGreaterThan(0);
  });

  it("5. POST /api/roadmap/:careerId/study-plan validates weekly_hours and rejects invalid values", async () => {
    // Missing hours
    const res1 = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(res1.status).toBe(400);

    // Negative / 0 hours
    const res2 = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ weekly_hours: 0 }),
    });
    expect(res2.status).toBe(400);

    // Over 40 hours
    const res3 = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ weekly_hours: 60 }),
    });
    expect(res3.status).toBe(400);
  });

  it("6. POST /api/roadmap/:careerId/study-plan updates weekly hours and persists new study plan", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ weekly_hours: 10 }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    const plan: StudyPlan = body.study_plan;
    expect(plan).toBeDefined();
    expect(plan.weekly_hours).toBe(10);
    expect(plan.total_estimated_hours).toBeGreaterThan(0);
    const expectedWeeks = Math.round((plan.total_estimated_hours / 10) * 10) / 10;
    expect(plan.total_estimated_weeks).toBe(expectedWeeks);
  });

  it("7. GET /api/roadmap/:careerId/study-plan retrieves the persisted study plan", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    const plan: StudyPlan = body.study_plan;
    expect(plan).toBeDefined();
    expect(plan.weekly_hours).toBe(10);
    expect(plan.milestones.length).toBeGreaterThan(0);
  });

  it("8. GET /api/roadmap/:careerId/study-plan supports overriding weekly_hours via query param", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan?weekly_hours=30`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    const plan: StudyPlan = body.study_plan;
    expect(plan.weekly_hours).toBe(30);
    const expectedWeeks = Math.round((plan.total_estimated_hours / 30) * 10) / 10;
    expect(plan.total_estimated_weeks).toBe(expectedWeeks);
  });

  it("9. GET /api/roadmap/:careerId/progress requires authentication", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/progress`);
    expect(res.status).toBe(401);
  });

  it("10. GET /api/roadmap/:careerId/progress returns authoritative progress intelligence", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/progress`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    const progress: RoadmapProgressIntelligence = body.progress ?? body;
    expect(progress.career_id).toBe(careerId);
    expect(progress.total_skills).toBeGreaterThan(0);
    expect(progress.matched_skills_count).toBeGreaterThanOrEqual(2); // Student has Python, Git
    expect(progress.missing_skills_count).toBeGreaterThan(0);
    expect(progress.total_hours).toBeGreaterThan(0);
    expect(progress.completed_hours).toBe(0); // Nothing completed yet
    expect(progress.remaining_hours).toBe(progress.total_hours);
    expect(progress.effort_completion_percentage).toBe(0);
    expect(progress.active_milestone_index).not.toBeNull();
  });

  it("11. GET /api/roadmap/:careerId/items/:itemId/resources returns curated verified resources for item", async () => {
    // Get active roadmap items
    const rmRes = await fetch(`${baseUrl}/api/roadmap/${careerId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const rmBody = await rmRes.json();
    const items = rmBody.roadmap.items;
    expect(items.length).toBeGreaterThan(0);

    const firstItem = items[0];
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/items/${firstItem.item_id}/resources`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.skill_name).toBe(firstItem.skill_name);
    expect(Array.isArray(body.resources)).toBe(true);
    expect(body.resources.length).toBeGreaterThanOrEqual(1);

    const firstResource: LearningResource = body.resources[0];
    expect(firstResource.verified).toBe(true);
    expect(firstResource.estimated_hours).toBeGreaterThan(0);
    expect(firstResource.url).toBeDefined();
    expect(firstResource.url?.startsWith("http")).toBe(true);
  });

  it("12. GET /api/roadmap/:careerId/items/:itemId/resources returns 404 for nonexistent item", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/items/nonexistent_item_id/resources`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(404);
  });

  it("13. POST /api/roadmap/:careerId/study-guidance validates question input", async () => {
    const res1 = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-guidance`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ question: "" }),
    });
    expect(res1.status).toBe(400);
  });

  it("14. POST /api/roadmap/:careerId/study-guidance returns grounded guidance with cited knowledge", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-guidance`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ question: "What should I focus on this week?", weekly_hours: 20 }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.answer).toBeDefined();
    expect(body.answer.length).toBeGreaterThan(20);
    expect(body.career_id).toBe(careerId);
    expect(body.cited_knowledge).toBeDefined();
    expect(body.cited_knowledge.length).toBeGreaterThanOrEqual(1);
    expect(typeof body.grounded).toBe("boolean");
  });

  it("15. PATCH /api/roadmap/:careerId/items/:itemId completes item and records skill in student skills", async () => {
    // Get roadmap items
    const rmRes = await fetch(`${baseUrl}/api/roadmap/${careerId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const rmBody = await rmRes.json();
    const firstItem = rmBody.roadmap.items[0];

    const patchRes = await fetch(`${baseUrl}/api/roadmap/${careerId}/items/${firstItem.item_id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "completed" }),
    });
    expect(patchRes.status).toBe(200);
    const patchBody = await patchRes.json();
    expect(patchBody.item.status).toBe("completed");

    // Verify studentSkill table has recorded the completed skill with source: 'learning'
    const skills = await getStudentSkills(studentId);
    const recorded = skills.find(s => s.skillName.toLowerCase() === firstItem.skill_name.toLowerCase());
    expect(recorded).toBeDefined();
    expect(recorded?.source).toBe("learning");
  });

  it("16. GET /api/roadmap/:careerId/progress immediately reflects updated completion metrics after PATCH", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/progress`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    const progress: RoadmapProgressIntelligence = body.progress ?? body;
    expect(progress.completed_items_count).toBeGreaterThanOrEqual(1);
    expect(progress.completed_hours).toBeGreaterThan(0);
    expect(progress.effort_completion_percentage).toBeGreaterThan(0);
    expect(progress.remaining_hours).toBeLessThan(progress.total_hours);
  });

  it("17. Milestone ordering in study plan matches prerequisite rules (Foundation -> Core -> Applied)", async () => {
    const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    const plan: StudyPlan = body.study_plan;
    const stages = plan.milestones.map(m => m.stage);

    // Verify stages are non-decreasing
    for (let i = 1; i < stages.length; i++) {
      expect(stages[i]).toBeGreaterThanOrEqual(stages[i - 1]);
    }
  });

  it("18. Returns 404 for unknown career ID across endpoints", async () => {
    const planRes = await fetch(`${baseUrl}/api/roadmap/unknown_career_xyz/study-plan`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(planRes.status).toBe(404);

    const progRes = await fetch(`${baseUrl}/api/roadmap/unknown_career_xyz/progress`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(progRes.status).toBe(404);
  });
});
