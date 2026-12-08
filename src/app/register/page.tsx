import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { AuthForm } from "@/components/AuthForm";

export const metadata = {
  title: "Create free account",
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <>
      <Navbar />
      <main className="auth-wrap">
        <Suspense fallback={<div className="muted">Loading…</div>}>
          <AuthForm mode="register" />
        </Suspense>
      </main>
    </>
  );
}
