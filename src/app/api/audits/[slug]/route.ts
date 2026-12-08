import { NextResponse } from "next/server";
import { getAuditBySlug } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const audit = await getAuditBySlug(slug);
  if (!audit) {
    return NextResponse.json({ error: "Audit report not found." }, { status: 404 });
  }

  const session = await getSession();
  const unlocked = Boolean(session);

  if (unlocked) {
    return NextResponse.json({ unlocked: true, audit });
  }

  // Freemium server-side gate: guests get score, SERP preview & top 4 issue summaries
  const previewIssues = audit.issues.slice(0, 4).map((i) => ({
    ...i,
    fixSteps: [],
    codeSnippet: "",
    references: [],
  }));

  return NextResponse.json({
    unlocked: false,
    lockedCount: Math.max(0, audit.issues.length - 4),
    audit: {
      ...audit,
      issues: previewIssues,
    },
  });
}
