import { useSyncExternalStore } from "react";
import type { Identity, Poll, StoreData, Suggestion, Vote } from "./types";
import { STORAGE_KEY } from "./types";
import { newId } from "./tally";
import { isPast } from "./time";
import { buildSeedData } from "./seed";

/**
 * Local-first storage layer (v1). Everything lives in localStorage under `pollcall:v1`.
 * Multi-tab sync via the `storage` event; same-tab updates via a custom event.
 * No backend, no network calls for data. Export/import JSON is the backup path.
 */

let cache: StoreData | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function emptyStore(ownerId: string): StoreData {
  return { version: 1, ownerId, identity: null, polls: [], votes: [], suggestions: [], seeded: false };
}

function parseStored(raw: string | null, ownerId: string): StoreData {
  if (!raw) return emptyStore(ownerId);
  try {
    const data = JSON.parse(raw) as StoreData;
    if (data.version !== 1 || !Array.isArray(data.polls)) return emptyStore(ownerId);
    return {
      version: 1,
      ownerId: data.ownerId || ownerId,
      identity: data.identity ?? null,
      polls: data.polls,
      votes: Array.isArray(data.votes) ? data.votes : [],
      suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
      seeded: Boolean(data.seeded),
    };
  } catch {
    return emptyStore(ownerId);
  }
}

function readFromStorage(): StoreData {
  const ownerId = newId();
  if (!isBrowser()) return emptyStore(ownerId);
  const raw = window.localStorage.getItem(STORAGE_KEY);
  const data = parseStored(raw, ownerId);
  if (!data.seeded) {
    const seeded = buildSeedData(data.ownerId);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  return data;
}

export function getStore(): StoreData {
  if (!cache) cache = readFromStorage();
  return cache;
}

function persist(data: StoreData) {
  cache = data;
  if (isBrowser()) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
  emit();
}

function update(fn: (data: StoreData) => StoreData) {
  persist(fn(getStore()));
}

export function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getServerSnapshot(): StoreData {
  // SSR / first render: an empty, unseeded store. Seeding happens client-side on mount.
  return { version: 1, ownerId: "server", identity: null, polls: [], votes: [], suggestions: [], seeded: false };
}

export function useStore(): StoreData {
  return useSyncExternalStore(subscribeStore, getStore, getServerSnapshot);
}

/** Re-read localStorage (e.g. after a `storage` event from another tab). */
export function syncFromStorage() {
  if (!isBrowser()) return;
  cache = parseStored(window.localStorage.getItem(STORAGE_KEY), newId());
  // If another tab cleared storage entirely, re-seed from the fresh parse.
  if (cache && !cache.seeded && cache.polls.length === 0) {
    cache = buildSeedData(cache.ownerId);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  }
  emit();
}

if (isBrowser()) {
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) syncFromStorage();
  });
}

// --- Identity ---

export function saveIdentity(name: string, avatarSeed: string): Identity {
  const store = getStore();
  const trimmed = name.trim();
  // Re-saving the same name + avatar keeps the voter id (ballots stay attached).
  // A different name or avatar is a different voter, so it gets a fresh id.
  const samePerson =
    store.identity !== null && store.identity.name === trimmed && store.identity.avatarSeed === avatarSeed;
  const identity: Identity = {
    id: samePerson ? store.identity!.id : newId(),
    name: trimmed,
    avatarSeed,
  };
  update((d) => ({ ...d, identity }));
  return identity;
}

// --- Polls ---

export function createPoll(poll: Omit<Poll, "id" | "createdAt" | "ownerId">): Poll {
  const store = getStore();
  const full: Poll = {
    ...poll,
    id: newId(),
    createdAt: new Date().toISOString(),
    ownerId: store.ownerId,
  };
  update((d) => ({ ...d, polls: [full, ...d.polls] }));
  return full;
}

export function updatePoll(id: string, patch: Partial<Poll>) {
  update((d) => ({
    ...d,
    polls: d.polls.map((p) => (p.id === id ? { ...p, ...patch } : p)),
  }));
}

