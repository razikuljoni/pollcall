import { describe, expect, it } from "vitest";
import {
  backersFor,
  buildResultsCsv,
  canSeeResults,
  computeInstantRunoff,
  computeResults,
  getLeader,
  getTiedLeaders,
  isTieAtTop,
  isValidHttpsUrl,
  leaderMargin,
  tallyVotes,
  validatePollInput,
  voterCount,
} from "../tally";
import type { Poll, Vote } from "../types";

function makePoll(overrides: Partial<Poll> = {}): Poll {
  return {
    id: "poll-1",
    question: "What should we do?",
    options: [
      { id: "a", text: "Hike" },
      { id: "b", text: "Beach" },
      { id: "c", text: "Cook" },
    ],
    status: "open",
    closesAt: null,
    choiceType: "single",
    resultsVisibility: "live",
    allowSuggestions: false,
    createdAt: "2026-12-10T10:00:00.000Z",
    ownerId: "owner-1",
    ...overrides,
  };
}

function vote(voterId: string, optionIds: string[], updatedAt = "2026-12-10T10:00:00.000Z"): Vote {
  return { pollId: "poll-1", voterId, voterName: voterId, avatarSeed: voterId, optionIds, updatedAt };
}

describe("tallyVotes", () => {
  it("counts ballots per option and ignores votes for other polls", () => {
    const poll = makePoll();
    const votes = [
      vote("v1", ["a"]),
      vote("v2", ["a"]),
      vote("v3", ["b"]),
      { ...vote("v4", ["a"]), pollId: "other-poll" },
    ];
    const counts = tallyVotes(poll, votes);
    expect(counts.get("a")).toBe(2);
    expect(counts.get("b")).toBe(1);
    expect(counts.get("c")).toBe(0);
  });

  it("ignores option ids that are not in the poll and dedupes within a ballot", () => {
    const poll = makePoll();
    const votes = [vote("v1", ["a", "a", "ghost"]), vote("v2", ["a", "b"])];
    const counts = tallyVotes(poll, votes);
    expect(counts.get("a")).toBe(2);
    expect(counts.get("b")).toBe(1);
  });

  it("counts multi-choice ballots once per selected option", () => {
    const poll = makePoll({ choiceType: "multi" });
    const votes = [vote("v1", ["a", "b"]), vote("v2", ["b", "c"])];
    const counts = tallyVotes(poll, votes);
    expect(counts.get("a")).toBe(1);
    expect(counts.get("b")).toBe(2);
    expect(counts.get("c")).toBe(1);
  });
});

describe("voterCount", () => {
  it("counts distinct voters, not ballots", () => {
    const poll = makePoll();
    expect(voterCount(poll, [vote("v1", ["a"]), vote("v1", ["b"]), vote("v2", ["a"])])).toBe(2);
  });
});

describe("computeResults", () => {
  it("sorts by count desc and computes honest percentages of voters", () => {
    const poll = makePoll();
    const votes = [vote("v1", ["a"]), vote("v2", ["a"]), vote("v3", ["b"]), vote("v4", ["a"])];
    const results = computeResults(poll, votes);
    expect(results.map((r) => r.optionId)).toEqual(["a", "b", "c"]);
    expect(results[0]).toEqual({ optionId: "a", text: "Hike", count: 3, pct: 75 });
    expect(results[1].pct).toBe(25);
    expect(results[2].pct).toBe(0);
  });

  it("returns zero counts and zero percentages with no votes", () => {
    const poll = makePoll();
    const results = computeResults(poll, []);
    expect(results.every((r) => r.count === 0 && r.pct === 0)).toBe(true);
  });

  it("breaks count ties by original option order", () => {
    const poll = makePoll();
    const results = computeResults(poll, [vote("v1", ["b"]), vote("v2", ["c"])]);
    expect(results.map((r) => r.optionId)).toEqual(["b", "c", "a"]);
  });
});

describe("leader / tie logic", () => {
  it("returns the leader when one option is strictly ahead", () => {
    const poll = makePoll();
    const votes = [vote("v1", ["a"]), vote("v2", ["a"]), vote("v3", ["b"])];
    expect(getLeader(poll, votes)?.optionId).toBe("a");
    expect(leaderMargin(poll, votes)).toBe(1);
    expect(isTieAtTop(poll, votes)).toBe(false);
  });

  it("returns null leader and both tied options on a tie", () => {
    const poll = makePoll();
    const votes = [vote("v1", ["a"]), vote("v2", ["b"])];
    expect(getLeader(poll, votes)).toBeNull();
    expect(isTieAtTop(poll, votes)).toBe(true);
    expect(getTiedLeaders(poll, votes).map((r) => r.optionId)).toEqual(["a", "b"]);
    expect(leaderMargin(poll, votes)).toBe(0);
  });

  it("returns null leader with no votes", () => {
    const poll = makePoll();
    expect(getLeader(poll, [])).toBeNull();
    expect(getTiedLeaders(poll, [])).toEqual([]);
    expect(isTieAtTop(poll, [])).toBe(false);
  });

  it("finds a three-way tie", () => {
    const poll = makePoll();
    const votes = [vote("v1", ["a"]), vote("v2", ["b"]), vote("v3", ["c"])];
    expect(getTiedLeaders(poll, votes)).toHaveLength(3);
  });
});

