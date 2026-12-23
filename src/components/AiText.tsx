import type { Lang } from "@/lib/languages";

/** AI-written text: right language and direction, with `backticks` shown as code. Always plain text, never HTML. */
export default function AiText({ lang, className = "", children }: { lang: Lang; className?: string; children: string }) {
  return (
    <p lang={lang} dir="auto" className={`text-pretty ${className}`}>
      {children.split(/`([^`]+)`/).map((part, i) =>
        i % 2 ? (
          <code key={i} dir="ltr" className="font-mono text-[0.875em] break-words">
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </p>
  );
}
