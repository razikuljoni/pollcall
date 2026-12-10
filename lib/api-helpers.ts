import { NextResponse } from "next/server";
import { checkRateLimit, resolvePollId } from "./server-store";

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export function enforceRateLimit(request: Request, codeOrId: string): NextResponse | null {
  const pollId = resolvePollId(codeOrId) ?? codeOrId;
  const { allowed, retryAfter } = checkRateLimit(getClientIp(request), pollId);
  if (allowed) return null;
  return NextResponse.json(
    { error: "Too many requests. Please slow down." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
