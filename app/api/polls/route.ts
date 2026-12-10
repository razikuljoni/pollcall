import { NextResponse } from "next/server";
import { createServerPoll, type CreateServerPollInput } from "@/lib/server-store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateServerPollInput;
    const result = createServerPoll(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    const { poll } = result.bundle;
    return NextResponse.json({ id: poll.id, code: poll.code, bundle: result.bundle }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}
