"use client";

import { X } from "lucide-react";
import { LANGUAGES, tourHref } from "@/lib/languages";
import { removeTour, tourId, useSavedTours } from "@/lib/savedTours";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Tours saved in this browser. Renders nothing until there is one. */
export default function RecentTours() {
  const tours = useSavedTours();
  if (tours.length === 0) return null;
  return (
    <section aria-labelledby="recent-heading" className="mt-14">
      <h2 id="recent-heading" className="font-heading text-title font-bold">
        Pick up where you left off
      </h2>
      <ul className="mt-3 divide-y border-y">
        {tours.map((tour) => {
          const done = tour.stop >= tour.steps.length;
          const name = `${tour.owner}/${tour.repo}`;
          return (
            <li key={tourId(tour)} className="flex items-center gap-3">
              {/* A plain link: a shared tour's fragment is read on page load. */}
              <a
                href={tourHref(tour.owner, tour.repo, tour.lang) + (tour.share ?? "")}
                className={`flex min-h-12 min-w-0 flex-1 flex-wrap items-center gap-x-4 rounded-sm py-2 underline-offset-4 hover:underline ${focusRing}`}
              >
                <span className="font-bold break-all">{name}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {done ? "Finished" : `Stop ${tour.stop + 1} of ${tour.steps.length}`}
                  {tour.lang !== "en" && `, in ${LANGUAGES[tour.lang].name}`}
                  {tour.share && ", shared with you"}
                </span>
              </a>
              <button
                type="button"
                onClick={() => removeTour(tour)}
                aria-label={`Remove ${name} (${LANGUAGES[tour.lang].name}${tour.share ? ", shared" : ""})`}
                className={`grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground ${focusRing}`}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-sm text-muted-foreground">Saved only in this browser.</p>
    </section>
  );
}
