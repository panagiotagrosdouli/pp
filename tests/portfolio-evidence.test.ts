import { describe, expect, it } from "vitest";
import { featuredStudies } from "../data/featuredResearch";
import { projectMedia } from "../data/projectMedia";
import { publicRoutes } from "../data/publicRoutes";
import { projects } from "../data/projects";

describe("portfolio research integrity", () => {
  it("uses a unique four-study editorial selection", () => {
    expect(featuredStudies).toHaveLength(4);
    expect(new Set(featuredStudies.map(study => study.href)).size).toBe(featuredStudies.length);
  });
  it("links only to supported static research routes", () => {
    const supportedRoutes = new Set(publicRoutes);
    for (const study of featuredStudies) {
      expect(study.href.startsWith("/projects/")).toBe(true);
      expect(supportedRoutes.has(study.href)).toBe(true);
      expect(study.image.startsWith("/")).toBe(true);
      expect(study.alt.length).toBeGreaterThan(15);
      expect(study.provenance.length).toBeGreaterThan(10);
    }
  });
  it("never passes conceptual art off as experimental screenshots", () => {
    for (const study of featuredStudies) {
      if (study.image.includes("/concept-")) {
        expect(study.provenance.toLowerCase()).toMatch(/artistic concept/);
        expect(study.provenance.toLowerCase()).toMatch(/not a/);
      }
    }
    for (const media of Object.values(projectMedia)) {
      if (media.src.includes("/concept-")) {
        expect(media.label.toLowerCase()).toMatch(/illustration/);
      }
    }
  });
  it("maintains project route uniqueness and a research question", () => {
    expect(new Set(projects.map(project => project.slug)).size).toEqual(projects.length);
    for (const project of projects) {
      expect(project.scientificQuestion.length).toBeGreaterThan(15);
      expect(project.limitations.length).toBeGreaterThan(0);
    }
  });
});
