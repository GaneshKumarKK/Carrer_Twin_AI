import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { processResumeBuffer } from "./resumeProcessor";

describe("CareerTwin Phase 2 resume pipeline", () => {
  it("extracts text and taxonomy skills through the Python worker", async () => {
    const pdf = await readFile("backend/tests/sample_resume.pdf");
    const result = await processResumeBuffer(pdf);
    expect(result.extractedText).toContain("Maya Patel");
    expect(result.structuredData.skills).toEqual(["Python", "React", "PostgreSQL", "Docker", "Machine Learning"]);
    expect(result.structuredData.skill_details).toContainEqual({ name: "Python", category: "Programming Languages" });
  }, 30_000);
});
