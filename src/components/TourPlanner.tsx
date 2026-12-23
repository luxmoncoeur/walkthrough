"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type InferUITools, type UIDataTypes, type UIMessage } from "ai";
import { OFFLINE, userMessage } from "@/lib/errors";
import { toLang, tourHref, type Lang } from "@/lib/languages";
import { findTour, type Tour } from "@/lib/savedTours";
import { decodeShare, isShare } from "@/lib/shareLink";
import type { getRepoTree, RepoTree } from "@/lib/tools/getRepoTree";
import { useRetryOnce } from "@/lib/useRetryOnce";
import { keepKnownPaths, type planTour } from "@/lib/tools/planTour";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import AiText from "./AiText";
import LanguageSelect from "./LanguageSelect";
import TourSteps from "./TourSteps";
import TourView from "./TourView";

type TourMessage = UIMessage<
  unknown,
  UIDataTypes,
  InferUITools<{ getRepoTree: typeof getRepoTree; planTour: ReturnType<typeof planTour> }>
>;

function ErrorCard({
  message,
  note,
  retryLabel,
  onRetry,
  focusRetry,
}: {
  message: string;
  note?: string;
  retryLabel: string;
  onRetry: () => void;
  focusRetry?: boolean;
}) {
  return (
    <Card className="max-w-2xl items-start gap-3 border-l-4 border-destructive px-5 py-5">
      <h2 className="font-heading text-title font-bold">Something went wrong</h2>
      <p className="text-base break-words">{message}</p>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <Button
        type="button"
        onClick={onRetry}
        // After Stop, the Stop button unmounts; this keeps keyboard focus from falling to <body>.
        autoFocus={focusRetry}
        size="lg"
        className="mt-1"
      >
        {retryLabel}
      </Button>
    </Card>
  );
}

const RETRY_LABEL = "Retry generating the tour";
// Shown when retrying after partial output: there is no server-side stream store to resume from.
const STARTS_OVER = "This starts over: it fetches the file tree again, then re-plans the tour.";
const SLOW_AFTER_MS = 8_000;
const STOPPED = "You stopped generating the tour.";

type Repo = { owner: string; repo: string; lang: Lang };

