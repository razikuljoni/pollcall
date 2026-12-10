import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ChoiceType, Poll, PollOption, ResultsVisibility, Suggestion, Vote } from "./types";
import { isValidHttpsUrl, newId, validatePollInput } from "./tally";

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";
const CODE_LENGTH = 6;
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 10_000;
const PERSIST_PATH = path.join(os.tmpdir(), "pollcall-server-store.json");

export interface PollBundle {
  poll: Poll;
  votes: Vote[];
  suggestions: Suggestion[];
}

export type StreamListener = (bundle: PollBundle) => void;

interface SerializedStore {
  polls: Record<string, Poll>;
  codes: Record<string, string>;
  votes: Record<string, Vote[]>;
  suggestions: Record<string, Suggestion[]>;
}

interface ServerStoreState {
  polls: Map<string, Poll>;
  codes: Map<string, string>;
  votes: Map<string, Vote[]>;
  suggestions: Map<string, Suggestion[]>;
  rateLimits: Map<string, number[]>;
  listeners: Map<string, Set<StreamListener>>;
  loaded: boolean;
}

const globalForStore = globalThis as unknown as { __pollcallServerStore?: ServerStoreState };

function getState(): ServerStoreState {
  if (!globalForStore.__pollcallServerStore) {
    globalForStore.__pollcallServerStore = {
      polls: new Map(),
      codes: new Map(),
      votes: new Map(),
      suggestions: new Map(),
      rateLimits: new Map(),
      listeners: new Map(),
      loaded: false,
    };
  }
  const state = globalForStore.__pollcallServerStore;
  if (!state.loaded) {
    state.loaded = true;
    hydrateFromDisk(state);
  }
  return state;
}

function hydrateFromDisk(state: ServerStoreState) {
  if (process.env.NODE_ENV === "test") return;
  try {
    if (!fs.existsSync(PERSIST_PATH)) return;
    const raw = fs.readFileSync(PERSIST_PATH, "utf8");
    const parsed = JSON.parse(raw) as SerializedStore;
    for (const [id, poll] of Object.entries(parsed.polls ?? {})) state.polls.set(id, poll);
    for (const [code, id] of Object.entries(parsed.codes ?? {})) state.codes.set(code, id);
    for (const [id, v] of Object.entries(parsed.votes ?? {})) state.votes.set(id, v);
    for (const [id, s] of Object.entries(parsed.suggestions ?? {})) state.suggestions.set(id, s);
  } catch {
    // Ignore unreadable/corrupt temp file in ephemeral environments.
  }
}

