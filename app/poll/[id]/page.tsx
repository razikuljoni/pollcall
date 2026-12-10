import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PollPage } from "@/components/PollPage";
import { getServerPollBundle } from "@/lib/server-store";

async function PollRedirectOrRender({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = getServerPollBundle(id);
  if (bundle?.poll.code) {
    redirect(`/p/${bundle.poll.code}`);
  }
  return <PollPage codeOrId={id} />;
}

export default function PollDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 pt-10"><p>Loading poll…</p></div>}>
      <PollRedirectOrRender params={params} />
    </Suspense>
  );
}
