import type { Poll, Vote } from "./types";

export interface OptionResult {
  optionId: string;
  text: string;
  imageUrl?: string;
  count: number;
  pct: number;
}

export interface IrvRound {
  round: number;
  counts: OptionResult[];
  eliminatedIds: string[];
  activeBallots: number;
}

export interface IrvOutcome {
  rounds: IrvRound[];
  winnerId: string | null;
  tiedIds: string[];
  totalBallots: number;
}

export function isValidHttpsUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Count votes per visible option. For ranked polls, counts first-choice preferences. */
export function tallyVotes(poll: Poll, votes: Vote[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const opt of poll.options) counts.set(opt.id, 0);
  for (const vote of votes) {
    if (vote.pollId !== poll.id) continue;
    if (poll.choiceType === "ranked") {
      const first = vote.optionIds.find((id) => counts.has(id));
      if (first) counts.set(first, (counts.get(first) ?? 0) + 1);
      continue;
    }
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
    ...(opt.imageUrl ? { imageUrl: opt.imageUrl } : {}),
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

/** Instant-runoff voting (IRV) round-by-round tally for ranked-choice polls. */
export function computeInstantRunoff(poll: Poll, votes: Vote[]): IrvOutcome {
  const pollVotes = votes.filter((v) => v.pollId === poll.id);
  const total = pollVotes.length;
  if (poll.options.length === 0 || total === 0) {
    return { rounds: [], winnerId: null, tiedIds: [], totalBallots: total };
  }

  let active = poll.options.map((o) => o);
  const rounds: IrvRound[] = [];
  const optionMap = new Map(poll.options.map((o) => [o.id, o]));

  for (let roundNum = 1; active.length > 0; roundNum++) {
    const activeIds = new Set(active.map((o) => o.id));
    const counts = new Map<string, number>();
    for (const o of active) counts.set(o.id, 0);

    let activeBallots = 0;
    for (const v of pollVotes) {
      const top = v.optionIds.find((id) => activeIds.has(id));
      if (top) {
        counts.set(top, (counts.get(top) ?? 0) + 1);
        activeBallots++;
      }
    }

    const roundResults: OptionResult[] = active
      .map((o) => ({
        optionId: o.id,
        text: o.text,
        ...(o.imageUrl ? { imageUrl: o.imageUrl } : {}),
        count: counts.get(o.id) ?? 0,
        pct: activeBallots === 0 ? 0 : Math.round(((counts.get(o.id) ?? 0) / activeBallots) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    const topCount = roundResults[0]?.count ?? 0;
    const minCount = roundResults[roundResults.length - 1]?.count ?? 0;
    const hasMajority = activeBallots > 0 && topCount * 2 > activeBallots;

    if (hasMajority || active.length === 1) {
      rounds.push({ round: roundNum, counts: roundResults, eliminatedIds: [], activeBallots });
      const leaders = roundResults.filter((r) => r.count === topCount);
      return {
        rounds,
        winnerId: leaders.length === 1 && topCount > 0 ? leaders[0].optionId : null,
        tiedIds: leaders.length > 1 && topCount > 0 ? leaders.map((l) => l.optionId) : [],
        totalBallots: total,
      };
    }

    if (topCount === minCount) {
      rounds.push({ round: roundNum, counts: roundResults, eliminatedIds: [], activeBallots });
      return {
        rounds,
        winnerId: null,
        tiedIds: topCount > 0 ? roundResults.map((r) => r.optionId) : [],
        totalBallots: total,
      };
    }

    const eliminatedIds = roundResults.filter((r) => r.count === minCount).map((r) => r.optionId);
    rounds.push({ round: roundNum, counts: roundResults, eliminatedIds, activeBallots });
    const elimSet = new Set(eliminatedIds);
    active = active.filter((o) => !elimSet.has(o.id) && optionMap.has(o.id));
  }

  return { rounds, winnerId: null, tiedIds: [], totalBallots: total };
}

/** The single leader, or null when there are no votes or a tie at the top. */
export function getLeader(poll: Poll, votes: Vote[]): OptionResult | null {
  if (poll.choiceType === "ranked") {
    const irv = computeInstantRunoff(poll, votes);
    if (!irv.winnerId || irv.rounds.length === 0) return null;
    const lastRound = irv.rounds[irv.rounds.length - 1];
    return lastRound.counts.find((c) => c.optionId === irv.winnerId) ?? null;
  }
  const results = computeResults(poll, votes);
  if (results.length === 0 || results[0].count === 0) return null;
  if (results.length > 1 && results[1].count === results[0].count) return null;
  return results[0];
}

/** All options tied at the highest vote count (empty when no votes yet). */
export function getTiedLeaders(poll: Poll, votes: Vote[]): OptionResult[] {
  if (poll.choiceType === "ranked") {
    const irv = computeInstantRunoff(poll, votes);
    if (irv.tiedIds.length === 0 || irv.rounds.length === 0) return [];
    const lastRound = irv.rounds[irv.rounds.length - 1];
    return lastRound.counts.filter((c) => irv.tiedIds.includes(c.optionId));
  }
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

function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/** Creator CSV export: one row per ballot (voter name, options, timestamp). No voter IDs. */
export function buildResultsCsv(poll: Poll, votes: Vote[]): string {
  const optMap = new Map(poll.options.map((o) => [o.id, o.text]));
  const rows = ["Voter,Options,Time"];
  for (const vote of votes) {
    if (vote.pollId !== poll.id) continue;
    const optionNames = vote.optionIds.map((id) => optMap.get(id) ?? id).join(" > ");
    rows.push([csvCell(vote.voterName), csvCell(optionNames), csvCell(vote.updatedAt)].join(","));
  }
  return rows.join("\n");
}