function persistToDisk(state: ServerStoreState) {
  if (process.env.NODE_ENV === "test") return;
  try {
    const payload: SerializedStore = {
      polls: Object.fromEntries(state.polls),
      codes: Object.fromEntries(state.codes),
      votes: Object.fromEntries(state.votes),
      suggestions: Object.fromEntries(state.suggestions),
    };
    const tmp = `${PERSIST_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload), "utf8");
    fs.renameSync(tmp, PERSIST_PATH);
  } catch {
    // Read-only filesystems (e.g. restricted serverless) fall back to in-memory only.
  }
}

function generateShortCode(state: ServerStoreState): string {
  for (let attempt = 0; attempt < 5; attempt++) {
    let code = "";
    for (let i = 0; i < CODE_LENGTH; i++) {
      const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
      code += CODE_ALPHABET[idx];
    }
    if (!state.codes.has(code)) return code;
  }
  throw new Error("Failed to allocate unique short poll code after 5 attempts.");
}

export function resetServerStoreForTest() {
  const state = getState();
  state.polls.clear();
  state.codes.clear();
  state.votes.clear();
  state.suggestions.clear();
  state.rateLimits.clear();
  state.listeners.clear();
}

export function checkRateLimit(ip: string, pollId: string, now = Date.now()): { allowed: boolean; retryAfter: number } {
  const state = getState();
  const key = `${ip}:${pollId}`;
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (state.rateLimits.get(key) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_LIMIT_MAX) {
    const oldest = recent[0];
    const retryAfter = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    state.rateLimits.set(key, recent);
    return { allowed: false, retryAfter };
  }
  recent.push(now);
  state.rateLimits.set(key, recent);
  return { allowed: true, retryAfter: 0 };
}

export function resolvePollId(codeOrId: string): string | null {
  const state = getState();
  if (state.codes.has(codeOrId)) return state.codes.get(codeOrId)!;
  if (state.polls.has(codeOrId)) return codeOrId;
  return null;
}

export function getServerPollBundle(codeOrId: string): PollBundle | null {
  const state = getState();
  const id = resolvePollId(codeOrId);
  if (!id) return null;
  const poll = state.polls.get(id);
  if (!poll) return null;
  return {
    poll,
    votes: state.votes.get(id) ?? [],
    suggestions: state.suggestions.get(id) ?? [],
  };
}

export function subscribePollStream(pollId: string, listener: StreamListener): () => void {
  const state = getState();
  let set = state.listeners.get(pollId);
  if (!set) {
    set = new Set();
    state.listeners.set(pollId, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) state.listeners.delete(pollId);
  };
}

function notifyPollListeners(pollId: string) {
  const state = getState();
  const set = state.listeners.get(pollId);
  if (!set || set.size === 0) return;
  const bundle = getServerPollBundle(pollId);
  if (!bundle) return;
  for (const listener of set) {
    try {
      listener(bundle);
    } catch {
      // Ignore closed stream listener errors.
    }
  }
}

export interface CreateServerPollInput {
  id?: string;
  question: string;
  options: Array<string | PollOption>;
  closesAt?: string | null;
  choiceType?: ChoiceType;
  resultsVisibility?: ResultsVisibility;
  allowSuggestions?: boolean;
  ownerId?: string;
  status?: Poll["status"];
  createdAt?: string;
  votes?: Vote[];
  suggestions?: Suggestion[];
}

export function createServerPoll(
  input: CreateServerPollInput,
): { ok: true; bundle: PollBundle } | { ok: false; error: string } {
  const optionTexts = input.options.map((o) => (typeof o === "string" ? o : o.text));
  const errs = validatePollInput(input.question ?? "", optionTexts);
  if (errs.question || errs.options) {
    return { ok: false, error: errs.question ?? errs.options ?? "Invalid poll input." };
  }

  const state = getState();
  const id = input.id && !state.polls.has(input.id) ? input.id : newId();
  const code = generateShortCode(state);
  const options: PollOption[] = input.options
    .map((o) =>
      typeof o === "string"
        ? { id: newId(), text: o.trim() }
        : {
            id: o.id || newId(),
            text: o.text.trim(),
            ...(isValidHttpsUrl(o.imageUrl) ? { imageUrl: o.imageUrl!.trim() } : {}),
            ...(o.suggestedBy ? { suggestedBy: o.suggestedBy } : {}),
            ...(o.suggestedByAvatar ? { suggestedByAvatar: o.suggestedByAvatar } : {}),
          },
    )
    .filter((o) => o.text.length > 0);

  const poll: Poll = {
    id,
    code,
    question: input.question.trim(),
    options,
    status: input.status ?? "open",
    closesAt: input.closesAt ?? null,
    choiceType: input.choiceType ?? "single",
    resultsVisibility: input.resultsVisibility ?? "live",
    allowSuggestions: input.allowSuggestions ?? true,
    createdAt: input.createdAt ?? new Date().toISOString(),
    ownerId: input.ownerId || newId(),
  };

  state.polls.set(id, poll);
  state.codes.set(code, id);
  state.votes.set(id, Array.isArray(input.votes) ? input.votes.map((v) => ({ ...v, pollId: id })) : []);
  state.suggestions.set(
    id,
    Array.isArray(input.suggestions) ? input.suggestions.map((s) => ({ ...s, pollId: id })) : [],
  );
  persistToDisk(state);

  return { ok: true, bundle: getServerPollBundle(id)! };
}

export function updateServerPoll(codeOrId: string, patch: Partial<Poll>): PollBundle | null {
  const state = getState();
  const id = resolvePollId(codeOrId);
  if (!id) return null;
  const existing = state.polls.get(id);
  if (!existing) return null;
  const updated: Poll = { ...existing, ...patch, id: existing.id, code: existing.code };
  state.polls.set(id, updated);
  persistToDisk(state);
  notifyPollListeners(id);
  return getServerPollBundle(id);
}

export function castServerVote(
  codeOrId: string,
  input: { voterId: string; voterName: string; avatarSeed: string; optionIds: string[] },
): { ok: true; bundle: PollBundle } | { ok: false; status: number; error: string } {
  const state = getState();
  const id = resolvePollId(codeOrId);
  if (!id) return { ok: false, status: 404, error: "Poll not found." };
  const poll = state.polls.get(id);
  if (!poll) return { ok: false, status: 404, error: "Poll not found." };
  if (poll.status !== "open" && poll.status !== "tiebreak") {
    return { ok: false, status: 409, error: "Voting is closed on this poll." };
  }
  if (!input.voterId || !input.voterName?.trim()) {
    return { ok: false, status: 400, error: "Voter identity is required." };
  }
  const validIds = new Set(poll.options.map((o) => o.id));
  const selected = Array.from(new Set(input.optionIds)).filter((oid) => validIds.has(oid));
  if (selected.length === 0) {
    return { ok: false, status: 400, error: "Select at least one valid option." };
  }
  if (poll.choiceType === "single" && selected.length > 1) {
    return { ok: false, status: 400, error: "This poll allows only one option." };
  }

  const now = new Date().toISOString();
  const currentVotes = state.votes.get(id) ?? [];
  const existingIdx = currentVotes.findIndex((v) => v.voterId === input.voterId);
  const vote: Vote = {
    pollId: id,
    voterId: input.voterId,
    voterName: input.voterName.trim(),
    avatarSeed: input.avatarSeed || input.voterName.trim(),
    optionIds: selected,
    updatedAt: now,
  };
  const nextVotes =
    existingIdx >= 0
      ? currentVotes.map((v, idx) => (idx === existingIdx ? vote : v))
      : [...currentVotes, vote];
  state.votes.set(id, nextVotes);
  persistToDisk(state);
  notifyPollListeners(id);
  return { ok: true, bundle: getServerPollBundle(id)! };
}

export function addServerSuggestion(
  codeOrId: string,
  input: { text: string; suggestedBy: string; avatarSeed: string },
): { ok: true; suggestion: Suggestion; bundle: PollBundle } | { ok: false; status: number; error: string } {
  const state = getState();
  const id = resolvePollId(codeOrId);
  if (!id) return { ok: false, status: 404, error: "Poll not found." };
  const poll = state.polls.get(id);
  if (!poll) return { ok: false, status: 404, error: "Poll not found." };
  if (poll.status !== "open" && poll.status !== "tiebreak") {
    return { ok: false, status: 409, error: "Voting is closed on this poll." };
  }
  if (!poll.allowSuggestions) {
    return { ok: false, status: 403, error: "Suggestions are disabled on this poll." };
  }
  const text = input.text?.trim() ?? "";
  if (!text) return { ok: false, status: 400, error: "Suggestion text is required." };

  const suggestion: Suggestion = {
    id: newId(),
    pollId: id,
    text,
    suggestedBy: input.suggestedBy?.trim() || "Voter",
    avatarSeed: input.avatarSeed || "Voter",
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  const current = state.suggestions.get(id) ?? [];
  state.suggestions.set(id, [...current, suggestion]);
  persistToDisk(state);
  notifyPollListeners(id);
  return { ok: true, suggestion, bundle: getServerPollBundle(id)! };
}

export function resolveServerSuggestion(
  codeOrId: string,
  suggestionId: string,
  action: "approve" | "decline",
): { ok: true; bundle: PollBundle } | { ok: false; status: number; error: string } {
  const state = getState();
  const id = resolvePollId(codeOrId);
  if (!id) return { ok: false, status: 404, error: "Poll not found." };
  const poll = state.polls.get(id);
  if (!poll) return { ok: false, status: 404, error: "Poll not found." };
  const list = state.suggestions.get(id) ?? [];
  const target = list.find((s) => s.id === suggestionId);
  if (!target) return { ok: false, status: 404, error: "Suggestion not found." };
  if (target.status !== "pending") return { ok: true, bundle: getServerPollBundle(id)! };

  const nextStatus = action === "approve" ? "approved" : "declined";
  state.suggestions.set(
    id,
    list.map((s) => (s.id === suggestionId ? { ...s, status: nextStatus } : s)),
  );
  if (action === "approve") {
    state.polls.set(id, {
      ...poll,
      options: [
        ...poll.options,
        {
          id: newId(),
          text: target.text,
          suggestedBy: target.suggestedBy,
          suggestedByAvatar: target.avatarSeed,
        },
      ],
    });
  }
  persistToDisk(state);
  notifyPollListeners(id);
  return { ok: true, bundle: getServerPollBundle(id)! };
}

export function createServerTiebreak(
  codeOrId: string,
  tiedOptionIds: string[],
): { ok: true; bundle: PollBundle } | { ok: false; status: number; error: string } {
  const state = getState();
  const id = resolvePollId(codeOrId);
  if (!id) return { ok: false, status: 404, error: "Poll not found." };
  const original = state.polls.get(id);
  if (!original) return { ok: false, status: 404, error: "Poll not found." };

  const tiedOptions = original.options.filter((o) => tiedOptionIds.includes(o.id));
  if (tiedOptions.length < 2) {
    return { ok: false, status: 400, error: "At least 2 tied options are required." };
  }
  const tiebreakId = newId();
  const code = generateShortCode(state);
  const tiebreak: Poll = {
    id: tiebreakId,
    code,
    question: `Sudden death: ${original.question}`,
    options: tiedOptions.map((o) => ({ id: newId(), text: o.text })),
    status: "tiebreak",
    closesAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    choiceType: "single",
    resultsVisibility: "live",
    allowSuggestions: false,
    createdAt: new Date().toISOString(),
    ownerId: original.ownerId,
    tiebreakOf: original.id,
    tiebreakOptions: tiedOptions.map((o) => o.id),
  };
  state.polls.set(tiebreakId, tiebreak);
  state.codes.set(code, tiebreakId);
  state.votes.set(tiebreakId, []);
  state.suggestions.set(tiebreakId, []);
  persistToDisk(state);
  return { ok: true, bundle: getServerPollBundle(tiebreakId)! };
}
