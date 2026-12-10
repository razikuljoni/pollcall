import { Suspense } from "react";
import { PollPage } from "@/components/PollPage";

export default function ShortPollDetailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 pt-10"><p>Loading poll…</p></div>}>
      <PollPage />
    </Suspense>
  );
}
