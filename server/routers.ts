import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { randomBytes, randomUUID, scrypt as nodeScrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import {
  createCredentialUser,
  getDb,
  getUserByEmail,
  getUserById,
  updateUserProfile,
} from "./db";
import { users, User } from "../drizzle/schema";

const scrypt = promisify(nodeScrypt);
const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(128);
const emailSchema = z.string().trim().email("Enter a valid email address").max(320);
const listSchema = z.array(z.string().trim().min(1).max(60)).max(30).default([]);

const profileShape = {
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  college: z.string().trim().min(2, "College is required").max(180),
  degree: z.string().trim().min(2, "Degree is required").max(180),
  department: z.string().trim().min(2, "Department is required").max(180),
  currentYear: z.number().int().min(1).max(8),
  skills: listSchema,
  interests: listSchema,
  targetCareer: z.string().trim().max(180).optional().default(""),
};

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured");
  return new TextEncoder().encode(secret);
}

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derivedKey.toString("hex")}`;
}

async function verifyPassword(password: string, storedHash: string) {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  const storedKey = Buffer.from(key, "hex");
  return storedKey.length === derivedKey.length && timingSafeEqual(storedKey, derivedKey);
}

export async function issueToken(user: User) {
  return new SignJWT({ type: "credential", email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(jwtSecret());
}

async function getUserFromToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    if (payload.type !== "credential" || !payload.sub) return undefined;
    return getUserById(Number(payload.sub));
  } catch {
    return undefined;
  }
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function publicUser(user: User) {
  return {
    id: user.id,
    name: user.name ?? "",
    fullName: user.name ?? "",
    email: user.email ?? "",
    college: user.college ?? "",
    degree: user.degree ?? "",
    department: user.department ?? "",
    currentYear: user.currentYear ?? 1,
    skills: stringList(user.skills),
    interests: stringList(user.interests),
    targetCareer: user.targetCareer ?? "",
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function requireTokenUser(token: string) {
  const user = await getUserFromToken(token);
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Your session has expired. Please log in again." });
  return user;
}

export const appRouter = router({
  system: systemRouter,
  health: publicProcedure.query(() => ({ status: "ok", service: "careertwin-api", phase: 1 })),
  auth: router({
    me: publicProcedure.input(z.object({ token: z.string().min(1).optional() }).optional()).query(async ({ input, ctx }) => {
      if (input?.token) return publicUser(await requireTokenUser(input.token));
      return ctx.user;
    }),
    register: publicProcedure
      .input(
        z.object({
          fullName: profileShape.fullName,
          email: emailSchema,
          password: passwordSchema,
          confirmPassword: z.string(),
          college: profileShape.college,
          degree: profileShape.degree,
          department: profileShape.department,
          currentYear: profileShape.currentYear,
        }).superRefine((value, ctx) => {
          if (value.password !== value.confirmPassword) {
            ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords do not match" });
          }
        }),
      )
      .mutation(async ({ input }) => {
        const email = input.email.toLowerCase();
        const existing = await getUserByEmail(email);
        if (existing) throw new TRPCError({ code: "CONFLICT", message: "An account with this email already exists." });
        const user = await createCredentialUser({
          openId: `credentials:${randomUUID()}`,
          name: input.fullName,
          email,
          loginMethod: "credentials",
          passwordHash: await hashPassword(input.password),
          college: input.college,
          degree: input.degree,
          department: input.department,
          currentYear: input.currentYear,
          skills: [],
          interests: [],
          targetCareer: "",
          lastSignedIn: new Date(),
        });
        return { token: await issueToken(user), user: publicUser(user) };
      }),
    login: publicProcedure
      .input(z.object({ email: emailSchema, password: z.string().min(1, "Password is required") }))
      .mutation(async ({ input }) => {
        const user = await getUserByEmail(input.email.toLowerCase());
        if (!user?.passwordHash || !(await verifyPassword(input.password, user.passwordHash))) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Email or password is incorrect." });
        }
        const db = await getDb();
        if (db) await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, user.id));
        return { token: await issueToken(user), user: publicUser(user) };
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  students: router({
    me: publicProcedure.input(z.object({ token: z.string().min(1) })).query(async ({ input }) => publicUser(await requireTokenUser(input.token))),
    update: publicProcedure
      .input(z.object({ token: z.string().min(1), ...profileShape, email: emailSchema }))
      .mutation(async ({ input }) => {
        const user = await requireTokenUser(input.token);
        const email = input.email.toLowerCase();
        const emailOwner = await getUserByEmail(email);
        if (emailOwner && emailOwner.id !== user.id) throw new TRPCError({ code: "CONFLICT", message: "That email is already in use." });
        const updated = await updateUserProfile(user.id, {
          name: input.fullName,
          email,
          college: input.college,
          degree: input.degree,
          department: input.department,
          currentYear: input.currentYear,
          skills: input.skills,
          interests: input.interests,
          targetCareer: input.targetCareer,
        });
        return publicUser(updated);
      }),
  }),
});

export type AppRouter = typeof appRouter;
