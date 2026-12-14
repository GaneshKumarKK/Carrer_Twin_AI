import type { Express, Request, Response } from "express";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { appRouter } from "./routers";
import { createContext } from "./_core/context";
import { storagePut } from "./storage";
import { addStudentSkill, createResume, createRoadmap, deleteResumeForStudent, deleteStudentSkill, getActiveRoadmapsForStudent, getResumeByStudentId, getRoadmapByStudentAndCareer, getStudentSkill, getStudentSkills, getUserById, updateResume, updateRoadmap, updateUserProfile } from "./db";
import { processResumeBuffer, readPrivateResumeBytes, ResumeProcessingError } from "./resumeProcessor";
import { getCareer, getCareerSkills, listCareers, listSkills } from "./knowledge";
import { searchCareerKnowledge } from "./vectorSearch";
import { ragService, RagError } from "./ragService";
import { getCareerMatch, matchCareers, normalizeStudentSkills } from "./careerMatching";
import { explainCareerMatch } from "./careerExplanation";
import { calculateSkillGap, generateRoadmap, updateRoadmapItemStatus, type GeneratedRoadmap, type RoadmapItem, type RoadmapStatus } from "./roadmap";
import { explainRoadmap } from "./roadmapExplanation";
import { getResourcesForSkill } from "./learningResources";
import { generateStudyGuidance } from "./studyGuidance";
import { generateStudyPlan, validateWeeklyHours, type StudyPlan } from "./studyPlanner";
import { calculateProgressIntelligence, type RoadmapProgressIntelligence } from "./progressIntelligence";

import multer from "multer";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_BYTES },
}).fields([
  { name: "file", maxCount: 1 },
  { name: "resume", maxCount: 1 },
]);

function bearerToken(req: Request) { const header = req.header("authorization"); return header?.startsWith("Bearer ") ? header.slice(7) : ""; }
function requestContext(req: Request, res: Response) { return createContext({ req, res, info: {} as CreateExpressContextOptions["info"] }); }
function statusFor(error: unknown) { const code = (error as { code?: string })?.code; if (code === "UNAUTHORIZED") return 401; if (code === "CONFLICT") return 409; if (code === "BAD_REQUEST") return 400; if (error instanceof RagError && error.code === "NO_EVIDENCE") return 422; if (error instanceof RagError && error.code === "RETRIEVAL_ERROR") return 503; if (error instanceof RagError && error.code === "LLM_ERROR") return 502; if (error instanceof ResumeProcessingError) return 422; return 500; }
function sendError(res: Response, error: unknown) { console.error("[API]", error); const message = error instanceof RagError || error instanceof ResumeProcessingError ? error.message : (error as { code?: string })?.code === "BAD_REQUEST" ? (error instanceof Error ? error.message : "Invalid request") : (error as { code?: string })?.code === "UNAUTHORIZED" ? (error instanceof Error ? error.message : "Authentication required") : "Request could not be completed. Please try again."; res.status(statusFor(error)).json({ error: message }); }

async function currentStudentSkills(user: Awaited<ReturnType<typeof getUserById>>) {
  if (!user) return [];
  const rows = await getStudentSkills(user.id);
  const profileSkills = Array.isArray(user.skills) ? user.skills : [];
  return [...profileSkills, ...rows.map(skill => ({ skillName: skill.skillName, source: skill.source, confidence: skill.confidence }))];
}

async function authenticatedStudent(req: Request, res: Response) {
  const token = bearerToken(req);
  if (!token) { const error = new Error("Authentication required"); (error as Error & { code?: string }).code = "UNAUTHORIZED"; throw error; }
  const ctx = await requestContext(req, res);
  const profile = await appRouter.createCaller(ctx).students.me({ token });
  const user = await getUserById(profile.id);
  if (!user) throw new Error("Student account not found");
  return { token, user };
}

function publicResume(resume: NonNullable<Awaited<ReturnType<typeof getResumeByStudentId>>>) {
  return { id: resume.id, originalFilename: resume.originalFilename, fileSize: resume.fileSize, processingStatus: resume.processingStatus, processingError: resume.processingError, uploadedAt: resume.uploadedAt, updatedAt: resume.updatedAt };
}

