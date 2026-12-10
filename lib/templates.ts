import type { ChoiceType, ResultsVisibility } from "./types";

export interface PollTemplate {
  id: string;
  name: string;
  question: string;
  options: string[];
  choiceType: ChoiceType;
  resultsVisibility: ResultsVisibility;
  allowSuggestions: boolean;
}

export const TEMPLATES: PollTemplate[] = [
  {
    id: "pizza-night",
    name: "Pizza night",
    question: "Pizza night: what are we ordering?",
    options: ["Detroit-style from Emmy's", "Pepperoni from Slice House", "Veggie supreme from Nino's", "Margherita from Lupa"],
    choiceType: "single",
    resultsVisibility: "live",
    allowSuggestions: true,
  },
  {
    id: "film-night",
    name: "Film night",
    question: "Film night: what are we watching?",
    options: ["A comedy", "A thriller", "An animation", "A classic we all missed"],
    choiceType: "single",
    resultsVisibility: "live",
    allowSuggestions: true,
  },
  {
    id: "weekend-plan",
    name: "Weekend plan",
    question: "Weekend plan: what are we doing Saturday?",
    options: ["Hike in the morning", "Beach day", "Cook together at mine", "City wander + coffee"],
    choiceType: "multi",
    resultsVisibility: "live",
    allowSuggestions: true,
  },
  {
    id: "lunch-spot",
    name: "Lunch spot",
    question: "Lunch spot: where are we eating today?",
    options: ["The taco truck", "Noodle bar", "Salad place", "Burger joint"],
    choiceType: "single",
    resultsVisibility: "afterVote",
    allowSuggestions: false,
  },
  {
    id: "game-night",
    name: "Game night",
    question: "Game night: what are we playing?",
    options: ["Board games", "Card games", "Video games", "Trivia"],
    choiceType: "single",
    resultsVisibility: "live",
    allowSuggestions: true,
  },
  {
    id: "book-club",
    name: "Book club",
    question: "Book club: what do we read next?",
    options: ["A mystery", "A sci-fi epic", "A memoir", "Short stories"],
    choiceType: "single",
    resultsVisibility: "afterClose",
    allowSuggestions: true,
  },
];
