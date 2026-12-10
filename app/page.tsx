"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { PollCard } from "@/components/PollCard";
import { exportJson, importJson, migrateLocalPollsToServer, resetToSeed, useStore } from "@/lib/store";
import { TEMPLATES } from "@/lib/templates";

type Tab = "mine" | "closed";

export default function Dashboard() {
  const router = useRouter();
  const store = useStore();
  const [tab, setTab] = useState<Tab>("mine");
  const [importStatus, setImportStatus] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void migrateLocalPollsToServer();
  }, []);

  function submitJoinCode(e: React.FormEvent) {
    e.preventDefault();
    const raw = joinCode.trim();
    if (!raw) return;
    const match = raw.match(/\/p\/([A-Za-z0-9]+)/);
    const code = match ? match[1] : raw;
    router.push(`/p/${encodeURIComponent(code)}`);
  }

  const myPolls = store.polls.filter((p) => p.status === "open" || p.status === "tiebreak");
  const closedPolls = store.polls.filter((p) => p.status === "closed" || p.status === "reveal");
  const shown = tab === "mine" ? myPolls : closedPolls;

  function downloadExport() {
    const blob = new Blob([exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pollcall-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const ok = importJson(text);
    setImportStatus(ok ? "Backup imported." : "That file is not a PollCall backup.");
  }

  return (
    <div className="min-h-full">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Settle it with a <span className="highlight-word">poll</span>
          </h1>
          <p className="text-sm text-muted">Share a short link or join code — no account needed.</p>
        </div>

        <form onSubmit={submitJoinCode} className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-ink bg-surface p-3 shadow-[3px_3px_0_var(--ink)]">
          <label htmlFor="join-code" className="text-sm font-bold">
            Join with code
          </label>
          <input
            id="join-code"
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="e.g. aB3xK9"
            className="min-w-0 flex-1 rounded-xl border-2 border-hairline bg-paper px-3 py-1.5 font-mono text-sm"
          />
          <button
            type="submit"
            className="rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-paper transition-transform hover:-translate-y-0.5"
          >
            Join poll
          </button>
        </form>

        <div className="mt-6 flex gap-2" role="tablist" aria-label="Poll lists">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "mine"}
            onClick={() => setTab("mine")}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
              tab === "mine" ? "bg-tan text-ink" : "text-muted hover:text-ink"
            }`}
          >
            My polls ({myPolls.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "closed"}
            onClick={() => setTab("closed")}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
              tab === "closed" ? "bg-tan text-ink" : "text-muted hover:text-ink"
            }`}
          >
            Closed ({closedPolls.length})
          </button>
        </div>

        {store.polls.length === 0 ? (
          <section className="mt-6 rounded-2xl border-2 border-ink bg-surface p-6 text-center shadow-[3px_3px_0_var(--ink)] sm:p-10" aria-label="First poll onboarding">
            <p className="font-display text-2xl font-extrabold sm:text-3xl">Make your first poll</p>
            <p className="mx-auto mt-2 max-w-md text-muted">
              Ask the crew, share the link, and watch the votes land live. Pick a template to start in seconds — or
              start from scratch.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {TEMPLATES.map((t) => (
                <Link
                  key={t.id}
                  href={`/new?template=${t.id}`}
                  className="rounded-full border-2 border-ink bg-paper px-4 py-2 text-sm font-bold transition-transform hover:-translate-y-0.5"
                >
                  {t.name}
                </Link>
              ))}
            </div>
            <Link
              href="/new"
              className="mt-6 inline-block rounded-full bg-leader px-6 py-3 font-display text-lg font-extrabold text-white shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
            >
              Make your first poll
            </Link>
          </section>
        ) : shown.length === 0 ? (
          <p className="mt-6 rounded-2xl border-2 border-dashed border-hairline bg-surface p-6 text-center text-muted">
            {tab === "mine" ? "Nothing open right now — start a new poll and the crew decides." : "No closed polls yet."}
          </p>
        ) : (
          <div className="mt-6 grid gap-4">
            {shown.map((poll) => (
              <PollCard key={poll.id} poll={poll} votes={store.votes} />
            ))}
          </div>
        )}

        <footer className="mt-12 border-t-2 border-dashed border-hairline pt-6">
          <h2 className="font-display text-lg font-extrabold">Your data, your backup</h2>
          <p className="mt-1 text-sm text-muted">
            Polls live in this browser only (localStorage, key <code className="font-mono">pollcall:v1</code>). Export a
            backup before clearing browser data. Sync works across tabs on this device; there is no server sync in v1.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadExport}
              className="rounded-full border-2 border-ink bg-surface px-4 py-2 text-sm font-bold transition-transform hover:-translate-y-0.5"
            >
              Export backup (JSON)
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-full border-2 border-ink bg-surface px-4 py-2 text-sm font-bold transition-transform hover:-translate-y-0.5"
            >
              Import backup
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Import backup file"
              onChange={(e) => {
                void handleImport(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Reset to the sample pizza-night poll? Your polls will be replaced.")) {
                  resetToSeed();
                  setImportStatus("Reset to the sample poll.");
                }
              }}
              className="rounded-full border-2 border-ink bg-surface px-4 py-2 text-sm font-bold text-danger transition-transform hover:-translate-y-0.5"
            >
              Reset to sample
            </button>
          </div>
          {importStatus && (
            <p role="status" className="mt-2 text-sm font-semibold text-teal-ink">
              {importStatus}
            </p>
          )}
        </footer>
      </main>
    </div>
  );
}
