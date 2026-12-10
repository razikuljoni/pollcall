import type { Poll, Vote } from "./types";

export interface OptionResult {
  optionId: string;
  text: string;
  count: number;
  pct: number;
}

/** Count votes per visible option. A ballot counts once per option; duplicate ids in one ballot are ignored. */
export function tallyVotes(poll: Poll, votes: Vote[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const opt of poll.options) counts.set(opt.id, 0);
  for (const vote of votes) {
    if (vote.pollId !== poll.id) continue;
    const unique = new Set(vote.optionIds);
    for (const id of unique) {
      if (counts.has(id)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return counts;
}

/** Number of distinct voters who cast a ballot on this poll. */
export function voterCount(poll: Poll, votes: Vote[]): number {
  const voters = new Set<string>();
  for (const vote of votes) {
    if (vote.pollId === poll.id) voters.add(vote.voterId);
  }
  return voters.size;
}

/**
 * Results sorted by count desc, ties broken by original option order (stable, deterministic).
 * Percentages are of total ballots cast (multi-choice can sum past 100%).
 */
export function computeResults(poll: Poll, votes: Vote[]): OptionResult[] {
  const counts = tallyVotes(poll, votes);
  const total = voterCount(poll, votes);
  const results = poll.options.map((opt) => ({
    optionId: opt.id,
    text: opt.text,
    count: counts.get(opt.id) ?? 0,
    pct: total === 0 ? 0 : Math.round(((counts.get(opt.id) ?? 0) / total) * 100),
  }));
  const order = new Map(poll.options.map((o, i) => [o.id, i]));
  return results.sort(
    (a, b) => b.count - a.count || (order.get(a.optionId) ?? 0) - (order.get(b.optionId) ?? 0),
  );
}

/** Total ballots cast on this poll. */
export function totalBallots(poll: Poll, votes: Vote[]): number {
  return voterCount(poll, votes);
}

/** The single leader, or null when there are no votes or a tie at the top. */
export function getLeader(poll: Poll, votes: Vote[]): OptionResult | null {
  const results = computeResults(poll, votes);
  if (results.length === 0 || results[0].count === 0) return null;
  if (results.length > 1 && results[1].count === results[0].count) return null;
  return results[0];
}

/** All options tied at the highest vote count (empty when no votes yet). */
export function getTiedLeaders(poll: Poll, votes: Vote[]): OptionResult[] {
  const results = computeResults(poll, votes);
  if (results.length === 0 || results[0].count === 0) return [];
  return results.filter((r) => r.count === results[0].count);
}

export function isTieAtTop(poll: Poll, votes: Vote[]): boolean {
  return getTiedLeaders(poll, votes).length > 1;
}

/** How many votes the leader is ahead by (0 when tied or no votes). */
export function leaderMargin(poll: Poll, votes: Vote[]): number {
  const results = computeResults(poll, votes);
  if (results.length < 2 || results[0].count === 0) return 0;
  return results[0].count - results[1].count;
}

/** Voters who backed a given option, most recent first. */
export function backersFor(poll: Poll, votes: Vote[], optionId: string): Vote[] {
  return votes
    .filter((v) => v.pollId === poll.id && v.optionIds.includes(optionId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** The most recent ballot on this poll, or null. */
export function lastVote(poll: Poll, votes: Vote[]): Vote | null {
  const mine = votes.filter((v) => v.pollId === poll.id);
  if (mine.length === 0) return null;
  return mine.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

export function canSeeResults(
  poll: Poll,
  viewerVoted: boolean,
  isOwner: boolean,
): boolean {
  switch (poll.resultsVisibility) {
    case "live":
      return true;
    case "afterVote":
      return viewerVoted || isOwner;
    case "afterClose":
      return poll.status !== "open" || isOwner;
    case "creator":
      return isOwner;
  }
}

export interface PollInputErrors {
  question?: string;
  options?: string;
}

/** Shared validation for the create/edit form: question required, 2–10 non-empty options. */
export function validatePollInput(question: string, options: string[]): PollInputErrors {
  const errors: PollInputErrors = {};
  if (question.trim().length === 0) errors.question = "Give your poll a question.";
  const filled = options.map((o) => o.trim()).filter((o) => o.length > 0);
  if (filled.length < 2) errors.options = "Add at least 2 options.";
  else if (options.length > 10) errors.options = "A poll can have at most 10 options.";
  return errors;
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
