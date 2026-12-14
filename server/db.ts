import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertResume, InsertRoadmap, InsertStudentSkill, InsertUser, Resume, Roadmap, StudentSkill, User, users, resumes, roadmaps, studentSkills } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try { _db = drizzle(process.env.DATABASE_URL); }
    catch (error) { console.warn("[Database] Failed to connect:", error); _db = null; }
  }
  return _db;
}

const inMemoryUsers: User[] = [];

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) {
    let existing = inMemoryUsers.find(u => u.openId === user.openId);
    if (!existing) {
      existing = {
        id: inMemoryUsers.length + 1,
        openId: user.openId,
        name: user.name ?? null,
        email: user.email ?? null,
        loginMethod: user.loginMethod ?? null,
        role: user.role ?? "user",
        passwordHash: user.passwordHash ?? null,
        college: user.college ?? null,
        degree: user.degree ?? null,
        department: user.department ?? null,
        currentYear: user.currentYear ?? null,
        skills: user.skills ?? null,
        interests: user.interests ?? null,
        targetCareer: user.targetCareer ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date(),
      };
      inMemoryUsers.push(existing);
    } else {
      Object.assign(existing, user, { updatedAt: new Date() });
    }
    return;
  }
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  for (const field of textFields) if (user[field] !== undefined) { values[field] = user[field] ?? null; updateSet[field] = user[field] ?? null; }
  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const db = await getDb();
  if (!db) return inMemoryUsers.find(u => u.openId === openId);
  return (await db.select().from(users).where(eq(users.openId, openId)).limit(1))[0];
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const db = await getDb();
  if (!db) return inMemoryUsers.find(u => u.email?.toLowerCase() === email.toLowerCase());
  return (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
}

export async function getUserById(id: number): Promise<User | undefined> {
  const db = await getDb();
  if (!db) return inMemoryUsers.find(u => u.id === id);
  return (await db.select().from(users).where(eq(users.id, id)).limit(1))[0];
}

export async function createCredentialUser(user: InsertUser): Promise<User> {
  const db = await getDb();
  if (!db) {
    const created: User = {
      id: inMemoryUsers.length + 1,
      openId: user.openId,
      name: user.name ?? null,
      email: user.email ?? null,
      loginMethod: user.loginMethod ?? "credentials",
      role: user.role ?? "user",
      passwordHash: user.passwordHash ?? null,
      college: user.college ?? null,
      degree: user.degree ?? null,
      department: user.department ?? null,
      currentYear: user.currentYear ?? null,
      skills: user.skills ?? null,
      interests: user.interests ?? null,
      targetCareer: user.targetCareer ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    };
    inMemoryUsers.push(created);
    return created;
  }
  await db.insert(users).values(user);
  const created = await getUserByEmail(String(user.email));
  if (!created) throw new Error("User could not be created");
  return created;
}

export async function updateUserProfile(id: number, updates: Partial<InsertUser>): Promise<User> {
  const db = await getDb();
  if (!db) {
    const existing = inMemoryUsers.find(u => u.id === id);
    if (!existing) throw new Error("User could not be found after update");
    Object.assign(existing, updates, { updatedAt: new Date() });
    return existing;
  }
  await db.update(users).set(updates).where(eq(users.id, id));
  const updated = await getUserById(id);
  if (!updated) throw new Error("User could not be found after update");
  return updated;
}

const inMemoryResumes: Resume[] = [];

export async function getResumeByStudentId(studentId: number): Promise<Resume | undefined> {
  const db = await getDb();
  if (!db) {
    const studentResumes = inMemoryResumes.filter(r => r.studentId === studentId);
    if (!studentResumes.length) return undefined;
    return studentResumes.slice().sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
  }
  return (await db.select().from(resumes).where(eq(resumes.studentId, studentId)).orderBy(desc(resumes.updatedAt)).limit(1))[0];
}

