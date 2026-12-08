import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getUserSites } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in to view your dashboard." }, { status: 401 });
  }
  const sites = await getUserSites(session.id);
  return NextResponse.json({ user: session, sites });
}
