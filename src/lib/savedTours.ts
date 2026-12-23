import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { langSchema } from "./languages";
import { repoInputSchema, shaSchema } from "./schemas";
import { MAX_STEPS } from "./tools/planTour";

const KEY = "walkthrough:tours";
export const MAX_TOURS = 12;

const stepsSchema = z
  .array(z.object({ path: z.string().min(1).max(1000), reason: z.string().max(1000) }))
  .min(1)
  .max(MAX_STEPS);

const tourSchema = repoInputSchema.extend({
  lang: langSchema,
  sha: shaSchema,
  defaultBranch: z.string(),
  totalFiles: z.number(),
  files: z.array(z.string()),
  truncated: z.boolean(),
  summary: z.string(),
  steps: stepsSchema,
  /** Index of the current stop; steps.length means the finish screen. */
  stop: z.number().int().min(0).max(MAX_STEPS),
  visited: z.array(z.string()),
  notes: z.record(
    z.string(),
    z.object({
      explanation: z.string(),
      keyLines: z.array(z.object({ start: z.number(), end: z.number(), note: z.string() })),
      related: z.array(z.string()),
      linesRead: z.number(),
      totalLines: z.number(),
    }),
  ),
  /** The link fragment this tour was opened from. Keeps a shared tour separate from your own. */
  share: z.string().optional(),
  savedAt: z.number(),
});

export type Tour = z.infer<typeof tourSchema>;
type TourId = Pick<Tour, "owner" | "repo" | "lang" | "share">;

export const tourId = ({ owner, repo, lang, share = "" }: TourId) =>
  `${owner}/${repo}`.toLowerCase() + `|${lang}|${share}`;

/** Reads stored JSON; anything corrupt or from an older format is skipped, never thrown. */
export function parseTours(raw: string | null | undefined): Tour[] {
  try {
    const list: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((item) => tourSchema.safeParse(item).data ?? []);
  } catch {
    return [];
  }
}

// Storage can be blocked or full. The app then works the same, it just doesn't remember tours.
function read(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

const listeners = new Set<() => void>();
function write(tours: Tour[]) {
  // Over quota: keep dropping the oldest tour until the rest fits.
  for (let n = Math.min(tours.length, MAX_TOURS); n >= 0; n--) {
    try {
      localStorage.setItem(KEY, JSON.stringify(tours.slice(0, n)));
      break;
    } catch {}
  }
  listeners.forEach((notify) => notify());
}

export const findTour = (id: TourId) => parseTours(read()).find((t) => tourId(t) === tourId(id));

/** Saves `tour` as the most recent one. */
export function saveTour(tour: Tour) {
  write([tour, ...parseTours(read()).filter((t) => tourId(t) !== tourId(tour))]);
}

export function removeTour(id: TourId) {
  write(parseTours(read()).filter((t) => tourId(t) !== tourId(id)));
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

/** Saved tours, newest first; empty while rendering on the server. */
export function useSavedTours(): Tour[] {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  return useMemo(() => parseTours(raw), [raw]);
}