export async function getResumeByIdForStudent(id: number, studentId: number): Promise<Resume | undefined> {
  const db = await getDb();
  if (!db) {
    return inMemoryResumes.find(r => r.id === id && r.studentId === studentId);
  }
  return (await db.select().from(resumes).where(and(eq(resumes.id, id), eq(resumes.studentId, studentId))).limit(1))[0];
}

export async function createResume(resume: InsertResume): Promise<Resume | undefined> {
  const db = await getDb();
  if (!db) {
    const now = new Date();
    const created: Resume = {
      id: inMemoryResumes.length + 1,
      studentId: resume.studentId,
      originalFilename: resume.originalFilename,
      fileSize: resume.fileSize,
      storageKey: resume.storageKey,
      extractedText: resume.extractedText ?? null,
      structuredData: resume.structuredData ?? null,
      processingStatus: (resume.processingStatus as Resume["processingStatus"]) ?? "uploaded",
      processingError: resume.processingError ?? null,
      uploadedAt: now,
      updatedAt: now,
    };
    inMemoryResumes.push(created);
    return created;
  }
  const result = await db.insert(resumes).values(resume);
  return getResumeByIdForStudent(Number(result[0].insertId), resume.studentId);
}

export async function updateResume(id: number, studentId: number, updates: Partial<InsertResume>): Promise<Resume | undefined> {
  const db = await getDb();
  if (!db) {
    const existing = inMemoryResumes.find(r => r.id === id && r.studentId === studentId);
    if (!existing) return undefined;
    Object.assign(existing, updates, { updatedAt: new Date() });
    return existing;
  }
  await db.update(resumes).set(updates).where(and(eq(resumes.id, id), eq(resumes.studentId, studentId)));
  return getResumeByIdForStudent(id, studentId);
}

export async function deleteResumeForStudent(id: number, studentId: number): Promise<void> {
  const db = await getDb();
  if (!db) {
    const idx = inMemoryResumes.findIndex(r => r.id === id && r.studentId === studentId);
    if (idx >= 0) inMemoryResumes.splice(idx, 1);
    return;
  }
  await db.delete(resumes).where(and(eq(resumes.id, id), eq(resumes.studentId, studentId)));
}

const inMemoryStudentSkills: StudentSkill[] = [];

export async function getStudentSkills(studentId: number) {
  const db = await getDb();
  if (!db) return inMemoryStudentSkills.filter(s => s.studentId === studentId);
  return db.select().from(studentSkills).where(eq(studentSkills.studentId, studentId)).orderBy(studentSkills.skillCategory, studentSkills.skillName);
}
export async function getStudentSkill(studentId: number, skillName: string) {
  const db = await getDb();
  if (!db) return inMemoryStudentSkills.find(s => s.studentId === studentId && s.skillName === skillName);
  return (await db.select().from(studentSkills).where(and(eq(studentSkills.studentId, studentId), eq(studentSkills.skillName, skillName))).limit(1))[0];
}
export async function addStudentSkill(skill: InsertStudentSkill) {
  const db = await getDb();
  if (!db) {
    const existingIndex = inMemoryStudentSkills.findIndex(s => s.studentId === skill.studentId && s.skillName === skill.skillName);
    const item: StudentSkill = {
      id: existingIndex >= 0 ? inMemoryStudentSkills[existingIndex].id : inMemoryStudentSkills.length + 1,
      studentId: skill.studentId,
      skillName: skill.skillName,
      skillCategory: skill.skillCategory,
      source: skill.source,
      confidence: skill.confidence ?? null,
      createdAt: new Date(),
    };
    if (existingIndex >= 0) inMemoryStudentSkills[existingIndex] = item;
    else inMemoryStudentSkills.push(item);
    return;
  }
  await db.insert(studentSkills).values(skill).onDuplicateKeyUpdate({ set: { skillCategory: skill.skillCategory, source: skill.source, confidence: skill.confidence ?? null } });
}
export async function deleteStudentSkill(studentId: number, skillName: string) {
  const db = await getDb();
  if (!db) {
    const idx = inMemoryStudentSkills.findIndex(s => s.studentId === studentId && s.skillName === skillName);
    if (idx >= 0) inMemoryStudentSkills.splice(idx, 1);
    return;
  }
  await db.delete(studentSkills).where(and(eq(studentSkills.studentId, studentId), eq(studentSkills.skillName, skillName)));
}

