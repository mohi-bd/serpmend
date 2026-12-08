import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { randomUUID } from "crypto";
import { ensureSchema, getMemoryStores } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { UserSession } from "@/lib/types";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120).optional(),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`register:${ip}`, 10, 10 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many signup attempts. Please try again in ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email;
    const name = parsed.data.name || email.split("@")[0];
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    const pool = await ensureSchema();
    let user: UserSession;

    if (!pool) {
      const { users } = getMemoryStores();
      if (users.has(email)) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 }
        );
      }
      user = { id: randomUUID(), name, email, role: "user" };
      users.set(email, { ...user, passwordHash });
    } else {
      const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [email]);
      if ((existing.rowCount ?? 0) > 0) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 }
        );
      }
      const inserted = await pool.query<{ id: string; name: string; email: string; role: "user" | "admin" }>(
        `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, role`,
        [name, email, passwordHash]
      );
      user = inserted.rows[0];
    }

    await setSessionCookie(user);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Could not create account. Please try again." }, { status: 500 });
  }
}
