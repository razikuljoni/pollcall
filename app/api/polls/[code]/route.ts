import { NextResponse } from "next/server";
import { getServerPollBundle, updateServerPoll } from "@/lib/server-store";
import type { Poll } from "@/lib/types";

export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const bundle = getServerPollBundle(code);
  if (!bundle) {
    return NextResponse.json({ error: "Poll not found." }, { status: 404 });
  }
  return NextResponse.json(bundle);
}

export async function PATCH(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  try {
    const patch = (await request.json()) as Partial<Poll>;
    const bundle = updateServerPoll(code, patch);
    if (!bundle) {
      return NextResponse.json({ error: "Poll not found." }, { status: 404 });
    }
    return NextResponse.json(bundle);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}
