import type { OptionResult } from "@/lib/tally";
import { Avatar } from "./Avatar";

interface OptionRowsProps {
  results: OptionResult[];
  /** Skip the leader (it has its own card). Pass the leader's optionId. */
  skipOptionId?: string | null;
  suggestedBy?: Record<string, { name: string; avatarSeed?: string }>;
  myOptionIds?: string[];
  onSelect?: (optionId: string) => void;
  /** When set, rows are selectable (voting mode). */
  selectable?: boolean;
  multi?: boolean;
  disabled?: boolean;
}

/** Dashed-separated option rows with teal progress bars, counts and percentages. */
export function OptionRows({
  results,
  skipOptionId,
  suggestedBy,
  myOptionIds = [],
  onSelect,
  selectable = false,
  multi = false,
  disabled = false,
}: OptionRowsProps) {
  const rows = results.filter((r) => r.optionId !== skipOptionId);
  if (rows.length === 0) {
    return <p className="py-4 text-center text-sm text-muted">No other options yet.</p>;
  }
  return (
    <ul className="divide-y divide-dashed divide-hairline" aria-label="Poll options">
      {rows.map((r) => {
        const mine = myOptionIds.includes(r.optionId);
        const suggester = suggestedBy?.[r.optionId];
        const content = (
          <>
            <span className="flex min-w-0 flex-1 items-center gap-3">
              {r.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={r.imageUrl}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-lg border border-hairline object-cover"
                />
              )}
              <span className="flex min-w-0 flex-col gap-1">
                <span className="flex items-center gap-2 font-semibold">
                  <span className="truncate">{r.text}</span>
                  {mine && (
                    <span className="shrink-0 rounded-full bg-teal-pale px-2 py-0.5 text-xs font-bold text-teal-ink">
                      Your vote
                    </span>
                  )}
                </span>
                {suggester && (
                  <span className="flex items-center gap-1.5 text-sm text-muted">
                    {suggester.avatarSeed && <Avatar seed={suggester.avatarSeed} name={suggester.name} size={18} />}
                    Suggested by {suggester.name}
                  </span>
                )}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="h-2.5 w-24 overflow-hidden rounded-full bg-tan sm:w-36" aria-hidden="true">
                <span className="option-bar block h-full rounded-full bg-teal" style={{ width: `${r.pct}%` }} />
              </span>
              <span className="w-20 text-right font-display text-lg font-extrabold tabular-nums">
                {r.pct}%{" "}
                <span className="font-sans text-xs font-medium text-muted">
                  {r.count} {r.count === 1 ? "vote" : "votes"}
                </span>
              </span>
            </span>
          </>
        );
        if (selectable && onSelect) {
          return (
            <li key={r.optionId}>
              <button
                type="button"
                role={multi ? "checkbox" : "radio"}
                aria-checked={mine}
                disabled={disabled}
                onClick={() => onSelect(r.optionId)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-tan/50 disabled:cursor-not-allowed disabled:opacity-60 ${
                  mine ? "bg-teal-pale/60" : ""
                }`}
              >
                {content}
              </button>
            </li>
          );
        }
        return (
          <li key={r.optionId} className="flex items-center justify-between gap-3 px-4 py-4">
            {content}
          </li>
        );
      })}
    </ul>
  );
}
