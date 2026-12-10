"use client";

import { useState, useSyncExternalStore } from "react";
import { QrCode } from "./QrCode";

interface ShareBarProps {
  sharePath: string;
  /** Short path shown to the user (the real link is the full URL). */
  displayPath: string;
  code?: string;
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
  code,
  isOwner,
  isOpen,
  syncPending,
  onEndVoting,
  onReopen,
  onRetrySync,
}: ShareBarProps) {
  const [copied, setCopied] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [showMore, setShowMore] = useState(false);

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const fullUrl = origin ? `${origin}${sharePath}` : sharePath;
  const embedSnippet = `<iframe src="${fullUrl}?embed=1" width="100%" height="560" style="border:0;border-radius:16px;" loading="lazy" title="PollCall poll"></iframe>`;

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

  async function copyEmbed() {
    try {
      await navigator.clipboard.writeText(embedSnippet);
    } catch {
      window.prompt("Copy embed snippet:", embedSnippet);
      return;
    }
    setCopiedEmbed(true);
    window.setTimeout(() => setCopiedEmbed(false), 2000);
  }

  return (
    <div className="space-y-3">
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
          <div className="flex shrink-0 flex-wrap gap-2">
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
            {!syncPending && (
              <button
                type="button"
                onClick={() => setShowMore((prev) => !prev)}
                aria-expanded={showMore}
                className="rounded-full border-2 border-ink bg-surface px-3.5 py-1.5 text-sm font-bold transition-transform hover:-translate-y-0.5"
              >
                {showMore ? "Hide QR" : "QR & Embed"}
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

      {showMore && !syncPending && (
        <div className="rounded-2xl border-2 border-ink bg-surface p-4 shadow-[3px_3px_0_var(--ink)]">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <QrCode value={fullUrl} size={136} label={`QR code to join poll ${code ?? ""}`} />
            <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
              {code && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Join code</p>
                  <p className="mt-0.5 font-mono text-3xl font-extrabold tracking-[0.2em] text-ink">{code}</p>
                </div>
              )}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Embed snippet</p>
                  <button
                    type="button"
                    onClick={copyEmbed}
                    className="rounded-full border-2 border-ink bg-paper px-3 py-1 text-xs font-bold transition-transform hover:-translate-y-0.5"
                  >
                    {copiedEmbed ? "Copied!" : "Copy embed"}
                  </button>
                </div>
                <pre className="mt-1 overflow-x-auto rounded-xl border border-hairline bg-paper p-2 text-left font-mono text-xs text-muted">
                  <code>{embedSnippet}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
