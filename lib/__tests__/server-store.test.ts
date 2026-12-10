import { beforeEach, describe, expect, it } from "vitest";
import {
  addServerSuggestion,
  castServerVote,
  checkRateLimit,
  createServerPoll,
  createServerTiebreak,
  getServerPollBundle,
  resetServerStoreForTest,
  resolveServerSuggestion,
  updateServerPoll,
} from "../server-store";

describe("server-store", () => {
  beforeEach(() => {
    resetServerStoreForTest();
  });

  it("creates a poll with a 6-char code without lookalikes and resolves by code or id", () => {
    const res = createServerPoll({
      question: "Lunch spot?",
      options: ["Tacos", "Ramen"],
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.bundle.poll.code).toMatch(/^[2-9A-HJ-NP-Za-km-z]{6}$/);
    expect(getServerPollBundle(res.bundle.poll.code!)?.poll.id).toBe(res.bundle.poll.id);
    expect(getServerPollBundle(res.bundle.poll.id)?.poll.code).toBe(res.bundle.poll.code);
  });

  it("overwrites existing ballot for same voterId and rejects invalid options", () => {
    const created = createServerPoll({ question: "Pick", options: ["A", "B"] });
    if (!created.ok) throw new Error("failed");
    const { poll } = created.bundle;

    const v1 = castServerVote(poll.code!, {
      voterId: "voter-1",
      voterName: "Ada",
      avatarSeed: "Felix",
      optionIds: [poll.options[0].id],
    });
    expect(v1.ok).toBe(true);

    const v2 = castServerVote(poll.code!, {
      voterId: "voter-1",
      voterName: "Ada",
      avatarSeed: "Felix",
      optionIds: [poll.options[1].id],
    });
    expect(v2.ok).toBe(true);
    if (v2.ok) {
      expect(v2.bundle.votes).toHaveLength(1);
      expect(v2.bundle.votes[0].optionIds).toEqual([poll.options[1].id]);
    }

    const bad = castServerVote(poll.code!, {
      voterId: "voter-2",
      voterName: "Bob",
      avatarSeed: "Luna",
      optionIds: ["nonexistent"],
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.status).toBe(400);
  });

  it("supports suggestions approval, close/reopen, and sudden-death tiebreak", () => {
    const created = createServerPoll({ question: "Film?", options: ["Dune", "Alien"] });
    if (!created.ok) throw new Error("failed");
    const { poll } = created.bundle;

    const s = addServerSuggestion(poll.code!, { text: "Arrival", suggestedBy: "Sam", avatarSeed: "Sam" });
    expect(s.ok).toBe(true);
    if (!s.ok) return;

    const approved = resolveServerSuggestion(poll.code!, s.suggestion.id, "approve");
    expect(approved.ok).toBe(true);
    if (approved.ok) {
      expect(approved.bundle.poll.options).toHaveLength(3);
      expect(approved.bundle.suggestions[0].status).toBe("approved");
    }

    const closed = updateServerPoll(poll.code!, { status: "closed" });
    expect(closed?.poll.status).toBe("closed");

    const tie = createServerTiebreak(poll.code!, [poll.options[0].id, poll.options[1].id]);
    expect(tie.ok).toBe(true);
    if (tie.ok) {
      expect(tie.bundle.poll.status).toBe("tiebreak");
      expect(tie.bundle.poll.options).toHaveLength(2);
    }
  });

  it("enforces sliding-window rate limit of 10 requests per 10s per ip+poll", () => {
    const base = 1_000_000;
    for (let i = 0; i < 10; i++) {
      expect(checkRateLimit("1.2.3.4", "poll-1", base + i * 100).allowed).toBe(true);
    }
    const blocked = checkRateLimit("1.2.3.4", "poll-1", base + 1500);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);

    expect(checkRateLimit("1.2.3.4", "poll-1", base + 10_500).allowed).toBe(true);
  });
});
