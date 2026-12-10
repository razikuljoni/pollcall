export type ChoiceType = "single" | "multi" | "ranked";
export type ResultsVisibility = "live" | "afterVote" | "afterClose" | "creator";
export type PollStatus = "open" | "closed" | "reveal" | "tiebreak";

export interface PollOption {
  id: string;
  text: string;
  /** Optional validated https:// image URL for the option. */
  imageUrl?: string;
  /** Name of the voter who suggested this option (if it came from a suggestion). */
  suggestedBy?: string;
  /** Avatar seed of the suggester. */
  suggestedByAvatar?: string;
}

export interface Poll {
  id: string;
  /** Short 6-character share code (base62 without lookalikes). */
  code?: string;
  question: string;
  options: PollOption[];
  status: PollStatus;
  /** ISO timestamp, or null for no deadline. */
  closesAt: string | null;
  choiceType: ChoiceType;
  resultsVisibility: ResultsVisibility;
  allowSuggestions: boolean;
  createdAt: string;
  ownerId: string;
  /** True for the seeded sample poll — shown with a "Sample data" label. */
  isSample?: boolean;
  /** True when a local poll failed to upload to the server during migration. */
  syncPending?: boolean;
  /** When status is "tiebreak", the id of the poll this round settles. */
  tiebreakOf?: string;
  /** When status is "tiebreak", the option ids from the original poll in the runoff. */
  tiebreakOptions?: string[];
  /** Option ids removed by the creator while votes existed; their votes stay counted in history but hidden. */
  hiddenOptionIds?: string[];
}

export interface Vote {
  pollId: string;
  voterId: string;
  voterName: string;
  avatarSeed: string;
  optionIds: string[];
  updatedAt: string;
}

export type SuggestionStatus = "pending" | "approved" | "declined";

export interface Suggestion {
  id: string;
  pollId: string;
  text: string;
  suggestedBy: string;
  avatarSeed: string;
  status: SuggestionStatus;
  createdAt: string;
}

export interface Identity {
  id: string;
  name: string;
  avatarSeed: string;
}

export interface StoreData {
  version: 1;
  ownerId: string;
  identity: Identity | null;
  polls: Poll[];
  votes: Vote[];
  suggestions: Suggestion[];
  seeded: boolean;
}

export const STORAGE_KEY = "pollcall:v1";
export const THEME_KEY = "pollcall:theme";