/** Plans a new tour with the AI, streaming the stops in, then hands over to TourView. */
function NewTour({ owner, repo, lang }: Repo) {
  // The server ignores this unless ENABLE_SABOTAGE=1 (see docs/FAILURES.md).
  const sabotage = useSearchParams().get("sabotage") ?? undefined;
  const { messages, sendMessage, regenerate, stop, status, error: chatError } = useChat<TourMessage>({
    id: `tour:${owner}/${repo}:${lang}`,
    transport: new DefaultChatTransport({
      api: "/api/tour",
      body: { owner, repo, lang, sabotage },
      // The server ignores the message history, so don't send it (keeps the body under the route's 10 KB cap).
      prepareSendMessagesRequest: ({ body }) => ({ body: body ?? {} }),
    }),
  });
  const error = useRetryOnce(chatError, regenerate);
  const [offline, setOffline] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Deferred one tick: Strict Mode's simulated unmount clears the first timer (and useChat's
  // cleanup calls chat.stop()), so exactly one request goes out, after the final mount.
  useEffect(() => {
    const id = setTimeout(() => {
      if (!navigator.onLine) return setOffline(true);
      void sendMessage({ text: `Plan a tour of ${owner}/${repo}` });
    }, 0);
    return () => clearTimeout(id);
  }, [sendMessage, owner, repo]);

  // sendMessage/regenerate are async and don't flip status synchronously, so lock against double clicks.
  const retrying = useRef(false);
  function retry() {
    if (retrying.current) return;
    if (!navigator.onLine) return setOffline(true);
    setOffline(false);
    setStopped(false);
    setAttempt((n) => n + 1);
    retrying.current = true;
    // Sabotage hits the first attempt only; retries run clean so the recovery path can be shown.
    const options = { body: { sabotage: null } };
    // Nothing sent yet (we were offline on mount) → first send; otherwise resend only the failed request.
    const request =
      messages.length === 0
        ? sendMessage({ text: `Plan a tour of ${owner}/${repo}` }, options)
        : regenerate(options);
    void request.finally(() => {
      retrying.current = false;
    });
  }

  function cancel() {
    setStopped(true);
    void stop();
  }
  const streaming = (status === "submitted" || status === "streaming") && !stopped;

  const last = messages.at(-1);
  const assistant = last?.role === "assistant" ? last : undefined;
  const treeTool = assistant?.parts.find((p) => p.type === "tool-getRepoTree");
  const planTool = assistant?.parts.find((p) => p.type === "tool-planTour");

  const tree = treeTool?.state === "output-available" ? treeTool.output : undefined;
  const plan = planTool?.state === "output-available" ? planTool.output : undefined;
  const toolError =
    treeTool?.state === "output-error"
      ? userMessage(treeTool.errorText)
      : planTool?.state === "output-error"
        ? userMessage(planTool.errorText)
        : undefined;
  // Timeouts arrive as errors (the route converts them), so a clean finish without a plan means
  // the model skipped a tool or wrote no steps.
  const emptyFinish =
    status === "ready" && assistant && !(tree && plan)
      ? "The AI finished without picking any files to tour."
      : undefined;
  const errorMessage =
    (offline ? OFFLINE : undefined) ?? (stopped ? STOPPED : undefined) ?? toolError ?? (error && userMessage(error)) ?? emptyFinish;

  // Steps stream in as the model writes the planTour input; the validated output replaces them.
  const draftSteps =
    planTool?.state === "input-streaming" || planTool?.state === "input-available"
      ? (planTool.input?.steps ?? []).flatMap((s) => (s ? [s] : []))
      : [];
  const draftSummary = planTool?.state === "input-streaming" || planTool?.state === "input-available" ? planTool.input?.summary : undefined;

  const phase = tree
    ? "tree"
    : errorMessage
      ? "error"
      : treeTool?.state === "input-available"
        ? "fetching"
        : "preparing";

  // One timer per waiting phase of each attempt; "slow" flips only if it is still showing after SLOW_AFTER_MS.
  const waiting = !errorMessage && !plan ? `${attempt}:${phase}` : undefined;
  const [slowPhase, setSlowPhase] = useState<string>();
  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => setSlowPhase(waiting), SLOW_AFTER_MS);
    return () => clearTimeout(id);
  }, [waiting]);
  const slowNote =
    waiting && slowPhase === waiting ? " Still working: big repos can take up to 25 seconds." : "";

  const statusText = errorMessage
    ? `Error: ${errorMessage}`
    : (phase === "preparing"
        ? "Preparing request…"
        : phase === "fetching"
          ? `Fetching file tree for ${owner}/${repo}`
          : plan
            ? `Loaded ${tree!.totalFiles} files. Tour ready: ${plan.steps.length} steps.`
            : `Loaded ${tree!.totalFiles} files. Choosing where to start…`) + slowNote;

  const [view, setView] = useState<Tour>();
  if (tree && plan && !view) {
    const { files, totalFiles, truncated, defaultBranch, sha } = tree;
    setView({
      owner, repo, lang, sha, defaultBranch, files, totalFiles, truncated,
      summary: plan.summary, steps: plan.steps,
      stop: 0, visited: [], notes: {}, savedAt: 0,
    });
  }

  return (
    <section aria-label="Tour plan" className="space-y-8">
      <div className={view ? "sr-only" : "flex min-h-12 items-center justify-between gap-4"}>
        <p aria-live="polite" className="text-muted-foreground">
          {statusText}
        </p>
        {streaming && !view && (
          <Button type="button" variant="outline" size="lg" onClick={cancel} className="border-input">
            Stop generating
          </Button>
        )}
      </div>
      {view ? (
        <TourView initial={view} />
      ) : errorMessage ? (
        <ErrorCard
          message={errorMessage}
          // The model can fail after the tree loaded (e.g. quota hit while planning).
          note={tree && STARTS_OVER}
          retryLabel={RETRY_LABEL}
          onRetry={retry}
          focusRetry={stopped}
        />
      ) : (
        <>
          {/* Reserves the summary's height, so the stops below don't move while it streams in. */}
          <div className="min-h-49 max-w-[70ch] sm:min-h-28">
            {draftSummary ? (
              <AiText lang={lang} className="max-w-[70ch] text-lg">
              {draftSummary}
            </AiText>
            ) : (
              <div aria-hidden="true" className="space-y-3 pt-1.5">
                {[95, 100, 60].map((width) => (
                  <Skeleton key={width} className="h-4" style={{ width: `${width}%` }} />
                ))}
              </div>
            )}
          </div>
          <div className="grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
            <TourSteps steps={draftSteps} final={false} onSelect={() => {}} />
            <div aria-hidden="true" className="hidden space-y-3 rounded-xl border bg-card p-6 lg:block">
              {[45, 70, 30, 60, 80, 40, 55, 25, 65, 50].map((width) => (
                <Skeleton key={width} className="h-4" style={{ width: `${width}%` }} />
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

/** Opens someone else's tour: same stops, same commit, no AI call to plan it. */
function SharedTour({ owner, repo, lang, share }: Repo & { share: string }) {
  const [shared] = useState(() => decodeShare(share));
  const [tour, setTour] = useState<Tour>();
  const [error, setError] = useState(shared ? "" : "This tour link is damaged or incomplete. Ask for a new one.");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!shared) return;
    const controller = new AbortController();
    fetch(`/api/tree?${new URLSearchParams({ owner, repo, ref: shared.sha })}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return setError(userMessage(await res.text()));
        const { files, totalFiles, truncated, defaultBranch, sha }: RepoTree = await res.json();
        const steps = keepKnownPaths(shared.steps, files);
        if (steps.length === 0) return setError("None of the files in this tour link exist in the repository.");
        setTour({
          owner, repo, lang, sha, defaultBranch, files, totalFiles, truncated,
          summary: shared.summary, steps, share,
          stop: 0, visited: [], notes: {}, savedAt: 0,
        });
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setError(userMessage(e));
      });
    return () => controller.abort();
  }, [shared, owner, repo, lang, share, attempt]);

  if (tour) return <TourView initial={tour} />;
  if (error) {
    return (
      <ErrorCard
        message={error}
        note="You can also plan your own tour of this repository."
        retryLabel={shared ? "Open the shared tour again" : "Plan my own tour"}
        onRetry={() => {
          // Dropping the fragment needs a real navigation to re-read the URL.
          if (!shared) return window.location.assign(tourHref(owner, repo, lang));
          setError("");
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  return <Opening />;
}

const Opening = () => (
  <p role="status" className="text-muted-foreground">
    Opening the tour…
  </p>
);

/** Picks where the tour comes from: this browser, a shared link, or a new AI plan. */
function TourSource({ fresh, share, ...repo }: Repo & { fresh: boolean; share?: string }) {
  // Read once: TourView keeps saving, and that must not swap what is on screen.
  const [saved] = useState(() => (fresh ? undefined : findTour({ ...repo, share })));
  if (saved) return <TourView initial={saved} />;
  return share ? <SharedTour {...repo} share={share} /> : <NewTour {...repo} />;
}

const subscribeHash = (notify: () => void) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};

export default function TourPlanner({ owner, repo }: { owner: string; repo: string }) {
  const router = useRouter();
  const lang = toLang(useSearchParams().get("lang"));
  // undefined on the server: only the browser knows the fragment and the saved tours.
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => undefined);
  const share = hash && isShare(hash) ? hash : undefined;
  const [run, setRun] = useState(0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <LanguageSelect value={lang} onChange={(next) => router.push(tourHref(owner, repo, next))} />
        {share ? (
          <p className="text-sm">
            <strong>Shared tour.</strong> Someone else chose these stops.{" "}
            {/* A plain link: dropping the fragment has to reload the page. */}
            <a
              href={tourHref(owner, repo, lang)}
              className="rounded-sm text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Plan my own
            </a>
          </p>
        ) : (
          <Button type="button" variant="link" size="lg" className="px-0 font-normal text-link underline" onClick={() => setRun((n) => n + 1)}>
            Plan again from the latest commit
          </Button>
        )}
      </div>
      {hash === undefined ? (
        <Opening />
      ) : (
        <TourSource key={`${lang}|${share}|${run}`} owner={owner} repo={repo} lang={lang} share={share} fresh={run > 0} />
      )}
    </div>
  );
}
