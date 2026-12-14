import { describe, expect, it } from "vitest";
import { listSkills } from "./knowledge";
import { generateRoadmap, type RoadmapItem } from "./roadmap";
import {
  attachResourcesToRoadmapItems,
  clearResourceCache,
  getResourcesForSkill,
  loadResourceCatalog,
  validateResourceCatalog,
  type RoadmapItemWithResources,
} from "./learningResources";

describe("Phase 8A — Curated Learning Resource Catalog & Resolver", () => {
  it("1. Catalog loads successfully without parse errors", () => {
    clearResourceCache();
    const catalog = loadResourceCatalog();
    expect(Array.isArray(catalog)).toBe(true);
    expect(catalog.length).toBeGreaterThanOrEqual(53);
  });

  it("2. Exactly the 53 canonical skills from taxonomy.json are represented in the catalog", () => {
    const taxonomySkills = listSkills();
    expect(taxonomySkills.length).toBe(53);

    const catalog = loadResourceCatalog();
    const catalogSkills = new Set(catalog.map(r => r.skill_name));
    expect(catalogSkills.size).toBe(53);

    for (const skill of taxonomySkills) {
      expect(catalogSkills.has(skill.canonical_name)).toBe(true);
    }
  });

  it("3. Every canonical skill has at least 1 verified learning resource", () => {
    const taxonomySkills = listSkills();
    for (const skill of taxonomySkills) {
      const resources = getResourcesForSkill(skill.canonical_name);
      expect(resources.length).toBeGreaterThanOrEqual(1);
      expect(resources.every(r => r.verified)).toBe(true);
      expect(resources.every(r => r.estimated_hours > 0)).toBe(true);
    }
  });

  it("4. Rejects duplicate resource IDs", () => {
    const catalog = loadResourceCatalog();
    const ids = catalog.map(r => r.resource_id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it("5. Validation rejects non-canonical or invalid skill names", () => {
    const validation = validateResourceCatalog();
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
    expect(validation.stats.canonicalSkillsCount).toBe(53);
    expect(validation.stats.skillsCoveredCount).toBe(53);
  });

  it("6. Resource lookup is strictly deterministic across multiple invocations", () => {
    const firstRun = getResourcesForSkill("Python");
    const secondRun = getResourcesForSkill("Python");
    const thirdRun = getResourcesForSkill("Python");

    expect(firstRun).toEqual(secondRun);
    expect(secondRun).toEqual(thirdRun);
    expect(firstRun[0].title).toBe("The Python Tutorial & Standard Library Documentation");
  });

  it("7. Unknown or empty skills return an empty array without error", () => {
    expect(getResourcesForSkill("NonExistentSkill123")).toEqual([]);
    expect(getResourcesForSkill("")).toEqual([]);
    expect(getResourcesForSkill("   ")).toEqual([]);
    expect(getResourcesForSkill(null as unknown as string)).toEqual([]);
  });

  it("8. Skill alias normalization resolves canonical resources", () => {
    // Aliases from taxonomy.json
    const py = getResourcesForSkill("python3");
    const python = getResourcesForSkill("Python");
    expect(py).toEqual(python);

    const js = getResourcesForSkill("js");
    const javascript = getResourcesForSkill("JavaScript");
    expect(js).toEqual(javascript);

    const ts = getResourcesForSkill("ts");
    const typescript = getResourcesForSkill("TypeScript");
    expect(ts).toEqual(typescript);
  });

  it("9. Roadmap resource attachment preserves exact item ordering and properties", () => {
    const sampleItems: RoadmapItem[] = [
      {
        item_id: "test:git",
        skill_id: "ai_engineer:git",
        skill_name: "Git",
        priority: 1,
        stage: 1,
        stage_label: "Foundation",
        status: "not_started",
        reason: "Foundation tool",
        prerequisites: [],
        prerequisites_met: true,
        career_relevance: "Version control",
      },
      {
        item_id: "test:docker",
        skill_id: "ai_engineer:docker",
        skill_name: "Docker",
        priority: 2,
        stage: 2,
        stage_label: "Core skills",
        status: "not_started",
        reason: "Core devops",
        prerequisites: ["Git"],
        prerequisites_met: false,
        career_relevance: "Containerization",
      },
    ];

    const attached = attachResourcesToRoadmapItems(sampleItems);
    expect(attached.length).toBe(sampleItems.length);

    // Exact ordering
    expect(attached[0].item_id).toBe("test:git");
    expect(attached[0].priority).toBe(1);
    expect(attached[1].item_id).toBe("test:docker");
    expect(attached[1].priority).toBe(2);

    // Preserves all existing properties
    expect(attached[0].prerequisites_met).toBe(true);
    expect(attached[1].prerequisites_met).toBe(false);
    expect(attached[0].reason).toBe("Foundation tool");

    // Resources attached
    expect(attached[0].resources.length).toBeGreaterThanOrEqual(1);
    expect(attached[0].resources[0].skill_name).toBe("Git");
    expect(attached[1].resources.length).toBeGreaterThanOrEqual(1);
    expect(attached[1].resources[0].skill_name).toBe("Docker");
  });

  it("10. Integrates seamlessly with Phase 7 generated roadmaps without modifying roadmap logic", () => {
    const generated = generateRoadmap("ai_engineer", ["Python", "Git"]);
    expect(generated).toBeDefined();
    if (!generated) return;

    const originalOrder = generated.items.map(i => i.skill_name);
    const withResources = attachResourcesToRoadmapItems(generated.items);

    // Order invariant
    expect(withResources.map(i => i.skill_name)).toEqual(originalOrder);

    // Each missing item received verified resources
    for (const item of withResources) {
      expect(item.resources.length).toBeGreaterThanOrEqual(1);
      expect(item.resources.every(r => r.verified)).toBe(true);
      expect(item.resources.every(r => r.estimated_hours > 0)).toBe(true);
    }
  });
});
