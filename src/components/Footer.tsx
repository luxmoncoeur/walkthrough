import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-[88rem] flex-wrap items-baseline justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
        <p>Explanations are written by AI from public GitHub code.</p>
        <Link
          href="/health"
          className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Status
        </Link>
      </div>
    </footer>
  );
}
