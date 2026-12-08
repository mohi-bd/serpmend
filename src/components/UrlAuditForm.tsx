"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface UrlAuditFormProps {
  compact?: boolean;
  showSamples?: boolean;
  buttonLabel?: string;
}

export function UrlAuditForm({
  compact = false,
  showSamples = true,
  buttonLabel = "Check my site",
}: UrlAuditFormProps) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submitAudit(target: string) {
    const clean = target.trim();
    if (!clean) {
      setError("Enter a website URL first, e.g. pristren.com");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not complete audit.");
        setLoading(false);
        return;
      }
      router.push(`/report/${data.shareSlug}`);
    } catch {
      setError("Network error while auditing. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div>
      <form
        className="urlbar"
        style={compact ? { maxWidth: 440 } : { marginTop: 32 }}
        onSubmit={(e) => {
          e.preventDefault();
          submitAudit(url);
        }}
      >
        {!compact && <span className="urlbar__prefix">https://</span>}
        <label className="visually-hidden" htmlFor={compact ? "url-compact" : "url-main"}>
          Website URL
        </label>
        <input
          id={compact ? "url-compact" : "url-main"}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={compact ? "Check another site…" : "yourwebsite.com"}
          autoComplete="off"
          disabled={loading}
          style={compact ? { paddingLeft: 12, fontSize: "1rem" } : undefined}
        />
        <button
          className={compact ? "btn btn--ink" : "btn btn--primary btn--lg"}
          type="submit"
          disabled={loading}
        >
          {loading ? "Inspecting…" : buttonLabel}
        </button>
      </form>

      {loading && (
        <p className="muted mono" style={{ fontSize: 13, marginTop: 10 }}>
          Fetching live HTML, headers, robots.txt, sitemap &amp; sampling links…
        </p>
      )}

      {error && (
        <div className="alert-err" role="alert">
          {error}
        </div>
      )}

      {showSamples && !compact && (
        <>
          <div className="hero__meta label">
            <span>No signup</span>
            <span>22 SEO + AI checks</span>
            <span>~5 seconds</span>
          </div>
          <div className="samples">
            <span className="muted" style={{ fontSize: 14 }}>
              Try:
            </span>
            {["pristren.com", "vercel.com", "example.com"].map((sample) => (
              <button
                key={sample}
                type="button"
                className="chip"
                disabled={loading}
                onClick={() => {
                  setUrl(sample);
                  submitAudit(sample);
                }}
              >
                {sample}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
