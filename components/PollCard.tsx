import Link from "next/link";
import type { Poll, Vote } from "@/lib/types";
import { pollPath } from "@/lib/store";
import { computeResults, getLeader, voterCount } from "@/lib/tally";
import { formatCloseTime } from "@/lib/time";
import { AvatarStack } from "./Avatar";

interface PollCardProps {
  poll: Poll;
  votes: Vote[];
}

const STATUS_LABEL: Record<Poll["status"], string> = {
  open: "Voting open",
  closed: "Voting closed",
  reveal: "Revealed",
  tiebreak: "Sudden death",
};

export function PollCard({ poll, votes }: PollCardProps) {
  const results = computeResults(poll, votes);
  const leader = getLeader(poll, votes);
  const total = voterCount(poll, votes);
  const voters = votes
    .filter((v) => v.pollId === poll.id)
    .map((v) => ({ name: v.voterName, avatarSeed: v.avatarSeed }));

  return (
    <Link
      href={pollPath(poll)}
      className="block rounded-2xl border-2 border-ink bg-surface p-5 shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            poll.status === "open" ? "bg-teal-pale text-teal-ink" : "bg-tan text-muted"
          }`}
        >
          {STATUS_LABEL[poll.status]}
        </span>
        {poll.isSample && (
          <span className="rounded-full bg-ribbon/60 px-3 py-1 text-xs font-bold text-ink">Sample data</span>
        )}
        {poll.tiebreakOf && (
          <span className="rounded-full bg-leader px-3 py-1 text-xs font-bold text-white">Tiebreaker</span>
        )}
        <span className="ml-auto text-xs text-muted">{formatCloseTime(poll.closesAt)}</span>
      </div>
      <h2 className="mt-3 font-display text-xl font-extrabold leading-snug">{poll.question}</h2>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm text-muted">
          {voters.length > 0 ? <AvatarStack voters={voters} /> : null}
          {total} {total === 1 ? "vote" : "votes"}
        </span>
        <span className="truncate text-sm font-semibold">
          {leader ? `Leading: ${leader.text}` : total === 0 ? "No votes yet" : "Dead heat at the top"}
        </span>
      </div>
    </Link>
  );
}
