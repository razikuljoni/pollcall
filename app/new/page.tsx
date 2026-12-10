"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Header } from "@/components/Header";
import { PollForm, type PollFormValues } from "@/components/PollForm";
import { createPollOnServer, pollPath } from "@/lib/store";
import { isValidHttpsUrl, newId } from "@/lib/tally";
import { TEMPLATES } from "@/lib/templates";

function NewPollForm() {
  const router = useRouter();
  const params = useSearchParams();
  const template = TEMPLATES.find((t) => t.id === params.get("template"));

  async function submit(values: PollFormValues) {
    const poll = await createPollOnServer({
      question: values.question,
      options: values.options.map((text, idx) => {
        const img = values.optionImages?.[idx];
        return {
          id: newId(),
          text,
          ...(isValidHttpsUrl(img) ? { imageUrl: img!.trim() } : {}),
        };
      }),
      status: "open",
      closesAt: values.closesAt,
      choiceType: values.choiceType,
      resultsVisibility: values.resultsVisibility,
      allowSuggestions: values.allowSuggestions,
    });
    router.push(pollPath(poll));
  }

  return (
    <div className="min-h-full">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          Create a <span className="highlight-word">poll</span>
        </h1>
        <p className="mt-2 text-muted">
          Share the link and your crew votes from their phones — no accounts, no apps.
        </p>
        <div className="mt-6 rounded-2xl border-2 border-ink bg-surface p-5 shadow-[3px_3px_0_var(--ink)] sm:p-6">
          <PollForm
            submitLabel="Create poll"
            onSubmit={submit}
            initial={
              template
                ? {
                    question: template.question,
                    options: template.options,
                    closesAt: null,
                    choiceType: template.choiceType,
                    resultsVisibility: template.resultsVisibility,
                    allowSuggestions: template.allowSuggestions,
                  }
                : undefined
            }
          />
        </div>
      </main>
    </div>
  );
}

export default function NewPollPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 pt-10"><p>Loading…</p></div>}>
      <NewPollForm />
    </Suspense>
  );
}
