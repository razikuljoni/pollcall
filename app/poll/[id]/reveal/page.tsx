"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { Avatar } from "@/components/Avatar";
import { ShareCard } from "@/components/ShareCard";
import {
  backersFor,
  buildResultsCsv,
  computeInstantRunoff,
  computeResults,
  getLeader,
  getTiedLeaders,
  isTieAtTop,
  voterCount,
} from "@/lib/tally";
import {
  fetchPollFromServer,
  pollPath,
  reopenPollOnServer,
  startTiebreakOnServer,
  updatePollOnServer,
  useStore,
} from "@/lib/store";

function RevealPageInner() {
  const params = useParams<{ id?: string; code?: string }>();
  const router = useRouter();
  const store = useStore();
  const target = params.code ?? params.id ?? "";
  const poll = store.polls.find((p) => p.code === target || p.id === target);
  const [loading, setLoading] = useState(!poll && Boolean(target));

  useEffect(() => {
    if (!target || poll?.isSample) return;
    let active = true;
    fetchPollFromServer(target).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [target, poll?.isSample]);

  const votes = poll ? store.votes.filter((v) => v.pollId === poll.id) : [];
  const results = poll ? computeResults(poll, votes) : [];
  const total = poll ? voterCount(poll, votes) : 0;
  const leader = poll ? getLeader(poll, votes) : null;
  const tie = poll ? isTieAtTop(poll, votes) : false;
  const tied = poll ? getTiedLeaders(poll, votes) : [];
  const backers = poll && leader ? backersFor(poll, votes, leader.optionId) : [];
  const irv = poll && poll.choiceType === "ranked" ? computeInstantRunoff(poll, votes) : null;

  function downloadCsv() {
    if (!poll) return;
    const csv = buildResultsCsv(poll, votes);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pollcall-results-${poll.code ?? poll.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Visiting the reveal as the owner settles the poll — except on a tie, which needs a runoff first.
  useEffect(() => {
    if (poll && poll.status === "closed" && !tie && total > 0) {
      void updatePollOnServer(poll, { status: "reveal" });
    }
  }, [poll?.status, tie, total]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!poll && loading) {
    return (
      <div className="min-h-full">
        <Header />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10 text-center">
          <p className="text-muted">Loading reveal…</p>
        </main>
      </div>
    );
  }

  if (!poll) {
    return (
      <div className="min-h-full">
        <Header />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10 text-center">
          <h1 className="font-display text-3xl font-extrabold">Poll not found</h1>
          <Link href="/" className="mt-6 inline-block rounded-full bg-leader px-6 py-3 font-bold text-white">
            Back to my polls
          </Link>
        </main>
      </div>
    );
  }

  const isOwner = poll.ownerId === store.ownerId;
  const original = poll.tiebreakOf ? store.polls.find((p) => p.id === poll.tiebreakOf) : undefined;
  // Narrowed alias: TS does not carry the `!poll` guard into closures.
  const activePoll = poll;

  async function runTiebreak() {
    const round = await startTiebreakOnServer(activePoll, tied.map((t) => t.optionId));
    router.push(pollPath(round));
  }

  const basePath = pollPath(activePoll);

  return (
    <div className="min-h-full">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
        {poll.status === "open" || poll.status === "tiebreak" ? (
          <section className="rounded-2xl border-2 border-ink bg-surface p-6 text-center shadow-[3px_3px_0_var(--ink)]">
            <h1 className="font-display text-3xl font-extrabold">Still voting</h1>
            <p className="mt-2 text-muted">This poll hasn’t closed yet — the reveal happens once voting ends.</p>
            <Link href={basePath} className="mt-6 inline-block rounded-full bg-leader px-6 py-3 font-bold text-white">
              Back to the poll
            </Link>
          </section>
        ) : total === 0 ? (
          <section className="rounded-2xl border-2 border-ink bg-surface p-6 text-center shadow-[3px_3px_0_var(--ink)]">
            <h1 className="font-display text-3xl font-extrabold">No votes yet</h1>
            <p className="mt-2 text-muted">Nobody voted before the poll closed — nothing to reveal.</p>
            {isOwner && (
              <button
                type="button"
                onClick={() => void reopenPollOnServer(activePoll)}
                className="mt-6 rounded-full bg-teal px-6 py-3 font-bold text-white shadow-[2px_2px_0_var(--ink)]"
              >
                Reopen voting
              </button>
            )}
            <p className="mt-4">
              <Link href={basePath} className="font-bold text-teal-ink underline">
                Back to the poll
              </Link>
            </p>
          </section>
        ) : tie ? (
          <section className="space-y-6">
            <div className="rounded-2xl border-2 border-ink bg-ribbon/40 p-6 shadow-[3px_3px_0_var(--ink)]">
              <h1 className="font-display text-3xl font-extrabold sm:text-4xl">It’s a dead heat</h1>
              <p className="mt-2 text-muted">
                {tied.map((t) => t.text).join(" and ")} are tied at {tied[0].count}{" "}
                {tied[0].count === 1 ? "vote" : "votes"} each. No winner yet — settle it with one sudden-death round.
              </p>
              <ul className="mt-4 space-y-2">
                {tied.map((t) => (
                  <li key={t.optionId} className="flex items-center justify-between rounded-xl border-2 border-ink bg-surface px-4 py-3">
                    <span className="font-bold">{t.text}</span>
                    <span className="font-display text-lg font-extrabold">
                      {t.pct}% · {t.count} {t.count === 1 ? "vote" : "votes"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            {isOwner ? (
              <div className="rounded-2xl border-2 border-ink bg-surface p-6 shadow-[3px_3px_0_var(--ink)]">
                <h2 className="font-display text-xl font-extrabold">Sudden death</h2>
                <p className="mt-1 text-sm text-muted">
                  A fresh 15-minute round with only the tied options. Previous votes do not carry over — everyone
                  votes again, one pick each.
                </p>
                <button
                  type="button"
                  onClick={runTiebreak}
                  className="mt-4 w-full rounded-full bg-leader px-6 py-3 font-display text-lg font-extrabold text-white shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
                >
                  Start sudden-death round
                </button>
                <button
                  type="button"
                  onClick={() => void reopenPollOnServer(activePoll)}
                  className="mt-3 w-full rounded-full border-2 border-ink bg-surface px-6 py-3 font-bold transition-transform hover:-translate-y-0.5"
                >
                  Reopen voting instead
                </button>
              </div>
            ) : (
              <p className="rounded-2xl border-2 border-dashed border-hairline bg-surface p-5 text-center text-muted">
                It’s tied — the creator decides whether to run a sudden-death round.
              </p>
            )}
            <p className="text-center">
              <Link href={basePath} className="font-bold text-teal-ink underline">
                Back to the poll
              </Link>
            </p>
          </section>
        ) : leader ? (
          <section className="space-y-6">
            <div className="relative overflow-hidden rounded-2xl border-2 border-ink bg-leader p-6 text-white shadow-[3px_3px_0_var(--ink)] sm:p-8">
              <span className="ribbon">Winner</span>
              <p className="text-sm font-bold uppercase tracking-widest text-white/80">
                {poll.tiebreakOf ? "Sudden death — the crew picked" : "The crew picked"}
              </p>
              <h1 className="mt-2 pr-16 font-display text-4xl font-extrabold leading-tight sm:text-5xl">{leader.text}</h1>
              <p className="mt-4 font-display text-6xl font-extrabold leading-none">
                {leader.pct}
                <span className="text-4xl">%</span>
              </p>
              <p className="mt-2 font-semibold text-white/90">
                {leader.count} of {total} {total === 1 ? "vote" : "votes"}
              </p>
            </div>

            <div className="rounded-2xl border-2 border-ink bg-surface p-6 shadow-[3px_3px_0_var(--ink)]">
              <h2 className="font-display text-xl font-extrabold">Backed by</h2>
              <ul className="mt-3 flex flex-wrap gap-3">
                {backers.map((v) => (
                  <li key={v.voterId} className="flex items-center gap-2 rounded-full border-2 border-hairline bg-paper px-3 py-1.5">
                    <Avatar seed={v.avatarSeed} name={v.voterName} size={28} />
                    <span className="text-sm font-bold">{v.voterName}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5">
                <ShareCard question={poll.question} winnerText={leader.text} results={results} total={total} />
              </div>
              {isOwner && total > 0 && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={downloadCsv}
                    className="rounded-full border-2 border-ink bg-paper px-4 py-2 text-sm font-bold transition-transform hover:-translate-y-0.5"
                  >
                    Download results (.csv)
                  </button>
                </div>
              )}
            </div>

            {irv && irv.rounds.length > 0 && (
              <div className="rounded-2xl border-2 border-ink bg-surface p-6 shadow-[3px_3px_0_var(--ink)]">
                <h2 className="font-display text-xl font-extrabold">Instant-runoff rounds</h2>
                <div className="mt-4 space-y-4">
                  {irv.rounds.map((r) => (
                    <div key={r.round} className="rounded-xl border border-hairline bg-paper p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-muted">
                        Round {r.round} · {r.activeBallots} active {r.activeBallots === 1 ? "ballot" : "ballots"}
                      </p>
                      <ul className="mt-2 space-y-1.5">
                        {r.counts.map((c) => (
                          <li key={c.optionId} className="flex items-center justify-between text-sm">
                            <span className={r.eliminatedIds.includes(c.optionId) ? "text-muted line-through" : "font-semibold"}>
                              {c.text}
                            </span>
                            <span className="font-mono font-bold">
                              {c.pct}% ({c.count})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {original && (
              <p className="rounded-2xl border-2 border-dashed border-hairline bg-surface p-4 text-center text-sm text-muted">
                Sudden-death winner for{" "}
                <Link href={pollPath(original)} className="font-bold text-teal-ink underline">
                  {original.question}
                </Link>
              </p>
            )}

            <div className="flex flex-wrap justify-center gap-2">
              {isOwner && (
                <button
                  type="button"
                  onClick={() => void reopenPollOnServer(activePoll)}
                  className="rounded-full border-2 border-ink bg-surface px-5 py-2.5 font-bold transition-transform hover:-translate-y-0.5"
                >
                  Reopen voting
                </button>
              )}
              <Link href={basePath} className="rounded-full border-2 border-ink bg-surface px-5 py-2.5 font-bold transition-transform hover:-translate-y-0.5">
                Back to the poll
              </Link>
              <Link href="/" className="rounded-full bg-ink px-5 py-2.5 font-bold text-paper transition-transform hover:-translate-y-0.5">
                All polls
              </Link>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

export default function RevealPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 pt-10"><p>Loading reveal…</p></div>}>
      <RevealPageInner />
    </Suspense>
  );
}
