import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** The mark: a trail with a stop behind, a dashed stretch, and the stop you are at. */
function RouteMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" className="size-7 text-primary" fill="none" stroke="currentColor" strokeWidth="2.5">
      <circle cx="6" cy="22" r="3.25" />
      <path d="M9.5 21.5c7-1 1.5-9 8.5-11.5" strokeDasharray="3.5 2.5" />
      <circle cx="21.5" cy="7" r="4.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function Header() {
  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-[88rem] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 rounded-sm font-heading text-xl font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <RouteMark />
          Walkthrough
        </Link>
        <nav aria-label="Main">
          <Link href="/about" className={buttonVariants({ variant: "ghost", size: "lg", className: "px-3" })}>
            How it works
          </Link>
        </nav>
      </div>
    </header>
  );
}
