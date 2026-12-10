"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Header } from "@/components/Header";
import { Avatar, AvatarStack } from "@/components/Avatar";
import { IdentityForm } from "@/components/IdentityForm";
import { LeaderCard } from "@/components/LeaderCard";
import { OptionRows } from "@/components/OptionRows";
import { QrCode } from "@/components/QrCode";
import { ShareBar } from "@/components/ShareBar";
import { SuggestionCard } from "@/components/SuggestionCard";
import {
  addSuggestionOnServer,
  castVoteOnServer,
  closePollOnServer,
  fetchPollFromServer,
  getMyVote,
  migrateLocalPollsToServer,
  pollPath,
  reopenPollOnServer,
  resolveSuggestionOnServer,
  saveIdentity,
  syncBundleToStore,
  useStore,
  type ServerPollBundle,
} from "@/lib/store";
import {
  canSeeResults,
  computeResults,
  getLeader,
  getTiedLeaders,
  isTieAtTop,
  lastVote,
  leaderMargin,
  voterCount,
} from "@/lib/tally";
import { formatCloseTime, isPast, timeAgo } from "@/lib/time";

/** Highlight the lead-in of a question ("Pizza night:") the way the reference does. */
function HighlightedQuestion({ question }: { question: string }) {
  const colon = question.indexOf(":");
  if (colon > 0) {
    return (
      <>
        <span className="highlight-word">{question.slice(0, colon + 1)}</span>
        {question.slice(colon + 1)}
      </>
    );
  }
  return <>{question}</>;
}