export function deletePoll(id: string) {
  update((d) => ({
    ...d,
    polls: d.polls.filter((p) => p.id !== id),
    votes: d.votes.filter((v) => v.pollId !== id),
    suggestions: d.suggestions.filter((s) => s.pollId !== id),
  }));
}

export function getPoll(id: string): Poll | undefined {
  return getStore().polls.find((p) => p.id === id);
}

/** Close a poll: move open -> closed, or tiebreak -> closed. Reveal is a separate step. */
export function closePoll(id: string) {
  updatePoll(id, { status: "closed" });
}

export function reopenPoll(id: string) {
  update((d) => ({
    ...d,
    polls: d.polls.map((p) =>
      p.id === id
        ? { ...p, status: "open", ...(isPast(p.closesAt) ? { closesAt: null } : {}) }
        : p,
    ),
  }));
}

/**
 * Start a sudden-death tiebreaker: a fresh poll containing only the tied options.
 * Previous votes do not carry over; the new poll closes 15 minutes after creation.
 */
export function startTiebreak(original: Poll, tiedOptionIds: string[]): Poll {
  const store = getStore();
  const options = original.options.filter((o) => tiedOptionIds.includes(o.id));
  const tiebreak: Poll = {
    id: newId(),
    question: `Sudden death: ${original.question}`,
    options: options.map((o) => ({ id: newId(), text: o.text })),
    status: "tiebreak",
    closesAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    choiceType: "single",
    resultsVisibility: "live",
    allowSuggestions: false,
    createdAt: new Date().toISOString(),
    ownerId: store.ownerId,
    tiebreakOf: original.id,
    tiebreakOptions: options.map((o) => o.id),
  };
  update((d) => ({ ...d, polls: [tiebreak, ...d.polls] }));
  return tiebreak;
}

// --- Votes ---

/** Cast or change a vote. One ballot per voter per poll; changing moves it, never duplicates it. */
export function castVote(pollId: string, voter: Identity, optionIds: string[]): Vote {
  const now = new Date().toISOString();
  let result: Vote | undefined;
  update((d) => {
    const existing = d.votes.find((v) => v.pollId === pollId && v.voterId === voter.id);
    if (existing) {
      result = { ...existing, optionIds, updatedAt: now, voterName: voter.name, avatarSeed: voter.avatarSeed };
      return { ...d, votes: d.votes.map((v) => (v === existing ? result! : v)) };
    }
    result = { pollId, voterId: voter.id, voterName: voter.name, avatarSeed: voter.avatarSeed, optionIds, updatedAt: now };
    return { ...d, votes: [...d.votes, result!] };
  });
  return result!;
}

export function getMyVote(pollId: string, voterId: string | undefined): Vote | undefined {
  if (!voterId) return undefined;
  return getStore().votes.find((v) => v.pollId === pollId && v.voterId === voterId);
}

// --- Suggestions ---

