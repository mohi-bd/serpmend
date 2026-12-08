"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/dashboard";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = mode === "register" ? { name: name || undefined, email, password } : { email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        setLoading(false);
        return;
      }
      router.push(nextUrl.startsWith("/") ? nextUrl : "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="card auth-card">
      <div className="card__body" style={{ padding: 32 }}>
        <p className="label">{mode === "register" ? "Free account" : "Welcome back"}</p>
        <h1 className="h2" style={{ fontSize: "var(--text-2xl)", marginTop: 8 }}>
          {mode === "register" ? "Unlock the full fix list" : "Sign in to SerpMend"}
        </h1>
        <p className="muted" style={{ margin: "8px 0 24px" }}>
          {mode === "register"
            ? "See every issue, step-by-step fix, copy-ready code, and official Google references. Save sites and track scores over time."
            : "Access your saved sites, full fix guides, and score history."}
        </p>

        <form className="stack" onSubmit={handleSubmit}>
          {mode === "register" && (
            <div className="field">
              <label className="label" htmlFor="name">
                Name (optional)
              </label>
              <input
                id="name"
                className="input"
                type="text"
                placeholder="Mohammad Mohiuddin"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div className="field">
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              required
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              className="input"
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="alert-err" role="alert">
              {error}
            </div>
          )}

          <button className="btn btn--primary btn--lg" style={{ width: "100%" }} type="submit" disabled={loading}>
            {loading
              ? "Please wait…"
              : mode === "register"
                ? "Create free account"
                : "Sign in"}
          </button>
        </form>

        <p className="muted" style={{ fontSize: 13, margin: "16px 0 0", textAlign: "center" }}>
          {mode === "register" ? (
            <>
              Already have an account?{" "}
              <Link href={`/login?next=${encodeURIComponent(nextUrl)}`}>Sign in</Link> · Free forever.
            </>
          ) : (
            <>
              New here?{" "}
              <Link href={`/register?next=${encodeURIComponent(nextUrl)}`}>Create a free account</Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
