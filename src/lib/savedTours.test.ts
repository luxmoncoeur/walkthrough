// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findTour, MAX_TOURS, parseTours, removeTour, saveTour, type Tour } from "./savedTours";

const tour = (over: Partial<Tour> = {}): Tour => ({
  owner: "o",
  repo: "r",
  lang: "en",
  sha: "a".repeat(40),
  defaultBranch: "main",
  totalFiles: 1,
  files: ["a.ts"],
  truncated: false,
  summary: "A project.",
  steps: [{ path: "a.ts", reason: "Start." }],
  stop: 0,
  visited: [],
  notes: {},
  savedAt: 1,
  ...over,
});
const stored = () => parseTours(localStorage.getItem("walkthrough:tours"));

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("parseTours", () => {
  const rows: [string, string | null, number][] = [
    ["nothing stored", null, 0],
    ["broken JSON", "{oops", 0],
    ["not a list", '{"a":1}', 0],
    ["one bad entry among good ones", JSON.stringify([tour(), { owner: "x" }]), 1],
  ];
  it.each(rows)("%s", (_, raw, count) => expect(parseTours(raw)).toHaveLength(count));
});

describe("saving", () => {
  it("replaces the same tour, newest first, and keeps shared and other-language tours apart", () => {
    saveTour(tour());
    saveTour(tour({ lang: "ja" }));
    saveTour(tour({ share: "#tour=x" }));
    saveTour(tour({ owner: "O", stop: 1 }));
    expect(stored().map((t) => [t.lang, t.share, t.stop])).toEqual([
      ["en", undefined, 1],
      ["en", "#tour=x", 0],
      ["ja", undefined, 0],
    ]);
    removeTour(tour({ lang: "ja" }));
    expect(findTour(tour({ lang: "ja" }))).toBeUndefined();
  });

  it(`keeps the newest ${MAX_TOURS}`, () => {
    for (let i = 0; i <= MAX_TOURS; i++) saveTour(tour({ repo: `r${i}` }));
    expect(stored()).toHaveLength(MAX_TOURS);
    expect(stored()[0].repo).toBe(`r${MAX_TOURS}`);
  });

  it("does not throw when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(() => saveTour(tour())).not.toThrow();
    expect(findTour(tour())).toBeUndefined();
  });
});
