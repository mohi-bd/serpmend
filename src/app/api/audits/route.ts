import { NextResponse } from "next/server";
import { z } from "zod";
import { runLiveAudit } from "@/lib/auditor";
import { saveAudit } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const maxDuration = 30;

const auditRequestSchema = z.object({
  url: z.string().trim().min(3, "Please enter a valid website URL").max(500),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`audit:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit reached. Please wait ${rl.retryAfterSec}s before running another audit.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await request.json();
    const parsed = auditRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid URL" },
        { status: 400 }
      );
    }

    const session = await getSession();
    const audit = await runLiveAudit(parsed.data.url);
    const saved = await saveAudit(audit, session?.id ?? null);

    return NextResponse.json(
      {
        shareSlug: saved.shareSlug,
        healthScore: saved.healthScore,
        domain: saved.domain,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Audit failed. Please try again.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
