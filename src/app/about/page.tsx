import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How Walkthrough plans a tour of a GitHub repo, explains each file, and where its limits are.",
};

const steps = [
  {
    title: "It plans a route",
    body: "The AI reads the repository's file list and the start of its README, then picks 5 to 8 files and puts them in reading order. Every pick is checked against the real file list.",
  },
  {
    title: "It reads each file when you reach it",
    body: "At every stop the AI gets the file itself. It explains what the file does, marks up to four line ranges worth reading, and lists the files it connects to.",
  },
  {
    title: "It remembers your progress",
    body: "Your stops and explanations are saved in this browser, so coming back is instant. You can copy a link that opens the same stops at the same commit for someone else.",
  },
];

const limits = [
  "Only public GitHub repositories work.",
  "Long files are explained from their first 8,000 characters. The page says so when that happens.",
  "In repositories with more than 300 files, the route is chosen from a selection of 300 that favors source code.",
  "The AI can be wrong. Line links are there so you can check it against the code.",
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-heading text-display-sm font-bold">How it works</h1>
      <ol className="mt-8 max-w-[65ch]">
        {steps.map((step, i) => (
          <li key={step.title} className="relative flex gap-4 pb-8 last:pb-0">
            {i < steps.length - 1 && (
              <span aria-hidden="true" className="absolute top-7 bottom-0 left-[13px] border-l-2 border-primary" />
            )}
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-primary text-xs font-bold text-primary"
            >
              {i + 1}
            </span>
            <div>
              <h2 className="font-heading text-title font-bold">{step.title}</h2>
              <p className="mt-1 text-pretty">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <h2 className="mt-12 font-heading text-title font-bold">Limits</h2>
      <ul className="mt-3 max-w-[65ch] list-disc space-y-1.5 pl-5">
        {limits.map((limit) => (
          <li key={limit}>{limit}</li>
        ))}
      </ul>
    </div>
  );
}
