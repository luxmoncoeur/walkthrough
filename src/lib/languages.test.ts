import { describe, expect, it } from "vitest";
import { detectLang, toLang, tourHref } from "./languages";

describe("toLang", () => {
  const rows: [unknown, string][] = [["fil", "fil"], ["zh-Hans", "zh-Hans"], ["xx", "en"], [null, "en"], ["toString", "en"]];
  it.each(rows)("%j → %s", (input, expected) => expect(toLang(input)).toBe(expected));
});

describe("detectLang", () => {
  const rows: [string, string][] = [
    ["en-US", "en"],
    ["pt-BR", "pt"],
    ["fil-PH", "fil"],
    ["tl", "fil"],
    ["zh-CN", "zh-Hans"],
    ["zh-Hans-SG", "zh-Hans"],
    ["zh-TW", "en"],
    ["de", "en"],
  ];
  it.each(rows)("%s → %s", (tag, expected) => expect(detectLang(tag)).toBe(expected));
});

it("tourHref leaves the default language out", () => {
  expect(tourHref("a", "b.js", "en")).toBe("/tour/a/b.js");
  expect(tourHref("a", "b", "ar")).toBe("/tour/a/b?lang=ar");
});
