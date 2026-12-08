import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ensureSchema, getMemoryStores } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import type { UserSession } from "@/lib/types";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const pool = await ensureSchema();
    let user: UserSession | null = null;
    let passwordHash = "";

    if (!pool) {
      const found = getMemoryStores().users.get(email);
      if (found) {
        user = { id: found.id, name: found.name, email: found.email, role: found.role };
        passwordHash = found.passwordHash;
      }
    } else {
      const res = await pool.query(
        `SELECT id, name, email, role, password_hash FROM users WHERE email = $1 LIMIT 1`,
        [email]
      );
      if ((res.rowCount ?? 0) > 0) {
        const row = res.rows[0];
        user = { id: row.id, name: row.name, email: row.email, role: row.role };
        passwordHash = row.password_hash;
      }
    }

    if (!user || !(await bcrypt.compare(password, passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Could not sign in. Please try again." }, { status: 500 });
  }
}
