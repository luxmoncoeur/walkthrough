// Home example: one stop of a tour of this repo, drawn like the real tour page. Static, server-rendered.
// Paths and code are real (src/lib/parseRepoUrl.ts lines 9-16), so the example never misrepresents anyone's code.
const FIRST_LINE = 9;
const FOCUS = [13, 14];
const CODE = [
  "export function parseRepoUrl(input: string): ParseRepoUrlResult {",
  "  const trimmed = input.trim();",
  '  if (!trimmed) return { ok: false, error: "Paste a GitHub repository URL." };',
  "",
  "  const withoutQuery = trimmed.split(/[?#]/)[0];",
  "  const hasProtocol = /^https?:\\/\\//i.test(withoutQuery);",
  "  const segments = withoutQuery",
  '    .replace(/^https?:\\/\\//i, "")',
];
const STOPS = [
  { file: "RepoForm.tsx", folder: "src/components", state: "visited" },
  { file: "parseRepoUrl.ts", folder: "src/lib", state: "current" },
  { file: "route.ts", folder: "src/app/api/tour", state: "ahead" },
  { file: "TourView.tsx", folder: "src/components", state: "ahead" },
];

export default function ExampleTour() {
  return (
    <section aria-labelledby="example-heading" className="mt-16 border-t pt-8 sm:mt-20">
      <h2 id="example-heading" className="font-heading text-title font-bold">
        What a stop looks like
      </h2>
      <p className="mt-1 text-muted-foreground">Stop 2 of a tour through Walkthrough&apos;s own code.</p>
      <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[12rem_18rem_minmax(0,1fr)]">
        <ol>
          {STOPS.map(({ file, folder, state }, i) => (
            <li key={file} aria-current={state === "current" ? "step" : undefined} className="relative flex gap-3 py-2">
              {i < STOPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-9 -bottom-2 left-[13px] border-l-2 ${state === "visited" ? "border-primary" : "border-dashed border-input"}`}
                />
              )}
              <span
                aria-hidden="true"
                className={`grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold ${state === "current" ? "border-primary bg-primary text-primary-foreground" : state === "visited" ? "border-primary text-primary" : "border-input text-muted-foreground"}`}
              >
                {i + 1}
              </span>
              <span className="min-w-0 pt-0.5">
                <span className={`block leading-snug break-all ${state === "current" ? "font-bold" : "font-medium"}`}>{file}</span>
                <span className="block text-xs break-all text-muted-foreground">{folder}</span>
              </span>
            </li>
          ))}
        </ol>
        <div>
          <h3 className="font-heading text-title font-bold">parseRepoUrl.ts</h3>
          <p className="mt-2 text-pretty">
            Turns whatever someone pastes into an owner and a repo, or one clear error. Both the form and its tests rely
            on it.
          </p>
          <div className="mt-5 border-l-[3px] border-primary pl-3">
            <p className="font-bold text-primary tabular-nums">Lines 13–14</p>
            <p className="text-pretty text-muted-foreground">
              Drops anything after <code className="font-mono text-sm">?</code> or{" "}
              <code className="font-mono text-sm">#</code>, then checks for http, so a link copied from any GitHub tab
              still works.
            </p>
          </div>
        </div>
        <div className="min-w-0 self-start overflow-hidden rounded-xl border bg-card md:col-span-2 lg:col-span-1">
          <p className="border-b px-4 py-2.5 text-sm font-medium">src/lib/parseRepoUrl.ts</p>
          <pre className="py-4 font-mono text-[0.8125rem] leading-6">
            <code>
              {CODE.map((line, i) => {
                const n = FIRST_LINE + i;
                const focused = n >= FOCUS[0] && n <= FOCUS[1];
                return (
                  // Long lines wrap under their own number instead of being clipped.
                  <span
                    key={n}
                    className={`flex border-l-[3px] pr-4 pl-2 ${focused ? "border-primary bg-key-line" : "border-transparent"}`}
                  >
                    <span aria-hidden="true" className="mr-4 w-5 shrink-0 text-right text-muted-foreground select-none">
                      {n}
                    </span>
                    <span className="min-w-0 break-words whitespace-pre-wrap">{line || " "}</span>
                  </span>
                );
              })}
            </code>
          </pre>
        </div>
      </div>
    </section>
  );
}
