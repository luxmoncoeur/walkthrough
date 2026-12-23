"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import LanguageSelect from "./LanguageSelect";
import { detectLang, tourHref, type Lang } from "@/lib/languages";
import { parseRepoUrl } from "@/lib/parseRepoUrl";

const EXAMPLES = ["vercel/next.js", "facebook/react", "sindresorhus/is"];

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const neverChanges = () => () => {};

export default function RepoForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [attempted, setAttempted] = useState(false);
  // The browser's language is the default; the server doesn't know it, so it renders English first.
  const detected = useSyncExternalStore(neverChanges, () => detectLang(navigator.language), () => "en" as const);
  const [chosen, setChosen] = useState<Lang>();
  const lang = chosen ?? detected;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = parseRepoUrl(inputRef.current?.value ?? "");
    if (!result.ok) {
      setAttempted(true);
      setError(result.error);
      inputRef.current?.focus();
      return;
    }
    setError("");
    router.push(tourHref(result.owner, result.repo, lang));
  }

  function handleChange(value: string) {
    if (!attempted) return;
    const result = parseRepoUrl(value);
    setError(result.ok ? "" : result.error);
  }

  // Fills the field and submits through the same validation and navigation as typing it.
  function tryExample(repo: string) {
    if (!inputRef.current) return;
    inputRef.current.value = repo;
    formRef.current?.requestSubmit();
  }

  return (
    <div className="max-w-2xl">
      <form ref={formRef} noValidate onSubmit={handleSubmit}>
        <label htmlFor="repo" className="mb-1.5 block font-bold">
          GitHub repository URL
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            ref={inputRef}
            id="repo"
            name="repo"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="github.com/owner/repo"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "repo-error" : undefined}
            onChange={(e) => handleChange(e.target.value)}
            className="h-12 bg-card px-3.5 sm:flex-1 md:text-base"
          />
          <Button type="submit" size="lg" className="h-12 text-base">
            Start the tour
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </div>
        {/* Always mounted so screen readers pick up changes to the live region. */}
        <p
          id="repo-error"
          aria-live="polite"
          className="mt-2 text-sm text-destructive empty:hidden"
        >
          {error}
        </p>
      </form>
      <LanguageSelect value={lang} onChange={setChosen} className="mt-4" />
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <h2 className="text-muted-foreground">Or try</h2>
        <ul className="flex flex-wrap gap-x-4">
          {EXAMPLES.map((repo) => (
            <li key={repo}>
              <button
                type="button"
                onClick={() => tryExample(repo)}
                className={`min-h-11 rounded-sm text-link underline underline-offset-4 ${focusRing}`}
              >
                {repo}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
