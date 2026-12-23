"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { githubUrl } from "@/lib/githubUrl";
import { saveTour, type Tour } from "@/lib/savedTours";
import { encodeShare } from "@/lib/shareLink";
import type { Explanation } from "@/lib/tools/explainFile";
import AiText from "./AiText";
import CodePanel from "./CodePanel";
import FileTree from "./FileTree";
import ShareButton from "./ShareButton";
import StopNotes from "./StopNotes";
import TourSteps from "./TourSteps";

const CONTRIBUTING = /^(\.github\/|docs\/)?contributing(\.\w+)?$/i;
const linkClass =
  "rounded-sm text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const summaryClass =
  "flex min-h-11 cursor-pointer gap-1.5 items-center rounded-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

// The flex summary drops the native marker, so it brings its own.
const Marker = () => (
  <ChevronRight aria-hidden="true" className="size-4 transition-transform in-open:rotate-90 motion-reduce:transition-none" />
);

const withVisit = (tour: Tour, stop: number): Tour => {
  const path = tour.steps[stop]?.path;
  return { ...tour, stop, visited: path && !tour.visited.includes(path) ? [...tour.visited, path] : tour.visited };
};

function Finish({ tour }: { tour: Tour }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The Next button that led here is gone, so give focus a place to land.
  useEffect(() => heading.current?.focus(), []);
  const skipped = tour.steps.length - tour.visited.length;
  const guide = tour.files.find((f) => CONTRIBUTING.test(f));
  return (
    <section className="max-w-[60ch] py-4">
      <h2 ref={heading} tabIndex={-1} className="font-heading text-display-sm font-bold outline-none">
        End of the route
      </h2>
      <p className="mt-4 text-lg text-pretty">
        {skipped > 0
          ? `You skipped ${skipped} ${skipped === 1 ? "stop" : "stops"}. They stay unchecked on the route if you want to go back.`
          : "You've read every stop. A small change of your own is the best way to make it stick."}
      </p>
      <ul className="mt-6 space-y-3">
        {guide && (
          <li>
            <a href={githubUrl(tour.owner, tour.repo, tour.sha, guide)} target="_blank" rel="noreferrer" className={linkClass}>
              Read the contributing guide
            </a>
          </li>
        )}
        <li>
          <a
            href={`https://github.com/${tour.owner}/${tour.repo}/contribute`}
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            Find beginner-friendly issues on GitHub
          </a>
        </li>
      </ul>
      <div className="mt-8">
        <ShareButton hash={tour.share ?? encodeShare(tour)} />
      </div>
    </section>
  );
}

