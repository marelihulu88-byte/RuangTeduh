import { describe, expect, it } from "vitest";
import { paginateContent } from "./pagination";

describe("paginateContent", () => {
  it("returns a helpful placeholder for empty content", () => {
    expect(paginateContent("")).toEqual(["Belum ada isi untuk karya ini."]);
    expect(paginateContent("   ")).toEqual(["Belum ada isi untuk karya ini."]);
  });

  it("keeps short paragraphs together", () => {
    const result = paginateContent("Paragraf pertama.\n\nParagraf kedua.");
    expect(result).toHaveLength(1);
    expect(result[0]).toContain("Paragraf pertama.");
    expect(result[0]).toContain("Paragraf kedua.");
  });

  it("splits long paragraphs into pages without losing words", () => {
    const words = Array.from({ length: 95 }, (_, index) => `kata${index}`);
    const source = words.join(" ");
    const result = paginateContent(source, 120);
    expect(result.length).toBeGreaterThan(1);
    expect(result.every((page) => page.length <= 120)).toBe(true);
    expect(result.join(" ").split(/\s+/)).toEqual(words);
  });

  it("enforces a safe minimum page size", () => {
    const source = Array.from({ length: 40 }, (_, index) => `teks${index}`).join(" ");
    const result = paginateContent(source, 10);
    expect(result.length).toBeGreaterThan(1);
    expect(result.every((page) => page.length <= 120)).toBe(true);
  });
});
