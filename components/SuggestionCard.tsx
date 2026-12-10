import type { Suggestion } from "@/lib/types";
import { Avatar } from "./Avatar";

interface SuggestionCardProps {
  suggestion: Suggestion;
  isOwner: boolean;
  onApprove?: (id: string) => void;
  onDecline?: (id: string) => void;
}

/** The approval card from the reference: "X suggested: '…' — Add it / Not this time". */
export function SuggestionCard({ suggestion, isOwner, onApprove, onDecline }: SuggestionCardProps) {
  return (
    <article className="rounded-2xl border-2 border-ink bg-surface p-4 shadow-[3px_3px_0_var(--ink)] sm:p-5">
      <div className="flex items-start gap-4">
        <Avatar seed={suggestion.avatarSeed} name={suggestion.suggestedBy} size={48} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {suggestion.suggestedBy} suggested: <span className="font-display">“{suggestion.text}”</span>
          </p>
          {isOwner ? (
            <p className="mt-1 text-sm text-muted">Approve it and it joins with 0 votes — your call, house rules.</p>
          ) : (
            <p className="mt-1 text-sm text-muted">Waiting for the poll creator to approve it.</p>
          )}
          {suggestion.status !== "pending" && (
            <p className="mt-2 text-sm font-bold text-teal-ink">
              {suggestion.status === "approved" ? "Approved — it joined the poll." : "Declined by the creator."}
            </p>
          )}
        </div>
        {isOwner && suggestion.status === "pending" && (
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => onApprove?.(suggestion.id)}
              className="rounded-full bg-teal px-4 py-2 text-sm font-bold text-white shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
            >
              Add it
            </button>
            <button
              type="button"
              onClick={() => onDecline?.(suggestion.id)}
              className="rounded-full px-4 py-2 text-sm font-bold text-muted transition-colors hover:text-ink"
            >
              Not this time
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
