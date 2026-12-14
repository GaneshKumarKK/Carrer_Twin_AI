import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express, { type Express } from "express";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { readFile } from "node:fs/promises";
import { registerRestRoutes } from "./rest";
import { createCredentialUser, getResumeByStudentId, getStudentSkills, getUserById } from "./db";
import { issueToken } from "./routers";

describe("Resume PDF Upload & Extraction Integration Tests", () => {
  let app: Express;
  let server: Server;
  let baseUrl: string;
  let token: string;
  let studentId: number;
  let samplePdf: Buffer;

  beforeAll(async () => {
    process.env.JWT_SECRET = "careertwin-jwt-secret-key-for-resume-upload-tests-min32chars";

    samplePdf = await readFile("backend/tests/sample_resume.pdf");

    app = express();
    app.use("/api/resume/upload", express.raw({ type: "application/pdf", limit: "5mb" }));
    app.use(express.json());
    registerRestRoutes(app);

    await new Promise<void>(resolve => {
      server = app.listen(0, () => {
        const port = (server.address() as AddressInfo).port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const user = await createCredentialUser({
      openId: `test:resume:${Date.now()}`,
      name: "Resume Test Student",
      email: `student_resume_${Date.now()}@example.com`,
      passwordHash: "dummyhash123",
      college: "Tech University",
      degree: "B.Tech",
      department: "Computer Science",
      currentYear: 3,
    });
    studentId = user.id;
    token = await issueToken(user);
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });

  it("A. rejects unauthenticated uploads with 401", async () => {
    const fd = new FormData();
    fd.append("file", new Blob([samplePdf], { type: "application/pdf" }), "sample.pdf");

    const res = await fetch(`${baseUrl}/api/resume/upload`, {
      method: "POST",
      body: fd,
    });

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toContain("Authentication required");
  });

  it("B. rejects non-PDF files with 415", async () => {
    const textBytes = Buffer.from("Just a plain text file pretending to be code");
    const fd = new FormData();
    fd.append("file", new Blob([textBytes], { type: "text/plain" }), "notes.txt");

    const res = await fetch(`${baseUrl}/api/resume/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });

    expect(res.status).toBe(415);
    const body = await res.json();
    expect(body.error).toBe("Only PDF resumes are accepted.");
  });

  it("C. rejects empty PDF files with 400", async () => {
    const emptyPdf = new Uint8Array(0);
    const fd = new FormData();
    fd.append("file", new Blob([emptyPdf], { type: "application/pdf" }), "empty.pdf");

    const res = await fetch(`${baseUrl}/api/resume/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("The uploaded PDF is empty.");
  });

  it("D. rejects PDF files larger than 5 MB with 413", async () => {
    // 5 MB + 100 KB
    const largeBuffer = Buffer.alloc(5 * 1024 * 1024 + 100 * 1024, 0x25);
    const fd = new FormData();
    fd.append("file", new Blob([largeBuffer], { type: "application/pdf" }), "oversized.pdf");

    const res = await fetch(`${baseUrl}/api/resume/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });

    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.error).toBe("Resume files must be 5 MB or smaller.");
  });

  it("E. successfully uploads a valid text-readable PDF via FormData multipart", async () => {
    const fd = new FormData();
    fd.append("file", new Blob([samplePdf], { type: "application/pdf" }), "sample_resume.pdf");

    const res = await fetch(`${baseUrl}/api/resume/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.resume).toBeDefined();
    expect(data.resume.originalFilename).toBe("sample_resume.pdf");
    expect(data.resume.processingStatus).toBe("processed");
    expect(data.analysis).toBeDefined();
    expect(data.analysis.skills).toContain("Python");
    expect(data.analysis.skills).toContain("React");
  });

  it("F. verifies extracted skills and resume persist in database and sync to profile", async () => {
    const resume = await getResumeByStudentId(studentId);
    expect(resume).toBeDefined();
    expect(resume?.processingStatus).toBe("processed");
    expect(resume?.originalFilename).toBe("sample_resume.pdf");

    const skills = await getStudentSkills(studentId);
    expect(skills.length).toBeGreaterThan(0);
    const skillNames = skills.map(s => s.skillName);
    expect(skillNames).toContain("Python");
    expect(skillNames).toContain("React");

    const user = await getUserById(studentId);
    expect(user?.skills).toBeDefined();
    expect(user?.skills).toContain("Python");
  });

  it("G. supports raw binary buffer upload with X-Original-Filename header", async () => {
    const res = await fetch(`${baseUrl}/api/resume/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/pdf",
        "X-Original-Filename": "raw_resume.pdf",
      },
      body: samplePdf,
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.resume.originalFilename).toBe("raw_resume.pdf");
    expect(data.resume.processingStatus).toBe("processed");
  });
});
