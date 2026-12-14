import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { appRouter } from "../server/routers";
import { registerRestRoutes } from "../server/rest";
import { createContext } from "../server/_core/context";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "../server/_core/oauth";
import { registerStorageProxy } from "../server/_core/storageProxy";

interface SmokeStepResult {
  step: number;
  name: string;
  passed: boolean;
  details: string;
}

const results: SmokeStepResult[] = [];

function record(step: number, name: string, passed: boolean, details: string) {
  results.push({ step, name, passed, details });
  console.log(`[Step ${step.toString().padStart(2, "0")}] ${passed ? "✅ PASS" : "❌ FAIL"}: ${name} - ${details}`);
}

async function runLocalhostSmokeTest() {
  console.log("==================================================");
  console.log("CAREERTWIN AI — LOCALHOST 25-STEP E2E SMOKE TEST");
  console.log("==================================================");

  const app = express();
  const server = createServer(app);
  app.use("/api/resume/upload", express.raw({ type: "application/pdf", limit: "5mb" }));
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  registerRestRoutes(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  const testPort = 3099;
  await new Promise<void>((resolve) => server.listen(testPort, () => resolve()));
  const baseUrl = `http://localhost:${testPort}`;

  const timestamp = Date.now();
  const testEmail = `student_${timestamp}@university.edu`;
  const testPassword = "Password123!";
  let authToken = "";
  let studentId = 0;
  const targetCareerId = "software_engineer";
  let roadmapItemId = "";

  try {
    // 1. Health check
    const r1 = await fetch(`${baseUrl}/api/health`);
    const d1 = await r1.json();
    record(1, "GET /api/health", r1.status === 200 && d1.status === "ok", `Status: ${d1.status}, Phase: ${d1.phase}`);

    // 2. Register student
    const r2 = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Alex Rivera",
        email: testEmail,
        password: testPassword,
        confirmPassword: testPassword,
        college: "Apex Institute of Technology",
        degree: "B.Tech",
        department: "Computer Science",
        currentYear: 3,
        skills: ["JavaScript", "HTML", "CSS"],
        interests: ["Web Development", "Cloud Systems"],
      }),
    });
    const d2 = await r2.json();
    authToken = d2.token;
    studentId = d2.user?.id;
    record(2, "POST /api/auth/register", r2.status === 201 && !!authToken, `Registered student ID: ${studentId}`);

    // 3. Login student
    const r3 = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    const d3 = await r3.json();
    record(3, "POST /api/auth/login", r3.status === 200 && !!d3.token, `Authenticated token issued`);

    const authHeaders = {
      "Authorization": `Bearer ${authToken}`,
      "Content-Type": "application/json",
    };

    // 4. Verify student profile
    const r4 = await fetch(`${baseUrl}/api/students/me`, { headers: authHeaders });
    const d4 = await r4.json();
    record(4, "GET /api/students/me", r4.status === 200 && d4.email === testEmail, `Retrieved profile: ${d4.fullName}`);

    // 5. Update student profile
    const r5 = await fetch(`${baseUrl}/api/students/me`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        fullName: "Alex Rivera",
        email: testEmail,
        college: "Apex Institute of Technology",
        degree: "B.Tech",
        department: "Computer Science",
        currentYear: 3,
        skills: ["JavaScript", "HTML", "CSS", "Git"],
        interests: ["Web Development", "Cloud Systems"],
        targetCareer: targetCareerId,
      }),
    });
    const d5 = await r5.json();
    record(5, "PUT /api/students/me", r5.status === 200 && d5.targetCareer === targetCareerId, `Updated target career: ${d5.targetCareer}`);

    // 6. List knowledge base careers
    const r6 = await fetch(`${baseUrl}/api/careers`, { headers: authHeaders });
    const d6 = await r6.json();
    record(6, "GET /api/careers", r6.status === 200 && d6.careers?.length === 8, `Loaded ${d6.careers?.length} canonical careers`);

    // 7. Get specific career skills
    const r7 = await fetch(`${baseUrl}/api/careers/${targetCareerId}/skills`, { headers: authHeaders });
    const d7 = await r7.json();
    record(7, `GET /api/careers/${targetCareerId}/skills`, r7.status === 200 && Array.isArray(d7.required_skills), `Required skills: ${d7.required_skills?.length}`);

    // 8. List canonical taxonomy skills
    const r8 = await fetch(`${baseUrl}/api/skills`, { headers: authHeaders });
    const d8 = await r8.json();
    record(8, "GET /api/skills", r8.status === 200 && d8.skills?.length === 53, `Verified ${d8.skills?.length} taxonomy skills`);

    // 9. Career matching evaluation
    const r9 = await fetch(`${baseUrl}/api/career-intelligence/matches`, { headers: authHeaders });
    const d9 = await r9.json();
    const topMatch = d9.results?.[0];
    record(9, "GET /api/career-intelligence/matches", r9.status === 200 && d9.results?.length === 8, `Top matched: ${topMatch?.career_name} (${topMatch?.match_percentage}%)`);

    // 10. Specific career match explanation
    const r10 = await fetch(`${baseUrl}/api/career-intelligence/matches/${targetCareerId}`, { headers: authHeaders });
    const d10 = await r10.json();
    record(10, `GET /api/career-intelligence/matches/${targetCareerId}`, r10.status === 200 && !!d10.match && !!d10.explanation, `Match: ${d10.match?.career_name} - ${d10.explanation?.summary}`);

    // 11. Generate personalized roadmap
    const r11 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/generate`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ weekly_hours: 15 }),
    });
    const d11 = await r11.json();
    const items = d11.roadmap?.items ?? [];
    if (items.length > 0) {
      roadmapItemId = items[0].item_id;
    }
    record(11, `POST /api/roadmap/${targetCareerId}/generate`, r11.status === 201 && items.length > 0, `Generated ${items.length} roadmap items (First item: ${roadmapItemId})`);

    // 12. Retrieve roadmap items
    const r12 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}`, { headers: authHeaders });
    const d12 = await r12.json();
    record(12, `GET /api/roadmap/${targetCareerId}`, r12.status === 200 && d12.roadmap?.items?.length === items.length, `Retrieved ${d12.roadmap?.items?.length} items`);

    // 13. Verify prerequisite stage progression (Foundation -> Core -> Applied)
    const stages = items.map((i: any) => i.stage);
    let stageValid = true;
    let maxOrder = 0;
    const stageOrder: Record<string, number> = { Foundation: 1, Core: 2, Applied: 3 };
    for (const s of stages) {
      const order = stageOrder[s] || 0;
      if (order < maxOrder) stageValid = false;
      maxOrder = Math.max(maxOrder, order);
    }
    record(13, "Roadmap Prerequisite Ordering", stageValid, `Stages order valid: [${stages.slice(0, 4).join(" -> ")}...]`);

    // 14. POST create/update study plan with availability
    const r14 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/study-plan`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ weekly_hours: 15 }),
    });
    const d14 = await r14.json();
    record(14, `POST /api/roadmap/${targetCareerId}/study-plan`, r14.status === 200 && !!d14.study_plan, `Created plan with ${d14.study_plan?.milestones?.length} milestones`);

    // 15. GET persisted study plan
    const r15 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/study-plan`, { headers: authHeaders });
    const d15 = await r15.json();
    record(15, `GET /api/roadmap/${targetCareerId}/study-plan`, r15.status === 200 && d15.study_plan?.weekly_hours === 15, `Retrieved plan: ${d15.study_plan?.total_estimated_hours} total hours`);

    // 16. GET study plan with weekly hours override query param
    const r16 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/study-plan?weekly_hours=25`, { headers: authHeaders });
    const d16 = await r16.json();
    record(16, "GET study-plan with weekly_hours override", r16.status === 200 && d16.study_plan?.weekly_hours === 25, `Overridden to 25 hrs/wk: ${d16.study_plan?.total_estimated_weeks} weeks`);

    // 17. GET Progress Intelligence
    const r17 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/progress`, { headers: authHeaders });
    const d17 = await r17.json();
    const prog = d17.progress || d17;
    record(17, `GET /api/roadmap/${targetCareerId}/progress`, r17.status === 200 && typeof prog.total_skills === "number", `Total skills: ${prog.total_skills}, Matched: ${prog.matched_skills_count}, Missing: ${prog.missing_skills_count}`);

    // 18. Verify initial progress state
    const initialValid = prog.completed_items_count === 0 && prog.completed_hours === 0 && prog.effort_completion_percentage === 0;
    record(18, "Initial Progress Verification", initialValid, `Completed items: ${prog.completed_items_count}, Remaining: ${prog.remaining_hours} hrs, 0% complete`);

    // 19. GET Curated Learning Resources for first item
    const r19 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/items/${roadmapItemId}/resources`, { headers: authHeaders });
    const d19 = await r19.json();
    record(19, `GET /api/roadmap/${targetCareerId}/items/:id/resources`, r19.status === 200 && d19.resources?.length > 0, `Found ${d19.resources?.length} curated resources for ${d19.skill_name}`);

    // 20. Verify Resource Catalog Determinism & Quality
    const resSample = d19.resources?.[0];
    const isQualityResource = resSample && !!resSample.title && !!resSample.url && !!resSample.provider && !!resSample.type;
    record(20, "Curated Resources Determinism", isQualityResource, `Verified: [${resSample?.type}] ${resSample?.title} (${resSample?.provider})`);

    // 21. POST Study Coach guidance
    const r21 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/study-guidance`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ question: "What should I focus on first for this roadmap?" }),
    });
    const d21 = await r21.json();
    record(21, `POST /api/roadmap/${targetCareerId}/study-guidance`, r21.status === 200 && !!d21.answer, `Coach answered (cited knowledge: ${d21.cited_knowledge?.length ?? 0})`);

    // 22. Verify Grounded RAG Guidance Structure
    const hasGroundedGuidance = !!d21.answer && typeof d21.answer === "string" && d21.grounded === true && d21.career_id === targetCareerId;
    record(22, "Grounded Guidance Quality", hasGroundedGuidance, `Grounded: ${d21.grounded}, Model: ${d21.model}, Fallback: ${d21.fallback}`);

    // 23. PATCH complete roadmap item
    const r23 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/items/${roadmapItemId}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "completed" }),
    });
    const d23 = await r23.json();
    record(23, `PATCH /api/roadmap/${targetCareerId}/items/:id`, r23.status === 200 && d23.item?.status === "completed", `Marked item completed: ${d23.item?.skill_name}`);

    // 24. GET updated progress intelligence
    const r24 = await fetch(`${baseUrl}/api/roadmap/${targetCareerId}/progress`, { headers: authHeaders });
    const d24 = await r24.json();
    const updatedProgress = d24.progress || d24;
    const progressUpdated = updatedProgress.completed_items_count === 1 && updatedProgress.completed_hours > 0 && updatedProgress.effort_completion_percentage > 0;
    record(24, "Progress Recalculation Check", progressUpdated, `Completed: ${updatedProgress.completed_items_count}, Done: ${updatedProgress.completed_hours} hrs, Completion: ${updatedProgress.effort_completion_percentage}%`);

    // 25. GET student active roadmaps list
    const r25 = await fetch(`${baseUrl}/api/roadmaps`, { headers: authHeaders });
    const d25 = await r25.json();
    record(25, "GET /api/roadmaps", r25.status === 200 && d25.roadmaps?.length >= 1, `Active student roadmaps: ${d25.roadmaps?.length}`);

  } finally {
    server.close();
  }

  console.log("==================================================");
  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  console.log(`SUMMARY: ${passed}/${total} STEPS PASSED (${Math.round((passed / total) * 100)}%)`);
  console.log("==================================================");

  if (passed !== 25) {
    process.exit(1);
  }
}

runLocalhostSmokeTest().catch((err) => {
  console.error("Smoke test failed with error:", err);
  process.exit(1);
});
