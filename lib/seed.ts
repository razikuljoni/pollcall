import type { Poll, StoreData, Suggestion, Vote } from "./types";
import { newId } from "./tally";
import { presetToClosesAt } from "./time";

/**
 * The seeded sample poll — labelled "Sample data" in the UI.
 * Mirrors the reference screenshot: 11 votes, Detroit-style in the lead.
 * These are sample voters for the demo poll only; no invented users anywhere else.
 */
export function buildSeedData(ownerId: string, now = new Date()): StoreData {
  const pollId = "pizza-night";
  const createdAt = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();

  const poll: Poll = {
    id: pollId,
    question: "Pizza night: what are we ordering?",
    options: [
      { id: "opt-detroit", text: "Detroit-style from Emmy's", suggestedBy: "Priya", suggestedByAvatar: "Priya" },
      { id: "opt-pepperoni", text: "Pepperoni from Slice House" },
      { id: "opt-veggie", text: "Veggie supreme from Nino's", suggestedBy: "Jonah", suggestedByAvatar: "Jonah" },
      { id: "opt-margherita", text: "Margherita from Lupa" },
    ],
    status: "open",
    closesAt: presetToClosesAt("tonight", now),
    choiceType: "single",
    resultsVisibility: "live",
    allowSuggestions: true,
    createdAt,
    ownerId,
    isSample: true,
  };

  // 11 sample ballots: 5 Detroit, 3 Pepperoni, 2 Veggie, 1 Margherita.
  const ballots: { name: string; seed: string; optionId: string; minutesAgo: number }[] = [
    { name: "Priya", seed: "Priya", optionId: "opt-detroit", minutesAgo: 2 },
    { name: "Jonah", seed: "Jonah", optionId: "opt-veggie", minutesAgo: 6 },
    { name: "Sam", seed: "Sam", optionId: "opt-detroit", minutesAgo: 11 },
    { name: "Milo", seed: "Milo", optionId: "opt-pepperoni", minutesAgo: 18 },
    { name: "Zoe", seed: "Zoe", optionId: "opt-detroit", minutesAgo: 24 },
    { name: "Leo", seed: "Leo", optionId: "opt-veggie", minutesAgo: 31 },
    { name: "Ruby", seed: "Ruby", optionId: "opt-pepperoni", minutesAgo: 40 },
    { name: "Max", seed: "Max", optionId: "opt-detroit", minutesAgo: 52 },
    { name: "Ivy", seed: "Ivy", optionId: "opt-margherita", minutesAgo: 63 },
    { name: "Oscar", seed: "Oscar", optionId: "opt-pepperoni", minutesAgo: 75 },
    { name: "Luna", seed: "Luna", optionId: "opt-detroit", minutesAgo: 90 },
  ];

  const votes: Vote[] = ballots.map((b) => ({
    pollId,
    voterId: `sample-${b.seed.toLowerCase()}`,
    voterName: b.name,
    avatarSeed: b.seed,
    optionIds: [b.optionId],
    updatedAt: new Date(now.getTime() - b.minutesAgo * 60 * 1000).toISOString(),
  }));

  const suggestions: Suggestion[] = [
    {
      id: newId(),
      pollId,
      text: "Just order salads",
      suggestedBy: "Sam",
      avatarSeed: "Sam",
      status: "pending",
      createdAt: new Date(now.getTime() - 9 * 60 * 1000).toISOString(),
    },
  ];

  return {
    version: 1,
    ownerId,
    identity: null,
    polls: [poll],
    votes,
    suggestions,
    seeded: true,
  };
}
