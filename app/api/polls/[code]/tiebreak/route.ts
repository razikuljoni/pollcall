import { NextResponse } from "next/server";
import { createServerTiebreak } from "@/lib/server-store";

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  try {
    const body = (await request.json()) as { tiedOptionIds: string[] };
    const result = createServerTiebreak(code, body.tiedOptionIds ?? []);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result.bundle, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}
