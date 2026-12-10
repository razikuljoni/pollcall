"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { Avatar } from "./Avatar";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  const store = useStore();
  return (
    <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 pt-5">
      <Link href="/" className="flex items-center gap-2" aria-label="PollCall home">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-leader text-lg font-extrabold text-white" aria-hidden="true">
          ✓
        </span>
        <span className="font-display text-2xl font-extrabold tracking-tight">pollcall</span>
      </Link>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <Link
          href="/new"
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-surface px-4 py-2 text-sm font-bold shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
        >
          <span aria-hidden="true">+</span> New poll
        </Link>
        {store.identity && <Avatar seed={store.identity.avatarSeed} name={store.identity.name} size={40} />}
      </div>
    </header>
  );
}
