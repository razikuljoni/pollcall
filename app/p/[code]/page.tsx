import { Suspense } from "react";
import { PollPage } from "@/components/PollPage";

export default async function ShortPollDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 pt-10"><p>Loading poll…</p></div>}>
      <PollPage codeOrId={code} />
    </Suspense>
  );
}
