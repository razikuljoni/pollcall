"use client";

import Image from "next/image";
import { useState } from "react";
import { AVATAR_SEEDS, avatarUrl } from "@/lib/dicebear";
import type { Identity } from "@/lib/types";

interface IdentityFormProps {
  initial?: Identity | null;
  onSave: (name: string, avatarSeed: string) => void;
  compact?: boolean;
}

/** Name + DiceBear avatar picker. Saved locally and reused across polls. */
export function IdentityForm({ initial, onSave, compact = false }: IdentityFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [seed, setSeed] = useState(initial?.avatarSeed ?? AVATAR_SEEDS[0]);
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length === 0) {
      setError("Tell the crew your name so your vote has a face.");
      return;
    }
    setError("");
    onSave(name.trim(), seed);
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border-2 border-ink bg-surface p-5 shadow-[3px_3px_0_var(--ink)]">
      <h2 className="font-display text-xl font-extrabold">{initial ? "Your voting identity" : "Join the vote"}</h2>
      {!compact && (
        <p className="mt-1 text-sm text-muted">
          No account needed — your name and avatar are saved in this browser and reused on every poll.
        </p>
      )}
      <label htmlFor="identity-name" className="mt-4 block text-sm font-bold">
        Your name
      </label>
      <input
        id="identity-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        placeholder="e.g. Sam"
        autoComplete="nickname"
        className="mt-1 w-full rounded-xl border-2 border-ink bg-paper px-3 py-2.5 text-base placeholder:text-muted/60"
      />
      {error && (
        <p role="alert" className="mt-1 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <fieldset className="mt-4">
        <legend className="text-sm font-bold">Pick an avatar</legend>
        <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-12" role="radiogroup" aria-label="Avatar choices">
          {AVATAR_SEEDS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={seed === s}
              aria-label={`Avatar ${s}`}
              onClick={() => setSeed(s)}
              className={`overflow-hidden rounded-full border-2 transition-transform hover:-translate-y-0.5 ${
                seed === s ? "border-teal ring-2 ring-teal/40" : "border-hairline"
              }`}
            >
              <Image src={avatarUrl(s)} alt="" width={48} height={48} unoptimized className="h-10 w-10 sm:h-12 sm:w-12" />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-4 flex items-center gap-3">
        <Image src={avatarUrl(seed)} alt="Your chosen avatar preview" width={40} height={40} unoptimized className="h-10 w-10 rounded-full border-2 border-ink" />
        <button
          type="submit"
          className="rounded-full bg-teal px-5 py-2.5 font-bold text-white shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
        >
          {initial ? "Save identity" : "Save and vote"}
        </button>
      </div>
    </form>
  );
}
