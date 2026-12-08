"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { UserSession } from "@/lib/types";

export function Navbar({ initialUser }: { initialUser?: UserSession | null }) {
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(initialUser ?? null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
    if (initialUser === undefined) {
      fetch("/api/auth/me")
        .then((r) => r.json())
        .then((d) => setUser(d.user ?? null))
        .catch(() => {});
    }
  }, [initialUser]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "";
    try {
      localStorage.setItem("serpmend_theme", next ? "dark" : "light");
    } catch {}
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="nav">
      <div className="container">
        <Link className="logo" href="/">
          serp<b>mend</b>
          <span className="stitch" aria-hidden="true" />
        </Link>

        <nav className="nav__links" aria-label="Main navigation">
          <Link className="btn btn--ghost btn--sm" href="/#how-it-works">
            How it works
          </Link>
          <Link className="btn btn--ghost btn--sm" href="/checklist">
            SEO checklist
          </Link>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={toggleTheme}
            aria-label="Toggle dark or light theme"
          >
            {dark ? "☀ Light" : "◐ Dark"}
          </button>

          {user ? (
            <>
              <Link className="btn btn--ghost btn--sm" href="/dashboard">
                Dashboard
              </Link>
              <button type="button" className="btn btn--outline btn--sm" onClick={handleLogout}>
                Sign out
              </button>
            </>
          ) : (
            <Link className="btn btn--outline btn--sm" href="/login">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
