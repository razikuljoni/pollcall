"use client";

import { useState } from "react";

interface ShareBarProps {
  sharePath: string;
  /** Short path shown to the user (the real link is the full URL). */
  displayPath: string;
  isOwner: boolean;
  isOpen: boolean;
  syncPending?: boolean;
  onEndVoting?: () => void;
  onReopen?: () => void;
  onRetrySync?: () => void;
}

export function ShareBar({
  sharePath,
  displayPath,
  isOwner,
  isOpen,
  syncPending,
  onEndVoting,
  onReopen,
  onRetrySync,
}: ShareBarProps) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    const url = `${window.location.origin}${sharePath}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard API unavailable — fall back to selecting a prompt value.
      window.prompt("Copy your poll link:", url);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-full bg-tan px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 truncate text-sm text-muted">
          {syncPending ? (
            <>
              Not shareable yet —{" "}
              {onRetrySync ? (
                <button type="button" onClick={onRetrySync} className="font-semibold text-teal-ink underline">
                  retry
                </button>
              ) : (
                "retry"
              )}
            </>
          ) : (
            <>
              Anyone with the link can vote:{" "}
              <span className="font-mono font-semibold text-ink">{displayPath}</span>
            </>
          )}
        </p>
        <div className="flex shrink-0 gap-2">
          {isOwner && isOpen && (
            <button
              type="button"
              onClick={onEndVoting}
              className="rounded-full border-2 border-ink bg-surface px-4 py-1.5 text-sm font-bold transition-transform hover:-translate-y-0.5"
            >
              End voting
            </button>
          )}
          {isOwner && !isOpen && onReopen && (
            <button
              type="button"
              onClick={onReopen}
              className="rounded-full border-2 border-ink bg-surface px-4 py-1.5 text-sm font-bold transition-transform hover:-translate-y-0.5"
            >
              Reopen voting
            </button>
          )}
          <button
            type="button"
            onClick={copyLink}
            aria-live="polite"
            className="rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-paper transition-transform hover:-translate-y-0.5"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        </div>
      </div>
    </div>
  );
}
