import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { AuthForm } from "@/components/AuthForm";

export const metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <>
      <Navbar />
      <main className="auth-wrap">
        <Suspense fallback={<div className="muted">Loading…</div>}>
          <AuthForm mode="login" />
        </Suspense>
      </main>
    </>
  );
}