const inMemoryRoadmaps: Roadmap[] = [];

export async function getRoadmapByStudentAndCareer(studentId: number, careerId: string): Promise<Roadmap | undefined> {
  const db = await getDb();
  if (!db) return inMemoryRoadmaps.find(r => r.studentId === studentId && r.careerId === careerId && r.status === "active");
  return (await db.select().from(roadmaps).where(and(eq(roadmaps.studentId, studentId), eq(roadmaps.careerId, careerId), eq(roadmaps.status, "active"))).orderBy(desc(roadmaps.updatedAt)).limit(1))[0];
}

export async function getActiveRoadmapsForStudent(studentId: number): Promise<Roadmap[]> {
  const db = await getDb();
  if (!db) return inMemoryRoadmaps.filter(r => r.studentId === studentId && r.status === "active");
  return db.select().from(roadmaps).where(and(eq(roadmaps.studentId, studentId), eq(roadmaps.status, "active"))).orderBy(desc(roadmaps.updatedAt));
}

export async function supersedeRoadmapsForStudentAndCareer(studentId: number, careerId: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    for (const r of inMemoryRoadmaps) {
      if (r.studentId === studentId && r.careerId === careerId) r.status = "superseded";
    }
    return;
  }
  await db.update(roadmaps).set({ status: "superseded" }).where(and(eq(roadmaps.studentId, studentId), eq(roadmaps.careerId, careerId)));
}

export async function createRoadmap(roadmap: InsertRoadmap): Promise<Roadmap> {
  await supersedeRoadmapsForStudentAndCareer(roadmap.studentId, roadmap.careerId);
  const db = await getDb();
  if (!db) {
    const created: Roadmap = {
      id: inMemoryRoadmaps.length + 1,
      studentId: roadmap.studentId,
      careerId: roadmap.careerId,
      careerName: roadmap.careerName,
      matchPercentage: roadmap.matchPercentage,
      currentSkills: roadmap.currentSkills,
      missingSkills: roadmap.missingSkills,
      approvedPriority: roadmap.approvedPriority,
      items: roadmap.items,
      weeklyHours: roadmap.weeklyHours ?? 20,
      studyPlan: roadmap.studyPlan ?? null,
      explanation: roadmap.explanation ?? null,
      explanationModel: roadmap.explanationModel ?? null,
      explanationPromptVersion: roadmap.explanationPromptVersion ?? null,
      status: roadmap.status ?? "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    inMemoryRoadmaps.push(created);
    return created;
  }
  const result = await db.insert(roadmaps).values(roadmap);
  const insertId = Number(result[0].insertId);
  const created = (await db.select().from(roadmaps).where(eq(roadmaps.id, insertId)).limit(1))[0];
  if (!created) throw new Error("Roadmap could not be created");
  return created;
}

export async function updateRoadmap(id: number, studentId: number, updates: Partial<InsertRoadmap>): Promise<Roadmap | undefined> {
  const db = await getDb();
  if (!db) {
    const existing = inMemoryRoadmaps.find(r => r.id === id && r.studentId === studentId);
    if (!existing) return undefined;
    Object.assign(existing, updates, { updatedAt: new Date() });
    return existing;
  }
  await db.update(roadmaps).set(updates).where(and(eq(roadmaps.id, id), eq(roadmaps.studentId, studentId)));
  return (await db.select().from(roadmaps).where(and(eq(roadmaps.id, id), eq(roadmaps.studentId, studentId))).limit(1))[0];
}

