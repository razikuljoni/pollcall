import Link from "next/link";
import { Header } from "@/components/Header";

export default function NotFound() {
  return (
    <div className="min-h-full">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-12">
        <section className="rounded-3xl border-2 border-ink bg-surface p-8 text-center shadow-[4px_4px_0_var(--ink)]">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">404</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight">
            Page not found
          </h1>
          <p className="mt-2 text-sm text-muted">
            That route does not exist, or the poll link is incomplete.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-full border-2 border-ink bg-action px-5 py-2.5 text-sm font-bold text-white shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
            >
              Back to dashboard
            </Link>
            <Link
              href="/new"
              className="rounded-full border-2 border-ink bg-surface px-5 py-2.5 text-sm font-bold shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
            >
              Create a poll
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
