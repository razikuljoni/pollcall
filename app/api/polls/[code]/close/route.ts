import { NextResponse } from "next/server";
import { updateServerPoll } from "@/lib/server-store";

export async function POST(_request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const bundle = updateServerPoll(code, { status: "closed" });
  if (!bundle) {
    return NextResponse.json({ error: "Poll not found." }, { status: 404 });
  }
  return NextResponse.json(bundle);
}
