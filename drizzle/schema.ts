import { int, index, json, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }).unique(),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  passwordHash: varchar("passwordHash", { length: 255 }),
  college: varchar("college", { length: 180 }),
  degree: varchar("degree", { length: 180 }),
  department: varchar("department", { length: 180 }),
  currentYear: int("currentYear"),
  skills: json("skills").$type<string[]>(),
  interests: json("interests").$type<string[]>(),
  targetCareer: varchar("targetCareer", { length: 180 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const resumes = mysqlTable("resumes", {
  id: int("id").autoincrement().primaryKey(),
  studentId: int("studentId").notNull().references(() => users.id, { onDelete: "cascade" }),
  originalFilename: varchar("originalFilename", { length: 255 }).notNull(),
  fileSize: int("fileSize").notNull(),
  storageKey: varchar("storageKey", { length: 500 }).notNull(),
  extractedText: text("extractedText"),
  structuredData: json("structuredData").$type<Record<string, unknown> | null>(),
  processingStatus: mysqlEnum("processingStatus", ["uploaded", "processing", "processed", "failed"]).default("uploaded").notNull(),
  processingError: text("processingError"),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ studentIndex: index("resumes_student_idx").on(table.studentId) }));

export const studentSkills = mysqlTable("studentSkills", {
  id: int("id").autoincrement().primaryKey(),
  studentId: int("studentId").notNull().references(() => users.id, { onDelete: "cascade" }),
  skillName: varchar("skillName", { length: 120 }).notNull(),
  skillCategory: varchar("skillCategory", { length: 80 }).notNull(),
  source: mysqlEnum("source", ["resume", "student", "learning"]).notNull(),
  confidence: int("confidence"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  studentSkillUnique: uniqueIndex("student_skill_unique").on(table.studentId, table.skillName),
  studentIndex: index("student_skills_student_idx").on(table.studentId),
}));

export const roadmaps = mysqlTable("roadmaps", {
  id: int("id").autoincrement().primaryKey(),
  studentId: int("studentId").notNull().references(() => users.id, { onDelete: "cascade" }),
  careerId: varchar("careerId", { length: 120 }).notNull(),
  careerName: varchar("careerName", { length: 180 }).notNull(),
  matchPercentage: int("matchPercentage").notNull(),
  currentSkills: json("currentSkills").$type<string[]>().notNull(),
  missingSkills: json("missingSkills").$type<string[]>().notNull(),
  approvedPriority: json("approvedPriority").$type<string[]>().notNull(),
  items: json("items").$type<Record<string, unknown>[]>().notNull(),
  weeklyHours: int("weeklyHours"),
  studyPlan: json("studyPlan").$type<Record<string, unknown> | null>(),
  explanation: text("explanation"),
  explanationModel: varchar("explanationModel", { length: 120 }),
  explanationPromptVersion: varchar("explanationPromptVersion", { length: 32 }),
  status: mysqlEnum("status", ["active", "superseded"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ studentIndex: index("roadmaps_student_idx").on(table.studentId), careerIndex: index("roadmaps_career_idx").on(table.careerId) }));

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Resume = typeof resumes.$inferSelect;
export type InsertResume = typeof resumes.$inferInsert;
export type StudentSkill = typeof studentSkills.$inferSelect;
export type InsertStudentSkill = typeof studentSkills.$inferInsert;
export type Roadmap = typeof roadmaps.$inferSelect;
export type InsertRoadmap = typeof roadmaps.$inferInsert;
