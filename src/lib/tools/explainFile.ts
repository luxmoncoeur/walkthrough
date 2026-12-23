import { tool } from "ai";
import { z } from "zod";

/** The model's free quota is small (8K tokens a minute), so only the start of a long file is sent. */
export const MAX_EXPLAIN_CHARS = 8_000;
const MAX_KEY_LINES = 4;

export type KeyLines = { start: number; end: number; note: string };
export type Explanation = {
  explanation: string;
  keyLines: KeyLines[];
  related: string[];
  /** Lines the model saw, out of the file's total. */
  linesRead: number;
  totalLines: number;
};

export const explainInputSchema = z.object({
  explanation: z.string().describe("2-4 short sentences: what this file does and its role in the project"),
  keyLines: z
    .array(
      z.object({
        start: z.number().int().describe("First line number of the range"),
        end: z.number().int().describe("Last line number of the range"),
        note: z.string().describe("1-2 short sentences: what these lines do and why they matter"),
      }),
    )
    .describe("The 2-4 most important line ranges, top to bottom, at most 15 lines each"),
  related: z
    .array(z.string())
    .describe("Files of this repository that the code imports or refers to, as written in the code. Never packages."),
});

/** Cuts at a line break under `max` characters and prefixes each line with its number, so the model can cite lines. */
export function numberLines(text: string, max = MAX_EXPLAIN_CHARS) {
  const all = text.replace(/\r?\n$/, "").split(/\r?\n/);
  let size = 0;
  let count = 0;
  while (count < all.length && size + all[count].length + 1 <= max) size += all[count++].length + 1;
  // Minified file: even the first line is over the limit, so send part of it.
  const lines = count ? all.slice(0, count) : [all[0].slice(0, max)];
  return {
    numbered: lines.map((line, i) => `${i + 1}| ${line}`).join("\n"),
    linesRead: lines.length,
    totalLines: all.length,
  };
}

/** Drops ranges outside the lines the model saw, fixes reversed or overlong ones, and sorts top to bottom. */
export function clampKeyLines(ranges: KeyLines[], linesRead: number): KeyLines[] {
  return ranges
    .map(({ start, end, note }) => ({ start: Math.min(start, end), end: Math.max(start, end), note }))
    .filter((r) => r.start >= 1 && r.start <= linesRead && r.note.trim())
    .map((r) => ({ ...r, end: Math.min(r.end, linesRead) }))
    .slice(0, MAX_KEY_LINES)
    .sort((a, b) => a.start - b.start);
}

const stem = (path: string) => path.replace(/\.[^./]+$/, "");

/** Turns import specifiers ("./types.js", "@/lib/db", "src/a.ts") into real repo paths; unknown ones are dropped. */
export function resolveRelated(specifiers: string[], from: string, files: string[]): string[] {
  const found = specifiers.map((raw) => {
    let path = raw.trim();
    const relative = path.startsWith(".");
    if (relative) {
      const parts = from.split("/").slice(0, -1);
      for (const s of path.split("/")) {
        if (s === "..") parts.pop();
        else if (s && s !== ".") parts.push(s);
      }
      path = parts.join("/");
    } else {
      path = path.replace(/^(@\/|~\/|\/)/, "");
    }
    if (!path) return undefined;
    const targets = [path, stem(path), `${path}/index`];
    const matches = (file: string) => targets.includes(file) || targets.includes(stem(file));
    const exact = files.find((f) => f === path) ?? files.find(matches);
    if (exact || relative || !path.includes("/")) return exact;
    // Aliases and package roots ("@/lib/db", "app/models/user"): accept only an unambiguous ending.
    const ending = files.filter((f) => targets.some((t) => f.endsWith(`/${t}`) || stem(f).endsWith(`/${t}`)));
    return ending.length === 1 ? ending[0] : undefined;
  });
  return [...new Set(found)].filter((f): f is string => !!f && f !== from).slice(0, 6);
}

export function explainFile(linesRead: number, totalLines: number) {
  return tool({
    description: "Record the explanation of the file.",
    inputSchema: explainInputSchema,
    execute: async ({ explanation, keyLines, related }): Promise<Explanation> => {
      if (!explanation.trim()) throw new Error("The AI model didn't write an explanation.");
      return { explanation, keyLines: clampKeyLines(keyLines, linesRead), related, linesRead, totalLines };
    },
  });
}