export function addSuggestion(pollId: string, text: string, by: Identity): Suggestion {
  const suggestion: Suggestion = {
    id: newId(),
    pollId,
    text: text.trim(),
    suggestedBy: by.name,
    avatarSeed: by.avatarSeed,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  update((d) => ({ ...d, suggestions: [...d.suggestions, suggestion] }));
  return suggestion;
}

export function approveSuggestion(suggestionId: string) {
  const store = getStore();
  const suggestion = store.suggestions.find((s) => s.id === suggestionId);
  if (!suggestion || suggestion.status !== "pending") return;
  update((d) => ({
    ...d,
    suggestions: d.suggestions.map((s) => (s.id === suggestionId ? { ...s, status: "approved" } : s)),
    polls: d.polls.map((p) =>
      p.id === suggestion.pollId
        ? {
            ...p,
            options: [
              ...p.options,
              { id: newId(), text: suggestion.text, suggestedBy: suggestion.suggestedBy, suggestedByAvatar: suggestion.avatarSeed },
            ],
          }
        : p,
    ),
  }));
}

export function declineSuggestion(suggestionId: string) {
  update((d) => ({
    ...d,
    suggestions: d.suggestions.map((s) => (s.id === suggestionId ? { ...s, status: "declined" } : s)),
  }));
}

// --- Backup ---

export function exportJson(): string {
  return JSON.stringify(getStore(), null, 2);
}

export function importJson(json: string): boolean {
  try {
    const data = JSON.parse(json) as StoreData;
    if (data.version !== 1 || !Array.isArray(data.polls)) return false;
    persist(parseStored(json, data.ownerId || newId()));
    return true;
  } catch {
    return false;
  }
}

export function resetToSeed() {
  if (!isBrowser()) return;
  const ownerId = getStore().ownerId;
  const seeded = buildSeedData(ownerId);
  persist(seeded);
}

// --- Server Sync (shared polls & short links) ---

export interface ServerPollBundle {
  poll: Poll;
  votes: Vote[];
  suggestions: Suggestion[];
}

export function pollPath(poll: Pick<Poll, "id" | "code">): string {
  return poll.code ? `/p/${poll.code}` : `/poll/${poll.id}`;
}

export function syncBundleToStore(bundle: ServerPollBundle) {
  update((d) => {
    const exists = d.polls.some((p) => p.id === bundle.poll.id);
    const polls = exists
      ? d.polls.map((p) => (p.id === bundle.poll.id ? { ...bundle.poll, syncPending: false } : p))
      : [{ ...bundle.poll, syncPending: false }, ...d.polls];
    const votes = [
      ...d.votes.filter((v) => v.pollId !== bundle.poll.id),
      ...bundle.votes,
    ];
    const suggestions = [
      ...d.suggestions.filter((s) => s.pollId !== bundle.poll.id),
      ...bundle.suggestions,
    ];
    return { ...d, polls, votes, suggestions };
  });
}

export async function fetchPollFromServer(codeOrId: string): Promise<ServerPollBundle | null> {
  try {
    const res = await fetch(`/api/polls/${encodeURIComponent(codeOrId)}`, { cache: "no-store" });
    if (!res.ok) return null;
    const bundle = (await res.json()) as ServerPollBundle;
    syncBundleToStore(bundle);
    return bundle;
  } catch {
    return null;
  }
}

export async function createPollOnServer(
  input: Omit<Poll, "id" | "createdAt" | "ownerId" | "code">,
): Promise<Poll> {
  const store = getStore();
  try {
    const res = await fetch("/api/polls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, ownerId: store.ownerId }),
    });
    if (res.ok) {
      const data = (await res.json()) as { bundle: ServerPollBundle };
      syncBundleToStore(data.bundle);
      return data.bundle.poll;
    }
  } catch {
    // Fall back to local-only poll with syncPending flag.
  }
  return createPoll({ ...input, syncPending: true });
}

export async function updatePollOnServer(poll: Poll, patch: Partial<Poll>): Promise<boolean> {
  updatePoll(poll.id, patch);
  if (poll.isSample) return true;
  try {
    const res = await fetch(`/api/polls/${encodeURIComponent(poll.code ?? poll.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return false;
    const bundle = (await res.json()) as ServerPollBundle;
    syncBundleToStore(bundle);
    return true;
  } catch {
    return false;
  }
}

export async function castVoteOnServer(
  poll: Poll,
  voter: Identity,
  optionIds: string[],
): Promise<{ ok: boolean; error?: string }> {
  if (poll.isSample) {
    castVote(poll.id, voter, optionIds);
    return { ok: true };
  }
  try {
    const res = await fetch(`/api/polls/${encodeURIComponent(poll.code ?? poll.id)}/votes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        voterId: voter.id,
        voterName: voter.name,
        avatarSeed: voter.avatarSeed,
        optionIds,
      }),
    });
    const data = (await res.json()) as ServerPollBundle & { error?: string };
    if (!res.ok) return { ok: false, error: data.error ?? "Could not cast vote." };
    syncBundleToStore(data);
    return { ok: true };
  } catch {
    castVote(poll.id, voter, optionIds);
    return { ok: true };
  }
}

