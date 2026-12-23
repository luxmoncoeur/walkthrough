import { describe, expect, it } from "vitest";
import { decodeShare, encodeShare, isShare } from "./shareLink";

const plan = {
  sha: "a".repeat(40),
  summary: "Sinusuri ang uri ng value. 型チェック 🦄",
  steps: [{ path: "src/a+b/ü.ts", reason: "ابدأ هنا" }],
};
const raw = (value: unknown) => "#tour=" + btoa(JSON.stringify(value));

describe("share links", () => {
  it("round-trips any language, URL-safe", () => {
    const hash = encodeShare(plan);
    expect(isShare(hash)).toBe(true);
    expect(hash).toMatch(/^#tour=[\w-]+$/);
    expect(decodeShare(hash)).toEqual(plan);
  });

  const damaged: [string, string][] = [
    ["empty", "#tour="],
    ["not base64", "#tour=%%%"],
    ["cut off", encodeShare(plan).slice(0, -9)],
    ["bad commit", raw({ c: "main", s: "", t: [["a", "b"]] })],
    ["no stops", raw({ c: plan.sha, s: "", t: [] })],
    ["too many stops", raw({ c: plan.sha, s: "", t: Array(9).fill(["a", "b"]) })],
    ["wrong types", raw({ c: plan.sha, s: "", t: [[1, 2]] })],
  ];
  it.each(damaged)("rejects %s", (_, hash) => expect(decodeShare(hash)).toBeNull());
});
