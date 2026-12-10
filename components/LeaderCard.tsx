import type { OptionResult } from "@/lib/tally";
import { Avatar } from "./Avatar";

interface LeaderCardProps {
  leader: OptionResult;
  total: number;
  margin: number;
  suggestedBy?: string;
  suggestedByAvatar?: string;
}

/** The orange leader card from the reference: diagonal ribbon, big %, segmented bar. */
export function LeaderCard({ leader, total, margin, suggestedBy, suggestedByAvatar }: LeaderCardProps) {
  const segments = Array.from({ length: Math.max(total, 1) }, (_, i) => i < leader.count);
  return (
    <section
      aria-label={`Leading option: ${leader.text}, ${leader.pct} percent, ${leader.count} of ${total} votes`}
      className="relative overflow-hidden rounded-2xl border-2 border-ink bg-leader p-5 text-white shadow-[3px_3px_0_var(--ink)] sm:p-6"
    >
      <span className="ribbon">In the lead</span>
      <h2 className="pr-20 font-display text-2xl font-extrabold leading-tight sm:text-3xl">{leader.text}</h2>
      {suggestedBy && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-leader-deep px-3 py-1 text-sm font-semibold text-white">
          {suggestedByAvatar && <Avatar seed={suggestedByAvatar} name={suggestedBy} size={20} className="border-white/40" />}
          Suggested by {suggestedBy}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <p className="font-display text-5xl font-extrabold leading-none sm:text-6xl">
          {leader.pct}
          <span className="text-3xl sm:text-4xl">%</span>
        </p>
        <p className="rounded-full bg-leader-deep px-3 py-1.5 text-sm font-semibold">
          {leader.count} of {total} {total === 1 ? "vote" : "votes"}
          {margin > 0 && <span className="opacity-80"> · ahead by {margin}</span>}
        </p>
      </div>
      <div className="mt-4 flex gap-1" role="img" aria-label={`${leader.count} of ${total} vote segments filled`}>
        {segments.map((filled, i) => (
          <span
            key={i}
            className={`h-3 flex-1 rounded-sm ${filled ? "bg-ribbon" : "bg-black/25"}`}
            aria-hidden="true"
          />
        ))}
      </div>
    </section>
  );
}