describe("backersFor", () => {
  it("returns backers most recent first", () => {
    const poll = makePoll();
    const votes = [
      vote("v1", ["a"], "2026-12-10T10:00:00.000Z"),
      vote("v2", ["a"], "2026-12-10T10:05:00.000Z"),
      vote("v3", ["b"], "2026-12-10T10:06:00.000Z"),
    ];
    expect(backersFor(poll, votes, "a").map((v) => v.voterId)).toEqual(["v2", "v1"]);
  });
});

describe("canSeeResults", () => {
  const base = makePoll();
  it("live: everyone sees results", () => {
    expect(canSeeResults({ ...base, resultsVisibility: "live" }, false, false)).toBe(true);
  });
  it("afterVote: only voters and the owner", () => {
    expect(canSeeResults({ ...base, resultsVisibility: "afterVote" }, false, false)).toBe(false);
    expect(canSeeResults({ ...base, resultsVisibility: "afterVote" }, true, false)).toBe(true);
    expect(canSeeResults({ ...base, resultsVisibility: "afterVote" }, false, true)).toBe(true);
  });
  it("afterClose: hidden while open, visible once closed", () => {
    expect(canSeeResults({ ...base, resultsVisibility: "afterClose", status: "open" }, false, false)).toBe(false);
    expect(canSeeResults({ ...base, resultsVisibility: "afterClose", status: "closed" }, false, false)).toBe(true);
  });
  it("creator: only the owner", () => {
    expect(canSeeResults({ ...base, resultsVisibility: "creator" }, true, false)).toBe(false);
    expect(canSeeResults({ ...base, resultsVisibility: "creator" }, false, true)).toBe(true);
  });
});

describe("validatePollInput", () => {
  it("requires a question", () => {
    expect(validatePollInput("  ", ["A", "B"]).question).toBeTruthy();
  });
  it("requires at least 2 non-empty options", () => {
    expect(validatePollInput("Q?", ["A", " "]).options).toBeTruthy();
    expect(validatePollInput("Q?", ["A", "B"]).options).toBeUndefined();
  });
  it("caps at 10 options", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `Opt ${i}`);
    expect(validatePollInput("Q?", ten).options).toBeUndefined();
    expect(validatePollInput("Q?", [...ten, "Extra"]).options).toBeTruthy();
  });
});

describe("ranked-choice IRV, image URLs, and CSV export", () => {
  it("computes instant-runoff elimination across 3 options", () => {
    const rankedPoll: Poll = {
      id: "ranked-1",
      question: "Best cuisine?",
      options: [
        { id: "a", text: "Tacos" },
        { id: "b", text: "Ramen" },
        { id: "c", text: "Pizza" },
      ],
      status: "closed",
      closesAt: null,
      choiceType: "ranked",
      resultsVisibility: "live",
      allowSuggestions: false,
      createdAt: "2026-01-01T00:00:00Z",
      ownerId: "owner-1",
    };
    const votes: Vote[] = [
      { pollId: "ranked-1", voterId: "v1", voterName: "Ada", avatarSeed: "Ada", optionIds: ["a", "b", "c"], updatedAt: "2026-01-01T00:01:00Z" },
      { pollId: "ranked-1", voterId: "v2", voterName: "Bob", avatarSeed: "Bob", optionIds: ["a", "b", "c"], updatedAt: "2026-01-01T00:02:00Z" },
      { pollId: "ranked-1", voterId: "v3", voterName: "Cat", avatarSeed: "Cat", optionIds: ["b", "c", "a"], updatedAt: "2026-01-01T00:03:00Z" },
      { pollId: "ranked-1", voterId: "v4", voterName: "Dan", avatarSeed: "Dan", optionIds: ["b", "c", "a"], updatedAt: "2026-01-01T00:04:00Z" },
      { pollId: "ranked-1", voterId: "v5", voterName: "Eve", avatarSeed: "Eve", optionIds: ["c", "b", "a"], updatedAt: "2026-01-01T00:05:00Z" },
    ];
    // Round 1: a=2, b=2, c=1 -> c eliminated, Eve's vote transfers to b -> Round 2: b=3 (60%), a=2
    const irv = computeInstantRunoff(rankedPoll, votes);
    expect(irv.rounds).toHaveLength(2);
    expect(irv.rounds[0].eliminatedIds).toEqual(["c"]);
    expect(irv.winnerId).toBe("b");
    expect(getLeader(rankedPoll, votes)?.optionId).toBe("b");
  });

  it("validates https image URLs only", () => {
    expect(isValidHttpsUrl("https://example.com/pic.png")).toBe(true);
    expect(isValidHttpsUrl("http://example.com/pic.png")).toBe(false);
    expect(isValidHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpsUrl("data:image/png;base64,AAA")).toBe(false);
    expect(isValidHttpsUrl("")).toBe(false);
  });

  it("exports CSV with one row per ballot and no voter IDs", () => {
    const p: Poll = {
      id: "p1",
      question: "Q",
      options: [
        { id: "o1", text: "Alpha" },
        { id: "o2", text: "Beta, Jr." },
      ],
      status: "closed",
      closesAt: null,
      choiceType: "ranked",
      resultsVisibility: "live",
      allowSuggestions: false,
      createdAt: "2026-01-01T00:00:00Z",
      ownerId: "owner",
    };
    const csv = buildResultsCsv(p, [
      {
        pollId: "p1",
        voterId: "secret-voter-uuid",
        voterName: "Ada",
        avatarSeed: "Ada",
        optionIds: ["o1", "o2"],
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ]);
    expect(csv).toContain("Voter,Options,Time");
    expect(csv).toContain('Ada,"Alpha > Beta, Jr.",2026-01-01T00:00:00Z');
    expect(csv).not.toContain("secret-voter-uuid");
  });
});