async function persistDetectedSkills(studentId: number, structuredData: Record<string, unknown>) {
  const detected = Array.isArray(structuredData.skill_details) ? structuredData.skill_details : [];
  const student = await getUserById(studentId);
  if (!student) return;
  for (const item of detected) {
    if (!item || typeof item !== "object") continue;
    const name = String((item as { name?: unknown }).name ?? "").trim();
    const category = String((item as { category?: unknown }).category ?? "Skill").trim();
    if (!name) continue;
    const existing = await getStudentSkill(studentId, name);
    if (!existing) await addStudentSkill({ studentId, skillName: name, skillCategory: category, source: "resume", confidence: 90 });
  }
  const mergedSkills = await getStudentSkills(studentId);
  await updateUserProfile(studentId, { skills: mergedSkills.map(skill => skill.skillName) });
}

async function processStoredResume(studentId: number, resume: NonNullable<Awaited<ReturnType<typeof getResumeByStudentId>>>) {
  await updateResume(resume.id, studentId, { processingStatus: "processing", processingError: null });
  try {
    const bytes = await readPrivateResumeBytes(resume.storageKey);
    const result = await processResumeBuffer(bytes);
    const updated = await updateResume(resume.id, studentId, { extractedText: result.extractedText, structuredData: result.structuredData, processingStatus: "processed", processingError: null });
    await persistDetectedSkills(studentId, result.structuredData);
    return updated;
  } catch (error) {
    const safeMessage = error instanceof ResumeProcessingError ? error.message : "Resume processing failed. Please try again.";
    await updateResume(resume.id, studentId, { processingStatus: "failed", processingError: safeMessage });
    throw new ResumeProcessingError(safeMessage);
  }
}