export function PollPage({ codeOrId }: { codeOrId?: string } = {}) {
  const params = useParams<{ id?: string; code?: string }>();
  const searchParams = useSearchParams();
  const present = searchParams.get("present") === "1";
  const embed = searchParams.get("embed") === "1";
  const store = useStore();
  const target = codeOrId ?? params.code ?? params.id ?? "";
  const poll = store.polls.find((p) => p.code === target || p.id === target);
  const pollId = poll?.id ?? target;

  const [loadingServer, setLoadingServer] = useState(!poll && Boolean(target) && target !== "pizza-night");
  const [suggestionText, setSuggestionText] = useState("");
  const [voteStatus, setVoteStatus] = useState("");
  const [suggestStatus, setSuggestStatus] = useState("");
  const host = useSyncExternalStore(
    () => () => {},
    () => window.location.host,
    () => "",
  );
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

  useEffect(() => {
    if (!target || target === "pizza-night" || poll?.isSample) return;
    let active = true;
    fetchPollFromServer(target).finally(() => {
      if (active) setLoadingServer(false);
    });

    let stream: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      stream = new EventSource(`/api/polls/${encodeURIComponent(target)}/stream`);
      stream.onmessage = (event) => {
        try {
          const bundle = JSON.parse(event.data) as ServerPollBundle;
          syncBundleToStore(bundle);
        } catch {
          // Ignore malformed SSE frame.
        }
      };
      stream.onerror = () => {
        void fetchPollFromServer(target);
      };
    }

    const fallbackTimer = window.setInterval(() => {
      void fetchPollFromServer(target);
    }, 5000);

    return () => {
      active = false;
      stream?.close();
      window.clearInterval(fallbackTimer);
    };
  }, [target, poll?.isSample]);

  const votes = useMemo(() => store.votes.filter((v) => v.pollId === pollId), [store.votes, pollId]);
  const suggestions = useMemo(
    () => store.suggestions.filter((s) => s.pollId === pollId),
    [store.suggestions, pollId],
  );

  // Close automatically once the deadline passes.
  useEffect(() => {
    if (poll && poll.status === "open" && isPast(poll.closesAt)) void closePollOnServer(poll);
    if (poll && poll.status === "tiebreak" && isPast(poll.closesAt)) void closePollOnServer(poll);
  }, [poll]);

  // Pre-fill the selector from the voter's existing ballot (render-adjust pattern:
  // syncs when the stored ballot changes, e.g. after voting in another tab).
  const myVote = getMyVote(pollId, store.identity?.id);
  const [selection, setSelection] = useState<string[]>([]);
  const [prevVoteKey, setPrevVoteKey] = useState("");
  const voteKey = myVote?.optionIds.join(",") ?? "";
  if (voteKey !== prevVoteKey) {
    setPrevVoteKey(voteKey);
    setSelection(myVote?.optionIds ?? []);
  }

  const rankedOrder = useMemo(() => {
    if (!poll || poll.choiceType !== "ranked") return [];
    const valid = new Set(poll.options.map((o) => o.id));
    const base = selection.filter((id) => valid.has(id));
    const seen = new Set(base);
    for (const opt of poll.options) {
      if (!seen.has(opt.id)) base.push(opt.id);
    }
    return base;
  }, [poll, selection]);

  if (!poll && loadingServer) {
    return (
      <div className="min-h-full">
        <Header />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10 text-center">
          <h1 className="font-display text-2xl font-extrabold text-muted">Loading poll…</h1>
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
          <p className="mt-2 text-muted">
            This poll may have been deleted, or the link is from another browser — polls live in localStorage on the
            device that made them.
          </p>
          <Link href="/" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 font-bold text-paper">
            Back to my polls
          </Link>
        </main>
      </div>
    );
  }

  const isOwner = poll.ownerId === store.ownerId;
  const isOpen = poll.status === "open" || poll.status === "tiebreak";
  // Narrowed alias: TS does not carry the `!poll` guard into closures.
  const activePoll = poll;
  const results = computeResults(poll, votes);
  const total = voterCount(poll, votes);
  const leader = getLeader(poll, votes);
  const tied = getTiedLeaders(poll, votes);
  const tie = isTieAtTop(poll, votes);
  const margin = leaderMargin(poll, votes);
  const showResults = canSeeResults(poll, Boolean(myVote), isOwner);
  const last = lastVote(poll, votes);
  const voters = votes.map((v) => ({ name: v.voterName, avatarSeed: v.avatarSeed }));
  const suggestedByMap: Record<string, { name: string; avatarSeed?: string }> = {};
  for (const opt of poll.options) {
    if (opt.suggestedBy) suggestedByMap[opt.id] = { name: opt.suggestedBy, avatarSeed: opt.suggestedByAvatar };
  }
  const pendingSuggestions = suggestions.filter((s) => s.status === "pending");
  const decidedSuggestions = suggestions.filter((s) => s.status !== "pending");

  function toggleSelect(optionId: string) {
    if (activePoll.choiceType === "single") {
      setSelection([optionId]);
    } else {
      setSelection((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
      );
    }
  }

  function moveRanked(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= rankedOrder.length) return;
    const next = [...rankedOrder];
    [next[index], next[nextIdx]] = [next[nextIdx], next[index]];
    setSelection(next);
  }

  async function submitVote() {
    if (!store.identity) return;
    const payload = activePoll.choiceType === "ranked" ? rankedOrder : selection;
    if (payload.length === 0) {
      setVoteStatus("Pick an option first.");
      return;
    }
    const res = await castVoteOnServer(activePoll, store.identity, payload);
    if (!res.ok) {
      setVoteStatus(res.error ?? "Could not cast vote.");
      return;
    }
    setVoteStatus(myVote ? "Vote updated." : "Vote counted — thanks!");
  }

  async function submitSuggestion(e: React.FormEvent) {
    e.preventDefault();
    if (!store.identity || suggestionText.trim().length === 0) return;
    const res = await addSuggestionOnServer(activePoll, suggestionText, store.identity);
    if (!res.ok) {
      setSuggestStatus(res.error ?? "Could not send suggestion.");
      return;
    }
    setSuggestionText("");
    setSuggestStatus("Suggestion sent to the creator.");
  }

  const basePath = pollPath(activePoll);
  const shareDisplay = host ? `${host}${basePath}` : basePath;
  const presentJoinUrl = origin ? `${origin}${basePath}` : basePath;

  const closeLabel = poll.status === "tiebreak" ? "Sudden-death round" : "Voting open";

  return (
    <div className="min-h-full">
      {!present && !embed && <Header />}
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
        {present && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-surface p-4 shadow-[3px_3px_0_var(--ink)]">
            <div className="flex items-center gap-4">
              <QrCode value={presentJoinUrl} size={88} label="QR code to vote in this poll" />
              <div>
                <p className="text-sm font-bold">Present mode — live results</p>
                {activePoll.code && (
                  <p className="mt-1 text-sm text-muted">
                    Join code:{" "}
                    <span className="font-mono text-xl font-extrabold tracking-widest text-ink">
                      {activePoll.code}
                    </span>
                  </p>
                )}
              </div>
            </div>
            <Link href={basePath} className="font-bold text-teal-ink underline">
              Exit present mode
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ${
              isOpen ? "bg-teal-pale text-teal-ink" : "bg-tan text-muted"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${isOpen ? "animate-pulse bg-teal" : "bg-muted"}`} aria-hidden="true" />
            {isOpen ? closeLabel : poll.status === "reveal" ? "Winner revealed" : "Voting closed"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-hairline bg-surface px-3 py-1.5 text-sm font-semibold">
            <span aria-hidden="true">◷</span> {formatCloseTime(poll.closesAt)}
          </span>
          {poll.isSample && (
            <span className="rounded-full bg-ribbon/60 px-3 py-1.5 text-sm font-bold">Sample data</span>
          )}
          {poll.tiebreakOf && (
            <span className="rounded-full bg-leader px-3 py-1.5 text-sm font-bold text-white">Sudden death</span>
          )}
        </div>

        <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
          <HighlightedQuestion question={poll.question} />
        </h1>

        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
          {voters.length > 0 && <AvatarStack voters={voters} />}
          <span>
            <strong className="text-ink">{total} of your crew voted</strong>
            {last ? ` · last one ${timeAgo(last.updatedAt)}` : ""}
          </span>
        </p>

        {/* Results */}
        <div className="mt-6 space-y-4" aria-live="polite">
          {showResults ? (
            <>
              {total === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-hairline bg-surface p-6 text-center text-muted">
                  No votes yet — be the first to call it.
                </p>
              ) : (
                <>
                  {leader && !tie && (
                    <LeaderCard
                      leader={leader}
                      total={total}
                      margin={margin}
                      suggestedBy={suggestedByMap[leader.optionId]?.name}
                      suggestedByAvatar={suggestedByMap[leader.optionId]?.avatarSeed}
                    />
                  )}
                  {tie && (
                    <section className="rounded-2xl border-2 border-ink bg-ribbon/40 p-5" aria-label="Tie at the top">
                      <h2 className="font-display text-2xl font-extrabold">Dead heat at the top</h2>
                      <p className="mt-1 text-muted">
                        {tied.map((t) => t.text).join(" and ")} are tied at {tied[0]?.count}{" "}
                        {tied[0]?.count === 1 ? "vote" : "votes"} each. Close the poll to run a sudden-death round.
                      </p>
                    </section>
                  )}
                  <div className="rounded-2xl border-2 border-ink bg-surface shadow-[3px_3px_0_var(--ink)]">
                    <OptionRows
                      results={results}
                      skipOptionId={leader && !tie ? leader.optionId : null}
                      suggestedBy={suggestedByMap}
                      myOptionIds={myVote?.optionIds ?? []}
                    />
                  </div>
                  <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold">
                      {total} {total === 1 ? "vote" : "votes"} in —{" "}
                      {margin <= 1 && total > 0 ? (
                        <span className="text-emphasis">still anyone’s game</span>
                      ) : (
                        <span className="text-muted">the leader is pulling away</span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-muted">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-teal" aria-hidden="true" />
                      Live — updates as votes land
                    </span>
                  </p>
                </>
              )}
            </>
          ) : (
            <p className="rounded-2xl border-2 border-dashed border-hairline bg-surface p-6 text-center text-muted">
              {poll.resultsVisibility === "afterVote" && !myVote
                ? "Results unlock once you vote."
                : poll.resultsVisibility === "afterClose"
                  ? "Results stay hidden until voting closes."
                  : "Only the poll creator can see results right now."}
            </p>
          )}
        </div>

        {!present && !embed && (
          <>
            {/* Voting */}
            {isOpen && (
              <section className="mt-8" aria-label="Cast your vote">
                {!store.identity ? (
                  <IdentityForm onSave={(name, seed) => saveIdentity(name, seed)} />
                ) : (
                  <div className="rounded-2xl border-2 border-ink bg-surface p-5 shadow-[3px_3px_0_var(--ink)]">
                    <div className="flex items-center justify-between gap-3">
                      <p className="flex items-center gap-2 font-semibold">
                        <Avatar seed={store.identity.avatarSeed} name={store.identity.name} size={32} />
                        Voting as {store.identity.name}
                      </p>
                      <IdentityFormLink />
                    </div>
                    {poll.choiceType === "ranked" ? (
                      <div className="mt-4 space-y-2" aria-label="Rank options from 1st to last">
                        <p className="text-sm text-muted">Order your preferences from #1 (top) to last.</p>
                        <ol className="divide-y divide-dashed divide-hairline rounded-xl border border-hairline">
                          {rankedOrder.map((optId, idx) => {
                            const opt = poll.options.find((o) => o.id === optId);
                            if (!opt) return null;
                            return (
                              <li key={opt.id} className="flex items-center justify-between gap-3 px-3 py-3">
                                <span className="flex min-w-0 items-center gap-3">
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-paper">
                                    #{idx + 1}
                                  </span>
                                  {opt.imageUrl && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={opt.imageUrl}
                                      alt=""
                                      className="h-9 w-9 shrink-0 rounded-lg border border-hairline object-cover"
                                    />
                                  )}
                                  <span className="truncate font-semibold">{opt.text}</span>
                                </span>
                                <span className="flex shrink-0 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => moveRanked(idx, -1)}
                                    disabled={idx === 0}
                                    aria-label={`Move ${opt.text} up`}
                                    className="rounded-full border-2 border-hairline bg-paper px-2.5 py-1 text-sm font-bold disabled:opacity-40"
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveRanked(idx, 1)}
                                    disabled={idx === rankedOrder.length - 1}
                                    aria-label={`Move ${opt.text} down`}
                                    className="rounded-full border-2 border-hairline bg-paper px-2.5 py-1 text-sm font-bold disabled:opacity-40"
                                  >
                                    ↓
                                  </button>
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    ) : (
                      <div className="mt-4" role={poll.choiceType === "multi" ? "group" : "radiogroup"} aria-label="Choose an option">
                        <OptionRows
                          results={results}
                          suggestedBy={suggestedByMap}
                          myOptionIds={selection}
                          onSelect={toggleSelect}
                          selectable
                          multi={poll.choiceType === "multi"}
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={submitVote}
                      disabled={poll.choiceType !== "ranked" && selection.length === 0}
                      className="mt-4 w-full rounded-full bg-teal px-6 py-3 font-display text-lg font-extrabold text-white shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {myVote ? "Update my vote" : "Cast my vote"}
                    </button>
                    {myVote && (
                      <p className="mt-2 text-center text-sm text-muted">
                        You voted for {myVote.optionIds.map((id) => poll.options.find((o) => o.id === id)?.text).filter(Boolean).join(", ")} — you can change it until voting closes.
                      </p>
                    )}
                    {voteStatus && (
                      <p role="status" className="mt-2 text-center text-sm font-semibold text-teal-ink">
                        {voteStatus}
                      </p>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Suggestions */}
            {poll.allowSuggestions && isOpen && (
              <section className="mt-6 space-y-4" aria-label="Suggestions">
                {store.identity && (
                  <form onSubmit={submitSuggestion} className="flex gap-2">
                    <label htmlFor="suggest" className="sr-only">
                      Suggest an option
                    </label>
                    <input
                      id="suggest"
                      type="text"
                      value={suggestionText}
                      onChange={(e) => setSuggestionText(e.target.value)}
                      maxLength={100}
                      placeholder="Missing an option? Suggest one…"
                      className="min-w-0 flex-1 rounded-full border-2 border-ink bg-surface px-4 py-2.5 placeholder:text-muted/60"
                    />
                    <button
                      type="submit"
                      disabled={suggestionText.trim().length === 0}
                      className="shrink-0 rounded-full bg-ink px-5 py-2.5 font-bold text-paper transition-transform hover:-translate-y-0.5 disabled:opacity-50"
                    >
                      Suggest
                    </button>
                  </form>
                )}
                {suggestStatus && (
                  <p role="status" className="text-sm font-semibold text-teal-ink">
                    {suggestStatus}
                  </p>
                )}
                {pendingSuggestions.map((s) => (
                  <SuggestionCard
                    key={s.id}
                    suggestion={s}
                    isOwner={isOwner}
                    onApprove={(id) => void resolveSuggestionOnServer(activePoll, id, "approve")}
                    onDecline={(id) => void resolveSuggestionOnServer(activePoll, id, "decline")}
                  />
                ))}
                {decidedSuggestions.map((s) => (
                  <SuggestionCard key={s.id} suggestion={s} isOwner={isOwner} />
                ))}
              </section>
            )}

            {/* Closed / reveal actions */}
            {!isOpen && (
              <section className="mt-8 rounded-2xl border-2 border-ink bg-surface p-5 text-center shadow-[3px_3px_0_var(--ink)]">
                <p className="font-display text-xl font-extrabold">Voting is closed</p>
                <p className="mt-1 text-sm text-muted">
                  {poll.status === "reveal"
                    ? "The winner has been revealed."
                    : "Time to see who the crew picked."}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {isOwner && (
                    <Link
                      href={`${basePath}/reveal`}
                      className="rounded-full bg-leader px-5 py-2.5 font-bold text-white shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
                    >
                      {poll.status === "reveal" ? "See the reveal" : "Reveal the winner"}
                    </Link>
                  )}
                  {!isOwner && poll.status === "reveal" && (
                    <Link
                      href={`${basePath}/reveal`}
                      className="rounded-full bg-leader px-5 py-2.5 font-bold text-white shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
                    >
                      See the reveal
                    </Link>
                  )}
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => void reopenPollOnServer(activePoll)}
                      className="rounded-full border-2 border-ink bg-surface px-5 py-2.5 font-bold transition-transform hover:-translate-y-0.5"
                    >
                      Reopen voting
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Share bar + owner tools */}
            {!embed && (
              <div className="mt-6 space-y-2">
                <ShareBar
                  sharePath={basePath}
                  displayPath={shareDisplay}
                  code={activePoll.code}
                  isOwner={isOwner}
                  isOpen={isOpen}
                  syncPending={poll.syncPending}
                  onEndVoting={() => void closePollOnServer(activePoll)}
                  onReopen={() => void reopenPollOnServer(activePoll)}
                  onRetrySync={() => void migrateLocalPollsToServer()}
                />
                {isOpen && (
                  <p className="text-center text-sm text-muted">
                    Ending early isn’t final — you can reopen voting later if the crew changes its mind.
                  </p>
                )}
                <div className="flex flex-wrap justify-center gap-4 pt-2 text-sm font-semibold">
                  <Link href={`${basePath}?present=1`} className="text-teal-ink underline">
                    Present mode
                  </Link>
                  {isOwner && isOpen && (
                    <Link href={`${basePath}/edit`} className="text-teal-ink underline">
                      Edit poll
                    </Link>
                  )}
                  <Link href="/" className="text-teal-ink underline">
                    All polls
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function IdentityFormLink() {
  const [editing, setEditing] = useState(false);
  const store = useStore();
  if (editing) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Edit identity">
        <div className="w-full max-w-md">
          <IdentityForm
            initial={store.identity}
            compact
            onSave={(name, seed) => {
              saveIdentity(name, seed);
              setEditing(false);
            }}
          />
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="mt-2 w-full rounded-full bg-surface px-4 py-2 font-bold"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => setEditing(true)} className="text-sm font-bold text-teal-ink underline">
      Change
    </button>
  );
}
