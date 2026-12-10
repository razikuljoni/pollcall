import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api-helpers";
import { castServerVote } from "@/lib/server-store";

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const limited = enforceRateLimit(request, code);
  if (limited) return limited;

  try {
    const body = (await request.json()) as {
      voterId: string;
      voterName: string;
      avatarSeed: string;
      optionIds: string[];
    };
    const result = castServerVote(code, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result.bundle);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}
