import { NextResponse } from "next/server";
import { resolveServerSuggestion } from "@/lib/server-store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ code: string; id: string }> },
) {
  const { code, id } = await context.params;
  const result = resolveServerSuggestion(code, id, "decline");
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result.bundle);
}
