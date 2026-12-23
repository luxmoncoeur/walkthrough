import ExampleTour from "@/components/ExampleTour";
import RecentTours from "@/components/RecentTours";
import RepoForm from "@/components/RepoForm";

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl">
      <section className="max-w-3xl sm:pt-6">
        <h1 className="font-heading text-[2.75rem] leading-none font-bold tracking-[-0.03em] sm:text-display">
          Find your way around any codebase
        </h1>
        <p className="mt-5 max-w-[55ch] text-lg text-pretty">
          Paste a public GitHub repository. Walkthrough picks the files to read first, then explains each one and the
          lines that matter, in your language.
        </p>
        <div className="mt-8">
          <RepoForm />
        </div>
      </section>
      <RecentTours />
      <ExampleTour />
    </div>
  );
}