/** A planned tour: the route, one stop's notes and code, and Previous / Next. Progress is saved as you go. */
export default function TourView({ initial }: { initial: Tour }) {
  const [tour, setTour] = useState(() => withVisit(initial, initial.stop));
  // A file opened from the tree or from "Connects to", off the route.
  const [file, setFile] = useState<string>();
  const [target, setTarget] = useState<{ start: number; end: number }>();
  const top = useRef<HTMLDivElement>(null);
  const [routeOpen, setRouteOpen] = useState(false);

  useEffect(() => saveTour({ ...tour, savedAt: Date.now() }), [tour]);

  const { steps, stop } = tour;
  const finished = !file && stop >= steps.length;
  const path = file ?? steps[stop]?.path;
  const reason = steps.find((s) => s.path === path)?.reason;

  function move() {
    setTarget(undefined);
    setRouteOpen(false);
    // Only when scrolled past the top: a new stop starts at its beginning.
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView();
  }
  function goTo(next: number) {
    setFile(undefined);
    setTour((t) => withVisit(t, Math.max(0, Math.min(next, steps.length))));
    move();
  }
  function open(next: string) {
    const index = steps.findIndex((s) => s.path === next);
    if (index >= 0) return goTo(index);
    setFile(next);
    move();
  }
  const onExplained = useCallback(
    (p: string, note: Explanation) => setTour((t) => ({ ...t, notes: { ...t.notes, [p]: note } })),
    [],
  );

  const position = file
    ? "Off the route"
    : finished
      ? "End of the route"
      : `Stop ${stop + 1} of ${steps.length}`;

  const route = (
    <>
      <TourSteps
        steps={steps}
        final
        selected={path}
        visited={tour.visited}
        onSelect={open}
      />
      <details className="mt-4 border-t pt-2">
        <summary className={summaryClass}>
          <Marker />
          All files</summary>
        <FileTree
          files={tour.files}
          totalFiles={tour.totalFiles}
          truncated={tour.truncated}
          selected={path}
          onSelectFile={open}
        />
      </details>
    </>
  );

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <AiText lang={tour.lang} className="max-w-[70ch] text-lg">
          {tour.summary}
        </AiText>
        {!finished && <ShareButton hash={tour.share ?? encodeShare(tour)} />}
      </div>
      {/* Fills the screen, so Previous and Next stay put however short a stop is. */}
      <div ref={top} className="flex min-h-dvh flex-col">
      <div className="grid gap-x-10 gap-y-8 pt-4 pb-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Phones: the route folds away so the stop comes first. */}
        <details
          open={routeOpen}
          onToggle={(e) => setRouteOpen(e.currentTarget.open)}
          className="rounded-lg border bg-card px-4 py-1 lg:hidden"
        >
          <summary className={summaryClass}>
            <Marker />
            Route and files</summary>
          <div className="pb-3">{routeOpen && route}</div>
        </details>
        <div className="max-lg:hidden">{route}</div>

        {finished ? (
          <Finish tour={tour} />
        ) : (
          <div className="grid min-w-0 items-start gap-x-8 gap-y-6 xl:grid-cols-[21rem_minmax(0,1fr)]">
            <section aria-labelledby="stop-heading" className="min-w-0">
              <h2 id="stop-heading" className="font-heading text-title font-bold break-all">
                {path.split("/").pop()}
              </h2>
              {reason && (
                <AiText lang={tour.lang} className="mt-1 text-muted-foreground">
                  {reason}
                </AiText>
              )}
              <div className="mt-5 max-w-[65ch]">
                <StopNotes
                  key={path}
                  owner={tour.owner}
                  repo={tour.repo}
                  sha={tour.sha}
                  lang={tour.lang}
                  path={path}
                  files={tour.files}
                  saved={tour.notes[path]}
                  auto={!file}
                  onExplained={onExplained}
                  onSelectFile={open}
                  onShowLines={({ start, end }) => setTarget({ start, end })}
                />
              </div>
            </section>
            <CodePanel
              owner={tour.owner}
              repo={tour.repo}
              gitRef={tour.sha}
              path={path}
              keyLines={tour.notes[path]?.keyLines}
              target={target}
            />
          </div>
        )}
      </div>

      <div
        role="group"
        aria-label="Move along the route"
        data-tour-bar
        className="sticky bottom-0 z-20 mt-auto flex items-center gap-3 border-t bg-background py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <Button
          type="button"
          variant="outline"
          size="lg"
          aria-disabled={!file && stop === 0}
          onClick={() => (file ? goTo(stop) : goTo(stop - 1))}
          className="border-input aria-disabled:border-border aria-disabled:text-muted-foreground"
        >
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />
          {file ? "Back to the route" : "Previous"}
        </Button>
        <p aria-live="polite" className="min-w-0 flex-1 truncate text-center text-sm tabular-nums">
          {position}
          {!file && !finished && <span className="max-sm:sr-only">: {path.split("/").pop()}</span>}
        </p>
        {!file && !finished && (
          <Button type="button" size="lg" onClick={() => goTo(stop + 1)}>
            {stop === steps.length - 1 ? "Finish" : "Next"}
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        )}
      </div>
      </div>
    </div>
  );
}
