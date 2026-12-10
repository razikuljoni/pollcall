"use client";

import { useState } from "react";

interface ShareBarProps {
  pollId: string;
  /** Short path shown to the user (the real link is the full URL). */
  displayPath: string;
  isOwner: boolean;
  isOpen: boolean;
  onEndVoting?: () => void;
  onReopen?: () => void;
}

export function ShareBar({ pollId, displayPath, isOwner, isOpen, onEndVoting, onReopen }: ShareBarProps) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    const url = `${window.location.origin}/poll/${pollId}`;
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
          Anyone with the link can vote:{" "}
          <span className="font-mono font-semibold text-ink">{displayPath}</span>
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
