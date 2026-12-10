import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api-helpers";
import { addServerSuggestion } from "@/lib/server-store";

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const limited = enforceRateLimit(request, code);
  if (limited) return limited;

  try {
    const body = (await request.json()) as {
      text: string;
      suggestedBy: string;
      avatarSeed: string;
    };
    const result = addServerSuggestion(code, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result.bundle, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}