export function registerRestRoutes(app: Express) {
  app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "careertwin-api", phase: 2 }));

  app.post("/api/auth/register", async (req, res) => { try { const result = await appRouter.createCaller(await requestContext(req, res)).auth.register(req.body); res.status(201).json(result); } catch (error) { sendError(res, error); } });
  app.post("/api/auth/login", async (req, res) => { try { res.json(await appRouter.createCaller(await requestContext(req, res)).auth.login(req.body)); } catch (error) { sendError(res, error); } });
  app.get("/api/students/me", async (req, res) => { try { res.json(await appRouter.createCaller(await requestContext(req, res)).students.me({ token: bearerToken(req) })); } catch (error) { sendError(res, error); } });
  app.put("/api/students/me", async (req, res) => { try { res.json(await appRouter.createCaller(await requestContext(req, res)).students.update({ ...req.body, token: bearerToken(req) })); } catch (error) { sendError(res, error); } });

  app.get("/api/careers", async (req, res) => { try { await authenticatedStudent(req, res); res.json({ careers: listCareers() }); } catch (error) { sendError(res, error); } });
  app.get("/api/careers/:careerId", async (req, res) => { try { await authenticatedStudent(req, res); const career = getCareer(req.params.careerId); if (!career) { res.status(404).json({ error: "Career profile not found." }); return; } res.json({ career }); } catch (error) { sendError(res, error); } });
  app.get("/api/careers/:careerId/skills", async (req, res) => { try { await authenticatedStudent(req, res); const skills = getCareerSkills(req.params.careerId); if (!skills) { res.status(404).json({ error: "Career profile not found." }); return; } res.json(skills); } catch (error) { sendError(res, error); } });
  app.get("/api/skills", async (req, res) => { try { await authenticatedStudent(req, res); res.json({ skills: listSkills() }); } catch (error) { sendError(res, error); } });
  app.post("/api/search/careers", async (req, res) => { try { await authenticatedStudent(req, res); const query = typeof req.body?.query === "string" ? req.body.query : ""; const topK = typeof req.body?.top_k === "number" ? req.body.top_k : 5; res.json(await searchCareerKnowledge(query, topK)); } catch (error) { sendError(res, error); } });
  app.post("/api/rag/chat", async (req, res) => { try { const { user } = await authenticatedStudent(req, res); const question = typeof req.body?.question === "string" ? req.body.question : ""; const topK = typeof req.body?.top_k === "number" ? req.body.top_k : undefined; res.json(await ragService.answer(question, { topK, studentId: user.id })); } catch (error) { sendError(res, error); } });
  app.get("/api/career-intelligence/matches", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const skills = await currentStudentSkills(user);
      const rawLimit = Number(req.query.limit);
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(8, Math.floor(rawLimit)) : undefined;
      res.json({ normalized_skills: normalizeStudentSkills(skills), results: matchCareers(skills, limit), total_careers: 8, returned_careers: limit ?? 8, formula: "matched_required_skills / total_required_skills * 100", thresholds: { strong: 80, good: 60, developing: 40 } });
    } catch (error) { sendError(res, error); }
  });
  app.get("/api/career-intelligence/matches/:careerId", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const skills = await currentStudentSkills(user);
      const match = getCareerMatch(req.params.careerId, skills);
      if (!match) { res.status(404).json({ error: "Career match not found." }); return; }
      const explanation = await explainCareerMatch(match);
      res.json({ match, explanation, normalized_skills: normalizeStudentSkills(skills), formula: "matched_required_skills / total_required_skills * 100", thresholds: { strong: 80, good: 60, developing: 40 } });
    } catch (error) { sendError(res, error); }
  });

  app.post(
    "/api/resume/upload",
    (req, res, next) => {
      uploadMiddleware(req, res, (err) => {
        if (err) {
          if ((err as { code?: string }).code === "LIMIT_FILE_SIZE") {
            res.status(413).json({ error: "Resume files must be 5 MB or smaller." });
            return;
          }
          res.status(400).json({ error: err.message ?? "File upload error" });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      try {
        const { user } = await authenticatedStudent(req, res);

        let body: Buffer | null = null;
        let filename = "resume.pdf";
        let mimetype = "application/pdf";

        const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
        const file = files?.file?.[0] || files?.resume?.[0] || (req as unknown as { file?: Express.Multer.File }).file;

        if (file) {
          body = file.buffer;
          filename = file.originalname;
          mimetype = file.mimetype;
        } else if (Buffer.isBuffer(req.body) && req.body.length > 0) {
          body = req.body;
          filename = String(req.header("x-original-filename") ?? "resume.pdf");
          mimetype = String(req.header("content-type") ?? "application/pdf").toLowerCase();
        }

        if (!body || body.length === 0) {
          res.status(400).json({ error: "The uploaded PDF is empty." });
          return;
        }

        const isPdfExt = filename.toLowerCase().endsWith(".pdf");
        const isPdfMime =
          mimetype.includes("application/pdf") ||
          mimetype.includes("application/x-pdf") ||
          mimetype.includes("application/octet-stream");

        if (!isPdfExt || (!isPdfMime && mimetype !== "")) {
          res.status(415).json({ error: "Only PDF resumes are accepted." });
          return;
        }

        if (body.length > MAX_RESUME_BYTES) {
          res.status(413).json({ error: "Resume files must be 5 MB or smaller." });
          return;
        }

        const stored = await storagePut(
          `${user.id}/resumes/${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
          body,
          "application/pdf"
        );
        const old = await getResumeByStudentId(user.id);
        if (old) await deleteResumeForStudent(old.id, user.id);
        const created = await createResume({
          studentId: user.id,
          originalFilename: filename,
          fileSize: body.length,
          storageKey: stored.key,
          processingStatus: "uploaded",
        });
        if (!created) throw new Error("Resume could not be saved");
        const processed = await processStoredResume(user.id, created);
        res.status(201).json({ resume: publicResume(processed ?? created), analysis: processed?.structuredData ?? null });
      } catch (error) {
        sendError(res, error);
      }
    }
  );

  app.get("/api/resume", async (req, res) => { try { const { user } = await authenticatedStudent(req, res); const resume = await getResumeByStudentId(user.id); res.json({ resume: resume ? publicResume(resume) : null }); } catch (error) { sendError(res, error); } });
  app.post("/api/resume/process", async (req, res) => { try { const { user } = await authenticatedStudent(req, res); const resume = await getResumeByStudentId(user.id); if (!resume) { res.status(404).json({ error: "Upload a PDF resume before processing it." }); return; } const processed = await processStoredResume(user.id, resume); res.json({ resume: processed ? publicResume(processed) : null, analysis: processed?.structuredData ?? null }); } catch (error) { sendError(res, error); } });
  app.get("/api/resume/analysis", async (req, res) => { try { const { user } = await authenticatedStudent(req, res); const resume = await getResumeByStudentId(user.id); if (!resume) { res.status(404).json({ error: "No resume has been uploaded yet." }); return; } res.json({ resume: publicResume(resume), analysis: resume.structuredData ?? null }); } catch (error) { sendError(res, error); } });
  app.delete("/api/resume", async (req, res) => { try { const { user } = await authenticatedStudent(req, res); const resume = await getResumeByStudentId(user.id); if (resume) await deleteResumeForStudent(resume.id, user.id); const skills = await getStudentSkills(user.id); for (const skill of skills.filter(item => item.source === "resume")) await deleteStudentSkill(user.id, skill.skillName); const remaining = await getStudentSkills(user.id); await updateUserProfile(user.id, { skills: remaining.map(skill => skill.skillName) }); res.status(204).send(); } catch (error) { sendError(res, error); } });

  app.get("/api/students/me/skills", async (req, res) => { try { const { user } = await authenticatedStudent(req, res); res.json({ skills: await getStudentSkills(user.id) }); } catch (error) { sendError(res, error); } });
  app.put("/api/students/me/skills", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const input = Array.isArray(req.body?.skills) ? req.body.skills : [];
      const normalized = input.map((item: unknown) => ({ name: String((item as { skillName?: unknown; name?: unknown })?.skillName ?? (item as { name?: unknown })?.name ?? "").trim(), category: String((item as { skillCategory?: unknown; category?: unknown })?.skillCategory ?? (item as { category?: unknown })?.category ?? "Skill").trim(), source: (item as { source?: string })?.source === "resume" ? "resume" : "student" as "resume" | "student" })).filter((item: { name: string }) => item.name).slice(0, 100);
      const existing = await getStudentSkills(user.id);
      for (const skill of existing) if (!normalized.some((item: { name: string }) => item.name.toLowerCase() === skill.skillName.toLowerCase())) await deleteStudentSkill(user.id, skill.skillName);
      for (const skill of normalized) await addStudentSkill({ studentId: user.id, skillName: skill.name, skillCategory: skill.category, source: skill.source, confidence: skill.source === "resume" ? 90 : null });
      const saved = await getStudentSkills(user.id); await updateUserProfile(user.id, { skills: saved.map(skill => skill.skillName) }); res.json({ skills: saved });
    } catch (error) { sendError(res, error); }
  });

  // Phase 7 Roadmap APIs
  app.get("/api/roadmap/:careerId", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const careerId = req.params.careerId;
      const career = getCareer(careerId);
      if (!career) { res.status(404).json({ error: "Career profile not found." }); return; }
      const skills = await currentStudentSkills(user);
      const gap = calculateSkillGap(careerId, skills);
      if (!gap) { res.status(404).json({ error: "Could not calculate skill gap." }); return; }

      const existingRoadmap = await getRoadmapByStudentAndCareer(user.id, careerId);
      if (existingRoadmap) {
        const items = (existingRoadmap.items ?? []) as unknown as RoadmapItem[];
        const weeklyHours = existingRoadmap.weeklyHours || 20;
        let studyPlan: StudyPlan;
        if (existingRoadmap.studyPlan && existingRoadmap.weeklyHours === weeklyHours) {
          studyPlan = existingRoadmap.studyPlan as unknown as StudyPlan;
        } else {
          studyPlan = generateStudyPlan(careerId, items, weeklyHours, undefined, { studentSkills: skills });
        }
        const progress = calculateProgressIntelligence({
          career,
          studentSkills: skills,
          roadmapItems: items,
          studyPlan,
          weeklyHours,
        });

        res.json({
          roadmap: {
            ...gap,
            roadmap_id: existingRoadmap.id,
            status: existingRoadmap.status,
            priority_methodology: "Priority v1: prerequisite-aware learning-path stages (Foundation -> Core skills -> Applied skills); documented learning-path order; structured career requirement importance (core, common, useful); then stable alphabetical order.",
            items: existingRoadmap.items,
            weeklyHours,
            studyPlan,
            explanation: existingRoadmap.explanation,
            explanationModel: existingRoadmap.explanationModel,
            explanationPromptVersion: existingRoadmap.explanationPromptVersion,
            createdAt: existingRoadmap.createdAt,
            updatedAt: existingRoadmap.updatedAt,
          },
          career,
          skill_gap: gap,
          study_plan: studyPlan,
          studyPlan,
          progress,
        });
        return;
      }

      const initial = generateRoadmap(careerId, skills);
      const initialPlan = initial ? generateStudyPlan(careerId, initial.items, 20, undefined, { studentSkills: skills }) : null;
      const initialProgress = initial && initialPlan ? calculateProgressIntelligence({
        career,
        studentSkills: skills,
        roadmapItems: initial.items,
        studyPlan: initialPlan,
        weeklyHours: 20,
      }) : null;

      res.json({
        roadmap: initial,
        career,
        skill_gap: gap,
        study_plan: initialPlan,
        studyPlan: initialPlan,
        progress: initialProgress,
      });
    } catch (error) { sendError(res, error); }
  });

  app.post("/api/roadmap/:careerId/generate", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const careerId = req.params.careerId;
      const career = getCareer(careerId);
      if (!career) { res.status(404).json({ error: "Career profile not found." }); return; }
      const skills = await currentStudentSkills(user);
      const approvedPriority = Array.isArray(req.body?.approved_priority) ? req.body.approved_priority.map(String) : undefined;
      const roadmap = generateRoadmap(careerId, skills, approvedPriority);
      if (!roadmap) { res.status(400).json({ error: "Could not generate roadmap for this career." }); return; }

      const explanation = await explainRoadmap(roadmap);
      const initialPlan = generateStudyPlan(careerId, roadmap.items, 20, undefined, { studentSkills: skills });

      const saved = await createRoadmap({
        studentId: user.id,
        careerId,
        careerName: career.career_name,
        matchPercentage: Math.round(roadmap.match_percentage),
        currentSkills: roadmap.current_skills,
        missingSkills: roadmap.missing_skills,
        approvedPriority: roadmap.items.map(i => i.skill_name),
        items: roadmap.items as unknown as Record<string, unknown>[],
        weeklyHours: 20,
        studyPlan: initialPlan as unknown as Record<string, unknown>,
        explanation: explanation.text,
        explanationModel: explanation.model,
        explanationPromptVersion: explanation.prompt_version,
        status: "active",
      });

      res.status(201).json({
        roadmap: {
          ...roadmap,
          roadmap_id: saved.id,
          explanation: saved.explanation,
          explanationModel: saved.explanationModel,
          explanationPromptVersion: saved.explanationPromptVersion,
          createdAt: saved.createdAt,
          updatedAt: saved.updatedAt,
        },
        explanation,
        study_plan: initialPlan,
        studyPlan: initialPlan,
      });
    } catch (error) { sendError(res, error); }
  });

  app.patch("/api/roadmap/:careerId/items/:itemId", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const { careerId, itemId } = req.params;
      const status = req.body?.status as RoadmapStatus;
      if (!["not_started", "in_progress", "completed"].includes(status)) {
        res.status(400).json({ error: "Invalid status. Must be 'not_started', 'in_progress', or 'completed'." });
        return;
      }
      const existingRoadmap = await getRoadmapByStudentAndCareer(user.id, careerId);
      if (!existingRoadmap) {
        res.status(404).json({ error: "No active roadmap found for this career. Please generate one first." });
        return;
      }

      const activeRoadmapObj: GeneratedRoadmap = {
        career_id: existingRoadmap.careerId,
        career_name: existingRoadmap.careerName,
        current_skills: existingRoadmap.currentSkills,
        required_skills: (getCareer(careerId)?.required_skills ?? []).map(s => s.name),
        matched_skills: existingRoadmap.currentSkills,
        missing_skills: existingRoadmap.missingSkills,
        match_percentage: existingRoadmap.matchPercentage,
        status: existingRoadmap.status,
        priority_methodology: "Priority v1: prerequisite-aware learning-path stages (Foundation -> Core skills -> Applied skills); documented learning-path order; structured career requirement importance (core, common, useful); then stable alphabetical order.",
        items: existingRoadmap.items as unknown as RoadmapItem[],
      };

      const updated = updateRoadmapItemStatus(activeRoadmapObj, itemId, status);
      if (!updated) {
        res.status(404).json({ error: "Roadmap item not found." });
        return;
      }

      const updatedItem = updated.items.find(i => i.item_id === itemId);

      if (status === "completed" && updatedItem) {
        const career = getCareer(careerId);
        const reqSkill = career?.required_skills.find(s => s.name.toLowerCase() === updatedItem.skill_name.toLowerCase());
        const category = reqSkill?.category ?? "Skill";
        await addStudentSkill({
          studentId: user.id,
          skillName: updatedItem.skill_name,
          skillCategory: category,
          source: "learning",
          confidence: 100,
        });
        const allSkills = await getStudentSkills(user.id);
        await updateUserProfile(user.id, { skills: allSkills.map(s => s.skillName) });
      }

      const weeklyHours = existingRoadmap.weeklyHours || 20;
      const allSkillsNow = await currentStudentSkills(user);
      const updatedStudyPlan = generateStudyPlan(careerId, updated.items, weeklyHours, undefined, {
        studentSkills: allSkillsNow,
      });

      await updateRoadmap(existingRoadmap.id, user.id, {
        items: updated.items as unknown as Record<string, unknown>[],
        weeklyHours,
        studyPlan: updatedStudyPlan as unknown as Record<string, unknown>,
      });

      res.json({
        roadmap: {
          ...updated,
          roadmap_id: existingRoadmap.id,
          explanation: existingRoadmap.explanation,
          explanationModel: existingRoadmap.explanationModel,
          explanationPromptVersion: existingRoadmap.explanationPromptVersion,
        },
        item: updatedItem,
        study_plan: updatedStudyPlan,
        studyPlan: updatedStudyPlan,
      });
    } catch (error) { sendError(res, error); }
  });

  app.get("/api/roadmap/:careerId/items/:itemId/resources", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const { careerId, itemId } = req.params;
      const existingRoadmap = await getRoadmapByStudentAndCareer(user.id, careerId);
      if (!existingRoadmap) {
        res.status(404).json({ error: "No active roadmap found for this career." });
        return;
      }
      const items = (existingRoadmap.items ?? []) as unknown as RoadmapItem[];
      const targetItem = items.find(i => i.item_id === itemId);
      if (!targetItem) {
        res.status(404).json({ error: "Roadmap item not found." });
        return;
      }
      const resources = getResourcesForSkill(targetItem.skill_name);
      res.json({
        career_id: careerId,
        item_id: targetItem.item_id,
        skill_name: targetItem.skill_name,
        resources,
      });
    } catch (error) { sendError(res, error); }
  });

  app.post("/api/roadmap/:careerId/study-guidance", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const { careerId } = req.params;
      const career = getCareer(careerId);
      if (!career) {
        res.status(404).json({ error: "Career not found." });
        return;
      }
      const question = req.body?.question;
      if (typeof question !== "string" || !question.trim()) {
        res.status(400).json({ error: "Question cannot be empty." });
        return;
      }
      if (question.length > 1000) {
        res.status(400).json({ error: "Question must be 1000 characters or fewer." });
        return;
      }
      const weeklyHours = req.body?.weekly_hours ? Number(req.body.weekly_hours) : 20;
      const existingRoadmap = await getRoadmapByStudentAndCareer(user.id, careerId);
      const studentSkillsList = await currentStudentSkills(user);

      const items = (existingRoadmap?.items ?? []) as unknown as RoadmapItem[];
      const guidance = await generateStudyGuidance({
        careerId,
        question: question.trim(),
        studentSkills: studentSkillsList,
        roadmapItems: items.length > 0 ? items : undefined,
        weeklyHours,
      });

      res.json(guidance);
    } catch (error) { sendError(res, error); }
  });

  app.get("/api/roadmap/:careerId/study-plan", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const { careerId } = req.params;
      const career = getCareer(careerId);
      if (!career) {
        res.status(404).json({ error: "Career not found." });
        return;
      }
      const existingRoadmap = await getRoadmapByStudentAndCareer(user.id, careerId);
      if (!existingRoadmap) {
        res.status(404).json({ error: "No active roadmap found for this career. Please generate one first." });
        return;
      }

      let weeklyHours = existingRoadmap.weeklyHours || 20;
      if (req.query.weekly_hours !== undefined) {
        const qHours = Number(req.query.weekly_hours);
        try {
          validateWeeklyHours(qHours);
          weeklyHours = qHours;
        } catch (err: any) {
          res.status(400).json({ error: err.message || "Invalid weekly study hours." });
          return;
        }
      } else if (req.query.weeklyHours !== undefined) {
        const qHours = Number(req.query.weeklyHours);
        try {
          validateWeeklyHours(qHours);
          weeklyHours = qHours;
        } catch (err: any) {
          res.status(400).json({ error: err.message || "Invalid weekly study hours." });
          return;
        }
      }

      const items = (existingRoadmap.items ?? []) as unknown as RoadmapItem[];
      const studentSkillsList = await currentStudentSkills(user);

      let plan: StudyPlan;
      if (!req.query.weekly_hours && !req.query.weeklyHours && existingRoadmap.studyPlan && existingRoadmap.weeklyHours === weeklyHours) {
        plan = existingRoadmap.studyPlan as unknown as StudyPlan;
      } else {
        plan = generateStudyPlan(careerId, items, weeklyHours, undefined, { studentSkills: studentSkillsList });
      }

      res.json({
        study_plan: plan,
        studyPlan: plan,
      });
    } catch (error) { sendError(res, error); }
  });

  app.post("/api/roadmap/:careerId/study-plan", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const { careerId } = req.params;
      const career = getCareer(careerId);
      if (!career) {
        res.status(404).json({ error: "Career not found." });
        return;
      }

      const rawHours = req.body?.weekly_hours ?? req.body?.weeklyHours;
      if (rawHours === undefined || rawHours === null) {
        res.status(400).json({ error: "Weekly study hours are required." });
        return;
      }
      const weeklyHours = Number(rawHours);
      try {
        validateWeeklyHours(weeklyHours);
      } catch (err: any) {
        res.status(400).json({ error: err.message || "Invalid weekly study hours. Must be between 1 and 40." });
        return;
      }

      const existingRoadmap = await getRoadmapByStudentAndCareer(user.id, careerId);
      if (!existingRoadmap) {
        res.status(404).json({ error: "No active roadmap found for this career. Please generate one first." });
        return;
      }

      const items = (existingRoadmap.items ?? []) as unknown as RoadmapItem[];
      const studentSkillsList = await currentStudentSkills(user);
      const plan = generateStudyPlan(careerId, items, weeklyHours, undefined, { studentSkills: studentSkillsList });

      await updateRoadmap(existingRoadmap.id, user.id, {
        weeklyHours,
        studyPlan: plan as unknown as Record<string, unknown>,
      });

      res.json({
        study_plan: plan,
        studyPlan: plan,
      });
    } catch (error) { sendError(res, error); }
  });

  app.get("/api/roadmap/:careerId/progress", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const { careerId } = req.params;
      const career = getCareer(careerId);
      if (!career) {
        res.status(404).json({ error: "Career not found." });
        return;
      }
      const existingRoadmap = await getRoadmapByStudentAndCareer(user.id, careerId);
      if (!existingRoadmap) {
        res.status(404).json({ error: "No active roadmap found for this career. Please generate one first." });
        return;
      }

      const items = (existingRoadmap.items ?? []) as unknown as RoadmapItem[];
      const studentSkillsList = await currentStudentSkills(user);
      const weeklyHours = existingRoadmap.weeklyHours || 20;

      let studyPlan: StudyPlan;
      if (existingRoadmap.studyPlan && existingRoadmap.weeklyHours === weeklyHours) {
        studyPlan = existingRoadmap.studyPlan as unknown as StudyPlan;
      } else {
        studyPlan = generateStudyPlan(careerId, items, weeklyHours, undefined, { studentSkills: studentSkillsList });
      }

      const progress = calculateProgressIntelligence({
        career,
        studentSkills: studentSkillsList,
        roadmapItems: items,
        studyPlan,
        weeklyHours,
      });

      res.json({
        progress,
        ...progress,
      });
    } catch (error) { sendError(res, error); }
  });

  app.get("/api/roadmaps", async (req, res) => {
    try {
      const { user } = await authenticatedStudent(req, res);
      const list = await getActiveRoadmapsForStudent(user.id);
      res.json({ roadmaps: list });
    } catch (error) { sendError(res, error); }
  });
}
