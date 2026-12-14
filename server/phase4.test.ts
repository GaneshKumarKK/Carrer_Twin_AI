import { describe, expect, it } from "vitest";
import { SemanticSearchError } from "./vectorSearch";

describe("CareerTwin Phase 4 search input", () => {
  it("uses a safe public error type for invalid search queries", () => {
    const error = new SemanticSearchError("Search query cannot be empty.");
    expect(error.name).toBe("SemanticSearchError");
    expect(error.message).toBe("Search query cannot be empty.");
  });

  it("rejects oversized queries before invoking Python", async () => {
    await expect(import("./vectorSearch").then(({ searchCareerKnowledge }) => searchCareerKnowledge("x".repeat(501)))).rejects.toMatchObject({ name: "SemanticSearchError" });
  });
});
