import { Check } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type DraftStep = { path?: string; reason?: string };

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The route: stops joined by a line that is dashed ahead and solid where you have been.
 * Steps stream in while the model writes them; they only become buttons once final,
 * because a half-streamed path would point at a file that doesn't exist.
 */
export default function TourSteps({
  steps,
  final,
  selected,
  visited = [],
  onSelect,
}: {
  steps: DraftStep[];
  final: boolean;
  selected?: string;
  visited?: string[];
  onSelect: (path: string) => void;
}) {
  const placeholders = final ? 0 : Math.max(1, 5 - steps.length);
  return (
    <nav aria-label="Tour steps">
      <ol>
        {steps.map((step, i) => {
          if (!step.path) return null;
          const parts = step.path.split("/");
          const name = parts.pop();
          const isSelected = final && step.path === selected;
          const seen = final && visited.includes(step.path);
          const walked = seen && visited.includes(steps[i + 1]?.path ?? "");
          const body = (
            <>
              <span
                aria-hidden="true"
                className={`relative z-10 grid size-7 place-items-center rounded-full border-2 text-xs font-bold tabular-nums ${isSelected ? "border-primary bg-primary text-primary-foreground" : seen ? "border-primary bg-background text-primary" : "border-input bg-background text-muted-foreground"}`}
              >
                {seen && !isSelected ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              {/* Spans, not <p>: buttons may only hold phrasing content. */}
              <span className="block min-w-0 pt-0.5">
                <span className={`block leading-snug break-all ${isSelected ? "font-bold" : "font-medium"}`}>
                  <span className="sr-only">Stop {i + 1}: </span>
                  {name}
                  {seen && !isSelected && <span className="sr-only"> (visited)</span>}
                </span>
                <span className="block text-xs break-all text-muted-foreground">
                  {parts.join("/") || "top level"}
                </span>
                {!final && step.reason && (
                  <span dir="auto" className="mt-1 block text-sm text-pretty text-muted-foreground">{step.reason}</span>
                )}
              </span>
            </>
          );
          const box = "grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 rounded-lg py-2 pr-2 text-left";
          return (
            <li key={i} className="relative motion-safe:animate-fade-in">
              {i < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-9 -bottom-2 left-[13px] border-l-2 ${walked ? "border-solid border-primary" : "border-dashed border-input"}`}
                />
              )}
              {final ? (
                <button
                  type="button"
                  aria-current={isSelected ? "step" : undefined}
                  onClick={() => onSelect(step.path!)}
                  className={`${box} group hover:[&>span:last-child]:underline underline-offset-4 ${focusRing}`}
                >
                  {body}
                </button>
              ) : (
                <div className={box}>{body}</div>
              )}
            </li>
          );
        })}
        {Array.from({ length: placeholders }, (_, i) => (
          <li key={`placeholder-${i}`} aria-hidden="true" className="flex gap-3 py-2">
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <span className="flex-1 space-y-2 pt-1">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
