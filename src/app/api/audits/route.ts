import { NextResponse } from "next/server";
import { z } from "zod";
import { runLiveAudit } from "@/lib/auditor";
import { saveAudit } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const maxDuration = 30;

const auditRequestSchema = z.object({
  url: z.string().trim().min(3, "Please enter a valid website URL").max(500),
});

export async function POST(request: Request) {
  try {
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
