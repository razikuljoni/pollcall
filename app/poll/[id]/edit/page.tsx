"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { PollForm, type PollFormValues } from "@/components/PollForm";
import { isValidHttpsUrl, newId, tallyVotes } from "@/lib/tally";
import { fetchPollFromServer, pollPath, updatePollOnServer, useStore } from "@/lib/store";

function EditPollPageInner() {
  const params = useParams<{ id?: string; code?: string }>();
  const router = useRouter();
  const store = useStore();
  const target = params.code ?? params.id ?? "";
  const poll = store.polls.find((p) => p.code === target || p.id === target);
  const [notice, setNotice] = useState("");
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

  if (!poll && loading) {
    return (
      <div className="min-h-full">
        <Header />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10 text-center">
          <p className="text-muted">Loading poll…</p>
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
  const counts = tallyVotes(poll, store.votes);
  // Narrowed alias: TS does not carry the `!poll` guard into closures.
  const activePoll = poll;

  async function submit(values: PollFormValues) {
    // Keep ids for options that still exist (by text) so their votes stay attached.
    const kept = new Map(activePoll.options.map((o) => [o.text, o.id]));
    const newOptions = values.options.map((text, idx) => {
      const existing = activePoll.options.find((o) => o.text === text);
      const img = values.optionImages?.[idx];
      return {
        id: kept.get(text) ?? newId(),
        text,
        ...(isValidHttpsUrl(img) ? { imageUrl: img!.trim() } : {}),
        suggestedBy: existing?.suggestedBy,
        suggestedByAvatar: existing?.suggestedByAvatar,
      };
    });
    const removed = activePoll.options.filter((o) => !values.options.includes(o.text));
    const removedVoted = removed.filter((o) => (counts.get(o.id) ?? 0) > 0);
    await updatePollOnServer(activePoll, {
      question: values.question,
      options: newOptions,
      closesAt: values.closesAt,
      choiceType: values.choiceType,
      resultsVisibility: values.resultsVisibility,
      allowSuggestions: values.allowSuggestions,
      hiddenOptionIds: [
        ...(activePoll.hiddenOptionIds ?? []),
        ...removedVoted.map((o) => o.id),
      ],
    });
    if (removedVoted.length > 0) {
      setNotice(
        `${removedVoted.length} removed option${removedVoted.length > 1 ? "s" : ""} had votes — those votes are hidden, not deleted.`,
      );
    }
    router.push(pollPath(activePoll));
  }

  return (
    <div className="min-h-full">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          Edit <span className="highlight-word">poll</span>
        </h1>
        <p className="mt-2 text-muted">
          Votes stay attached to options that keep their text. Removing a voted option hides its votes.
        </p>
        {!isOwner ? (
          <p role="alert" className="mt-4 rounded-xl border-2 border-danger bg-surface p-4 font-semibold text-danger">
            Only the poll creator can edit this poll on this device.
          </p>
        ) : (
          <div className="mt-6 rounded-2xl border-2 border-ink bg-surface p-5 shadow-[3px_3px_0_var(--ink)] sm:p-6">
            <PollForm
              submitLabel="Save changes"
              onSubmit={submit}
              showTemplates={false}
              initial={{
                question: poll.question,
                options: poll.options.map((o) => o.text),
                optionImages: poll.options.map((o) => o.imageUrl ?? ""),
                closesAt: poll.closesAt,
                choiceType: poll.choiceType,
                resultsVisibility: poll.resultsVisibility,
                allowSuggestions: poll.allowSuggestions,
              }}
            />
          </div>
        )}
        {notice && (
          <p role="status" className="mt-4 text-sm font-semibold text-teal-ink">
            {notice}
          </p>
        )}
        <p className="mt-4 text-center">
          <Link href={pollPath(poll)} className="font-bold text-teal-ink underline">
            Back to poll
          </Link>
        </p>
      </main>
    </div>
  );
}

export default function EditPollPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 pt-10"><p>Loading…</p></div>}>
      <EditPollPageInner />
    </Suspense>
  );
}
