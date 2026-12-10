"use client";

import { useState } from "react";
import type { ChoiceType, Poll, ResultsVisibility } from "@/lib/types";
import { CLOSING_PRESETS, presetToClosesAt, toLocalInputValue, type ClosingPreset } from "@/lib/time";
import { TEMPLATES, type PollTemplate } from "@/lib/templates";
import { isValidHttpsUrl, validatePollInput } from "@/lib/tally";

export interface PollFormValues {
  question: string;
  options: string[];
  optionImages?: string[];
  closesAt: string | null;
  choiceType: ChoiceType;
  resultsVisibility: ResultsVisibility;
  allowSuggestions: boolean;
}

interface PollFormProps {
  initial?: Partial<PollFormValues>;
  submitLabel: string;
  onSubmit: (values: PollFormValues) => void;
  /** In edit mode the template picker is hidden. */
  showTemplates?: boolean;
}

export function PollForm({ initial, submitLabel, onSubmit, showTemplates = true }: PollFormProps) {
  const [question, setQuestion] = useState(initial?.question ?? "");
  const [options, setOptions] = useState<string[]>(initial?.options ?? ["", ""]);
  const [optionImages, setOptionImages] = useState<string[]>(
    initial?.optionImages ?? (initial?.options ?? ["", ""]).map(() => ""),
  );
  // In edit mode, preserve the existing closing time unless the creator changes it.
  const [preset, setPreset] = useState<ClosingPreset>(() => {
    if (!initial) return "tonight";
    if (initial.closesAt) return "custom";
    return "none";
  });
  const [customClosesAt, setCustomClosesAt] = useState(() =>
    initial?.closesAt ? toLocalInputValue(initial.closesAt) : "",
  );
  const [choiceType, setChoiceType] = useState<ChoiceType>(initial?.choiceType ?? "single");
  const [visibility, setVisibility] = useState<ResultsVisibility>(initial?.resultsVisibility ?? "live");
  const [allowSuggestions, setAllowSuggestions] = useState(initial?.allowSuggestions ?? true);
  const [errors, setErrors] = useState<{ question?: string; options?: string }>({});

  function applyTemplate(t: PollTemplate) {
    setQuestion(t.question);
    setOptions(t.options);
    setOptionImages(t.options.map(() => ""));
    setChoiceType(t.choiceType);
    setVisibility(t.resultsVisibility);
    setAllowSuggestions(t.allowSuggestions);
    setErrors({});
  }

  function setOption(i: number, value: string) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? value : o)));
  }

  function setOptionImage(i: number, value: string) {
    setOptionImages((prev) => prev.map((img, idx) => (idx === i ? value : img)));
  }

  function addOption() {
    if (options.length < 10) {
      setOptions((prev) => [...prev, ""]);
      setOptionImages((prev) => [...prev, ""]);
    }
  }

  function removeOption(i: number) {
    if (options.length > 2) {
      setOptions((prev) => prev.filter((_, idx) => idx !== i));
      setOptionImages((prev) => prev.filter((_, idx) => idx !== i));
    }
  }

  function moveOption(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= options.length) return;
    setOptions((prev) => {
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setOptionImages((prev) => {
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validatePollInput(question, options);
    const badImage = optionImages.some((img, idx) => options[idx]?.trim() && img.trim() && !isValidHttpsUrl(img));
    if (badImage) errs.options = "Option image URLs must start with https://";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    let closesAt: string | null = null;
    if (preset === "custom") {
      closesAt = customClosesAt ? new Date(customClosesAt).toISOString() : null;
    } else {
      closesAt = presetToClosesAt(preset);
    }
    const cleanedOptions: string[] = [];
    const cleanedImages: string[] = [];
    options.forEach((o, i) => {
      const trimmed = o.trim();
      if (trimmed.length > 0) {
        cleanedOptions.push(trimmed);
        cleanedImages.push(optionImages[i]?.trim() ?? "");
      }
    });
    onSubmit({
      question: question.trim(),
      options: cleanedOptions,
      optionImages: cleanedImages,
      closesAt,
      choiceType,
      resultsVisibility: visibility,
      allowSuggestions,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {showTemplates && (
        <section aria-label="Templates">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted">Start from a template</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => applyTemplate(t)}
                className="rounded-full border-2 border-ink bg-surface px-4 py-2 text-sm font-bold transition-transform hover:-translate-y-0.5"
              >
                {t.name}
              </button>
            ))}
          </div>
        </section>
      )}

      <div>
        <label htmlFor="poll-question" className="block font-display text-lg font-extrabold">
          Question
        </label>
        <input
          id="poll-question"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={140}
          placeholder="Pizza night: what are we ordering?"
          aria-invalid={Boolean(errors.question)}
          aria-describedby={errors.question ? "question-error" : undefined}
          className="mt-1 w-full rounded-xl border-2 border-ink bg-surface px-4 py-3 text-lg placeholder:text-muted/60"
        />
        {errors.question && (
          <p id="question-error" role="alert" className="mt-1 text-sm font-semibold text-danger">
            {errors.question}
          </p>
        )}
      </div>

      <fieldset>
        <legend className="font-display text-lg font-extrabold">Options <span className="font-sans text-sm font-medium text-muted">({options.length} of 10)</span></legend>
        <ul className="mt-2 space-y-2">
          {options.map((opt, i) => (
            <li key={i} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-hairline bg-surface text-sm font-bold text-muted" aria-hidden="true">
                  {i + 1}
                </span>
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => setOption(i, e.target.value)}
                  maxLength={100}
                  placeholder={`Option ${i + 1}`}
                  aria-label={`Option ${i + 1}`}
                  className="min-w-0 flex-1 rounded-xl border-2 border-ink bg-surface px-3 py-2.5 placeholder:text-muted/60"
                />
                <span className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => moveOption(i, -1)}
                    disabled={i === 0}
                    aria-label={`Move option ${i + 1} up`}
                    className="rounded-full border-2 border-hairline bg-surface px-2.5 py-1.5 text-sm font-bold disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveOption(i, 1)}
                    disabled={i === options.length - 1}
                    aria-label={`Move option ${i + 1} down`}
                    className="rounded-full border-2 border-hairline bg-surface px-2.5 py-1.5 text-sm font-bold disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => removeOption(i)}
                    disabled={options.length <= 2}
                    aria-label={`Remove option ${i + 1}`}
                    className="rounded-full border-2 border-hairline bg-surface px-2.5 py-1.5 text-sm font-bold text-danger disabled:opacity-40"
                  >
                    ✕
                  </button>
                </span>
              </div>
              <input
                type="url"
                value={optionImages[i] ?? ""}
                onChange={(e) => setOptionImage(i, e.target.value)}
                placeholder={`Optional image URL (https://...) for option ${i + 1}`}
                aria-label={`Option ${i + 1} image URL`}
                className="ml-12 w-[calc(100%-3rem)] rounded-lg border border-hairline bg-paper px-3 py-1.5 text-xs placeholder:text-muted/60"
              />
            </li>
          ))}
        </ul>
        {errors.options && (
          <p role="alert" className="mt-1 text-sm font-semibold text-danger">
            {errors.options}
          </p>
        )}
        <button
          type="button"
          onClick={addOption}
          disabled={options.length >= 10}
          className="mt-3 rounded-full border-2 border-dashed border-ink/50 px-4 py-2 text-sm font-bold transition-colors hover:border-ink disabled:opacity-40"
        >
          + Add option
        </button>
      </fieldset>

      <fieldset>
        <legend className="font-display text-lg font-extrabold">When does voting close?</legend>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Closing time">
          {CLOSING_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={preset === p.id}
              onClick={() => setPreset(p.id)}
              className={`rounded-full border-2 px-4 py-2 text-sm font-bold transition-transform hover:-translate-y-0.5 ${
                preset === p.id ? "border-ink bg-ink text-paper" : "border-ink bg-surface"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <input
            type="datetime-local"
            value={customClosesAt}
            onChange={(e) => setCustomClosesAt(e.target.value)}
            aria-label="Custom closing date and time"
            className="mt-3 rounded-xl border-2 border-ink bg-surface px-3 py-2.5"
          />
        )}
        {initial?.closesAt && (
          <p className="mt-2 text-sm text-muted">
            Currently closes: {new Date(initial.closesAt).toLocaleString()}
            {preset === "none" ? " — switching to no deadline." : ""}
          </p>
        )}
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <fieldset>
          <legend className="font-display text-lg font-extrabold">How many picks?</legend>
          <div className="mt-2 space-y-2">
            {(
              [
                ["single", "One choice", "Each voter picks a single winner."],
                ["multi", "Multiple choices", "Each voter can tick several options."],
                ["ranked", "Ranked choice", "Voters rank options 1st to last; instant-runoff picks the winner."],
              ] as [ChoiceType, string, string][]
            ).map(([value, label, hint]) => (
              <label key={value} className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-hairline bg-surface p-3 has-checked:border-teal">
                <input
                  type="radio"
                  name="choiceType"
                  value={value}
                  checked={choiceType === value}
                  onChange={() => setChoiceType(value)}
                  className="mt-1 accent-teal"
                />
                <span>
                  <span className="block font-bold">{label}</span>
                  <span className="block text-sm text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-display text-lg font-extrabold">Who sees results?</legend>
          <div className="mt-2 space-y-2">
            {(
              [
                ["live", "Live", "Everyone sees results as votes land."],
                ["afterVote", "After you vote", "Results unlock once you have voted."],
                ["afterClose", "After close", "Results stay hidden until voting ends."],
                ["creator", "Creator only", "Only you see results until the reveal."],
              ] as [ResultsVisibility, string, string][]
            ).map(([value, label, hint]) => (
              <label key={value} className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-hairline bg-surface p-3 has-checked:border-teal">
                <input
                  type="radio"
                  name="visibility"
                  value={value}
                  checked={visibility === value}
                  onChange={() => setVisibility(value)}
                  className="mt-1 accent-teal"
                />
                <span>
                  <span className="block font-bold">{label}</span>
                  <span className="block text-sm text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-hairline bg-surface p-4">
        <input
          type="checkbox"
          checked={allowSuggestions}
          onChange={(e) => setAllowSuggestions(e.target.checked)}
          className="h-5 w-5 accent-teal"
        />
        <span>
          <span className="block font-bold">Allow suggestions</span>
          <span className="block text-sm text-muted">Voters can suggest an option; you approve or decline it.</span>
        </span>
      </label>

      <button
        type="submit"
        className="w-full rounded-full bg-leader px-6 py-3.5 font-display text-lg font-extrabold text-white shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
      >
        {submitLabel}
      </button>
    </form>
  );
}
