import { describe, expect, it } from "vitest";
import { clampKeyLines, numberLines, resolveRelated } from "./explainFile";

describe("numberLines", () => {
  it("numbers lines and ignores the final newline", () => {
    expect(numberLines("a\r\nb\n")).toEqual({ numbered: "1| a\n2| b", linesRead: 2, totalLines: 2 });
  });
  it("cuts at a line break under the limit", () => {
    expect(numberLines("aaaa\nbbbb\ncccc", 10)).toEqual({ numbered: "1| aaaa\n2| bbbb", linesRead: 2, totalLines: 3 });
  });
  it("sends part of a line that is over the limit by itself", () => {
    expect(numberLines("x".repeat(50), 10).numbered).toBe(`1| ${"x".repeat(10)}`);
  });
});

describe("clampKeyLines", () => {
  const n = "note";
  const rows: [string, [number, number][], [number, number][]][] = [
    ["keeps valid ranges, sorted", [[5, 6], [1, 2]], [[1, 2], [5, 6]]],
    ["trims an end past the lines read", [[8, 99]], [[8, 10]]],
    ["drops ranges outside the file", [[11, 12], [0, 3]], []],
    ["fixes a reversed range", [[6, 4]], [[4, 6]]],
    ["keeps the first four the model gave", [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]], [[1, 1], [2, 2], [3, 3], [4, 4]]],
  ];
  it.each(rows)("%s", (_, input, expected) => {
    const ranges = input.map(([start, end]) => ({ start, end, note: n }));
    expect(clampKeyLines(ranges, 10).map((r) => [r.start, r.end])).toEqual(expected);
  });
  it("drops empty notes", () => expect(clampKeyLines([{ start: 1, end: 1, note: " " }], 10)).toEqual([]));
});

describe("resolveRelated", () => {
  const files = ["package.json", "src/a.ts", "src/lib/db.ts", "src/lib/index.ts", "src/ui/index.tsx", "app/models/user.py", "x/util.ts", "y/util.ts"];
  const rows: [string, string, string | undefined][] = [
    ["relative without extension", "./lib/db", "src/lib/db.ts"],
    [".js specifier for a .ts file", "./lib/db.js", "src/lib/db.ts"],
    ["parent folder", "../package.json", "package.json"],
    ["folder index", "./lib", "src/lib/index.ts"],
    ["alias", "@/lib/db", "src/lib/db.ts"],
    ["alias to a folder index", "@/ui", undefined],
    ["full repo path", "app/models/user.py", "app/models/user.py"],
    ["package", "react", undefined],
    ["scoped package", "@scope/pkg", undefined],
    ["missing relative file", "./nope", undefined],
    ["the file itself", "./a", undefined],
    ["empty", " ", undefined],
  ];
  it.each(rows)("%s: %j → %s", (_, specifier, expected) => {
    expect(resolveRelated([specifier], "src/a.ts", files)).toEqual(expected ? [expected] : []);
  });
  it("skips an ambiguous alias and removes duplicates", () => {
    expect(resolveRelated(["lib/util", "./lib/db", "@/lib/db"], "src/a.ts", files)).toEqual(["src/lib/db.ts"]);
  });
});
