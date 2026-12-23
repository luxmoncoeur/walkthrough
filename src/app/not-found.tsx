import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="max-w-xl sm:mt-8">
      <h1 className="font-heading text-display-sm font-bold">Page not found</h1>
      <p className="mt-4 text-muted-foreground">
        There is no page at this address (404). Check the link, or start a new tour.
      </p>
      <Link
        href="/"
        className={buttonVariants({ size: "lg", className: "mt-8" })}
      >
        Back to home
      </Link>
    </section>
  );
}
