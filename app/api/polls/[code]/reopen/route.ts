import { NextResponse } from "next/server";
import { getServerPollBundle, updateServerPoll } from "@/lib/server-store";
import { isPast } from "@/lib/time";

export async function POST(_request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const existing = getServerPollBundle(code);
  if (!existing) {
    return NextResponse.json({ error: "Poll not found." }, { status: 404 });
  }
  const patch = isPast(existing.poll.closesAt)
    ? { status: "open" as const, closesAt: null }
    : { status: "open" as const };
  const bundle = updateServerPoll(code, patch);
  return NextResponse.json(bundle);
}