export async function addSuggestionOnServer(
  poll: Poll,
  text: string,
  by: Identity,
): Promise<{ ok: boolean; error?: string }> {
  if (poll.isSample) {
    addSuggestion(poll.id, text, by);
    return { ok: true };
  }
  try {
    const res = await fetch(`/api/polls/${encodeURIComponent(poll.code ?? poll.id)}/suggestions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, suggestedBy: by.name, avatarSeed: by.avatarSeed }),
    });
    const data = (await res.json()) as ServerPollBundle & { error?: string };
    if (!res.ok) return { ok: false, error: data.error ?? "Could not send suggestion." };
    syncBundleToStore(data);
    return { ok: true };
  } catch {
    addSuggestion(poll.id, text, by);
    return { ok: true };
  }
}

export async function resolveSuggestionOnServer(
  poll: Poll,
  suggestionId: string,
  action: "approve" | "decline",
): Promise<boolean> {
  if (poll.isSample) {
    if (action === "approve") approveSuggestion(suggestionId);
    else declineSuggestion(suggestionId);
    return true;
  }
  try {
    const res = await fetch(
      `/api/polls/${encodeURIComponent(poll.code ?? poll.id)}/suggestions/${encodeURIComponent(suggestionId)}/${action}`,
      { method: "POST" },
    );
    if (!res.ok) return false;
    const bundle = (await res.json()) as ServerPollBundle;
    syncBundleToStore(bundle);
    return true;
  } catch {
    return false;
  }
}

export async function closePollOnServer(poll: Poll): Promise<boolean> {
  closePoll(poll.id);
  if (poll.isSample) return true;
  try {
    const res = await fetch(`/api/polls/${encodeURIComponent(poll.code ?? poll.id)}/close`, { method: "POST" });
    if (!res.ok) return false;
    const bundle = (await res.json()) as ServerPollBundle;
    syncBundleToStore(bundle);
    return true;
  } catch {
    return false;
  }
}

export async function reopenPollOnServer(poll: Poll): Promise<boolean> {
  reopenPoll(poll.id);
  if (poll.isSample) return true;
  try {
    const res = await fetch(`/api/polls/${encodeURIComponent(poll.code ?? poll.id)}/reopen`, { method: "POST" });
    if (!res.ok) return false;
    const bundle = (await res.json()) as ServerPollBundle;
    syncBundleToStore(bundle);
    return true;
  } catch {
    return false;
  }
}

export async function startTiebreakOnServer(original: Poll, tiedOptionIds: string[]): Promise<Poll> {
  if (original.isSample) return startTiebreak(original, tiedOptionIds);
  try {
    const res = await fetch(`/api/polls/${encodeURIComponent(original.code ?? original.id)}/tiebreak`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tiedOptionIds }),
    });
    if (res.ok) {
      const bundle = (await res.json()) as ServerPollBundle;
      syncBundleToStore(bundle);
      return bundle.poll;
    }
  } catch {
    // Fallback to local tiebreak
  }
  return startTiebreak(original, tiedOptionIds);
}

let migrationStarted = false;
export async function migrateLocalPollsToServer(): Promise<void> {
  if (!isBrowser() || migrationStarted) return;
  migrationStarted = true;
  const store = getStore();
  const candidates = store.polls.filter((p) => !p.isSample && !p.code);
  for (const poll of candidates) {
    try {
      const votes = store.votes.filter((v) => v.pollId === poll.id);
      const suggestions = store.suggestions.filter((s) => s.pollId === poll.id);
      const res = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...poll, votes, suggestions }),
      });
      if (res.ok) {
        const data = (await res.json()) as { bundle: ServerPollBundle };
        syncBundleToStore(data.bundle);
      } else {
        updatePoll(poll.id, { syncPending: true });
      }
    } catch {
      updatePoll(poll.id, { syncPending: true });
    }
  }
}
