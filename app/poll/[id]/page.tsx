import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PollPage } from "@/components/PollPage";
import { getServerPollBundle } from "@/lib/server-store";

export default async function PollDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = getServerPollBundle(id);
  if (bundle?.poll.code) {
    redirect(`/p/${bundle.poll.code}`);
  }

  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 pt-10"><p>Loading poll…</p></div>}>
      <PollPage codeOrId={id} />
    </Suspense>
  );
}
