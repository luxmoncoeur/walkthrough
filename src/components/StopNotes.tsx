"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type InferUITools, type UIDataTypes, type UIMessage } from "ai";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OFFLINE, userMessage } from "@/lib/errors";
import { githubUrl } from "@/lib/githubUrl";
import type { Lang } from "@/lib/languages";
import AiText from "./AiText";
import { useRetryOnce } from "@/lib/useRetryOnce";
import { resolveRelated, type Explanation, type explainFile, type KeyLines } from "@/lib/tools/explainFile";

type Message = UIMessage<unknown, UIDataTypes, InferUITools<{ explainFile: ReturnType<typeof explainFile> }>>;

type Props = {
  owner: string;
  repo: string;
  sha: string;
  lang: Lang;
  path: string;
  files: string[];
  /** Explained before: shown as is, with no AI call. */
  saved?: Explanation;
  /** Stops on the route explain themselves; other files wait for a click. */
  auto: boolean;
  onExplained: (path: string, note: Explanation) => void;
  onSelectFile: (path: string) => void;
  onShowLines: (range: KeyLines) => void;
};

// Skipping quickly through stops shouldn't spend an AI call on each one.
const SETTLE_MS = 600;
const linkClass =
  "rounded-sm text-link underline underline-offset-4 decoration-link/40 hover:decoration-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Notes({ note, ...p }: Props & { note: Explanation }) {
  const related = resolveRelated(note.related, p.path, p.files);
  return (
    <div className="space-y-6">
      <AiText lang={p.lang}>{note.explanation}</AiText>
      {note.keyLines.length > 0 && (
        <section aria-labelledby="key-lines">
          <h3 id="key-lines" className="font-bold">
            Lines to read
          </h3>
          <ul className="mt-2 space-y-4">
            {note.keyLines.map((range) => {
              const label = range.start === range.end ? `Line ${range.start}` : `Lines ${range.start}–${range.end}`;
              return (
                <li key={`${range.start}-${range.end}`} className="border-l-[3px] border-primary pl-3">
                  <span className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => p.onShowLines(range)}
                      className="min-h-6 rounded-sm font-bold text-primary tabular-nums underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {label}
                    </button>
                    <a
                      href={githubUrl(p.owner, p.repo, p.sha, p.path, range)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${label} on GitHub`}
                      className="grid size-6 place-items-center rounded-sm text-link hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </a>
                  </span>
                  <AiText lang={p.lang} className="text-muted-foreground">
                    {range.note}
                  </AiText>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {related.length > 0 && (
        <section aria-labelledby="related-files">
          <h3 id="related-files" className="font-bold">
            Connects to
          </h3>
          <ul className="mt-1 space-y-1">
            {related.map((file) => (
              <li key={file}>
                <button type="button" onClick={() => p.onSelectFile(file)} className={`min-h-6 text-left break-all ${linkClass}`}>
                  {file}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-sm text-muted-foreground">
        {note.linesRead < note.totalLines &&
          `Explained from the first ${note.linesRead} of ${note.totalLines.toLocaleString("en")} lines. `}
        Written by AI. Check it against the code.
      </p>
    </div>
  );
}

function Generate(p: Props) {
  const { owner, repo, sha, lang, path, auto, onExplained } = p;
  const { messages, sendMessage, regenerate, status, error: chatError } = useChat<Message>({
    id: `explain:${owner}/${repo}@${sha}:${path}:${lang}`,
    transport: new DefaultChatTransport({
      api: "/api/explain",
      body: { owner, repo, ref: sha, path, lang },
      prepareSendMessagesRequest: ({ body }) => ({ body: body ?? {} }),
    }),
  });
  const error = useRetryOnce(chatError, regenerate);
  const [started, setStarted] = useState(auto);
  const [offline, setOffline] = useState(false);
  const request = `Explain ${path}`;

  useEffect(() => {
    if (!started) return;
    const id = setTimeout(
      () => {
        if (!navigator.onLine) return setOffline(true);
        void sendMessage({ text: request });
      },
      auto ? SETTLE_MS : 0,
    );
    return () => clearTimeout(id);
  }, [started, auto, sendMessage, request]);

  const last = messages.at(-1);
  const part = last?.role === "assistant" ? last.parts.find((x) => x.type === "tool-explainFile") : undefined;
  const output = part?.state === "output-available" ? part.output : undefined;
  useEffect(() => {
    if (output) onExplained(path, output);
  }, [output, onExplained, path]);

  // Locks against double clicks: regenerate doesn't flip the status synchronously.
  const retrying = useRef(false);
  function retry() {
    if (retrying.current) return;
    if (!navigator.onLine) return setOffline(true);
    setOffline(false);
    retrying.current = true;
    void (messages.length ? regenerate() : sendMessage({ text: request })).finally(() => {
      retrying.current = false;
    });
  }

  if (output) return <Notes {...p} note={output} />;
  if (!started) {
    return (
      <div>
        <p className="text-muted-foreground">This file isn&apos;t a stop on the route.</p>
        <Button type="button" size="lg" className="mt-3" onClick={() => setStarted(true)}>
          Explain this file
        </Button>
      </div>
    );
  }
  const message = offline
    ? OFFLINE
    : part?.state === "output-error"
      ? userMessage(part.errorText)
      : error
        ? userMessage(error)
        : status === "ready" && last?.role === "assistant"
          ? "The AI finished without explaining this file."
          : undefined;
  if (message) {
    return (
      <div role="alert" className="border-l-[3px] border-destructive pl-3">
        <p className="font-bold text-destructive">Couldn&apos;t explain this file</p>
        <p className="mt-1">{message}</p>
        <p className="mt-1 text-sm text-muted-foreground">You can still read the code and move on.</p>
        <Button type="button" variant="outline" size="lg" onClick={retry} className="mt-3 border-input">
          Try the explanation again
        </Button>
      </div>
    );
  }
  const draft = part?.state === "input-streaming" || part?.state === "input-available" ? part.input?.explanation : undefined;
  return (
    <div>
      <p role="status" className="text-sm text-muted-foreground">
        Reading the code…
      </p>
      {draft && (
        <AiText lang={lang} className="mt-3">
          {draft}
        </AiText>
      )}
      <div aria-hidden="true" className="mt-4 space-y-2.5">
        {[90, 100, 70, 85].map((w) => (
          <Skeleton key={w} className="h-4" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

/** What this file does, which lines matter, and what it connects to. Mount with a key per file. */
export default function StopNotes(props: Props) {
  return props.saved ? <Notes {...props} note={props.saved} /> : <Generate {...props} />;
}
