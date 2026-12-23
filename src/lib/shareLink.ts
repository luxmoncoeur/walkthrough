import { z } from "zod";
import { shaSchema } from "./schemas";
import { MAX_STEPS, type TourPlan } from "./tools/planTour";

const PREFIX = "#tour=";

// Short keys keep the link short. Owner, repo and language are in the URL itself.
const sharedSchema = z.object({
  c: shaSchema,
  s: z.string().max(2000),
  t: z.array(z.tuple([z.string().min(1).max(1000), z.string().max(1000)])).min(1).max(MAX_STEPS),
});

export type SharedPlan = TourPlan & { sha: string };

/** The plan as a URL fragment, which browsers never send to a server. */
export function encodeShare({ sha, summary, steps }: SharedPlan): string {
  const json = JSON.stringify({ c: sha, s: summary, t: steps.map((s) => [s.path, s.reason]) });
  const binary = Array.from(new TextEncoder().encode(json), (b) => String.fromCharCode(b)).join("");
  return PREFIX + btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export const isShare = (hash: string) => hash.startsWith(PREFIX);

/** Anyone can edit a link, so its content is validated; null when it is damaged. */
export function decodeShare(hash: string): SharedPlan | null {
  try {
    const binary = atob(hash.slice(PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    const json = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
    const { c, s, t } = sharedSchema.parse(JSON.parse(json));
    return { sha: c, summary: s, steps: t.map(([path, reason]) => ({ path, reason })) };
  } catch {
    return null;
  }
}
