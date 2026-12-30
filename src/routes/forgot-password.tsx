import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Shield, Mail, MailCheck, ArrowLeft } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { requestPasswordResetFn } from "@/lib/auth";
import { TiltCard } from "@/components/effects/tilt-card";

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordPage,
  head: () => ({
    meta: [
      { title: "Forgot password — CyberInfo" },
      { name: "description", content: "Request a password reset link for your CyberInfo account." },
    ],
  }),
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetMutation = useMutation({
    mutationFn: (vars: { email: string }) => requestPasswordResetFn({ data: vars }),
    onSuccess: (_res, vars) => {
      setSubmittedEmail(vars.email);
    },
    onError: (err: Error) => {
      setError(err.message || "Could not send reset email. Please try again.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    resetMutation.mutate({ email });
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div className="pointer-events-none absolute inset-0 cyber-grid-bg" />
      <div className="pointer-events-none absolute inset-0 cyber-ambient-glow" />

      <TiltCard maxTilt={4} className="relative z-10 w-full max-w-md" glare>
        <div className="scan-line" />
        <div className="p-8">
          {submittedEmail ? (
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-low/15 text-low">
                <MailCheck className="h-6 w-6" />
              </div>
              <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground">
                Check your email
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                If an account exists for{" "}
                <span className="font-medium text-foreground">{submittedEmail}</span>, we sent a
                password reset link. Open the link in your inbox to choose a new password.
              </p>
              <Link
                to="/login"
                className="mt-6 w-full rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90"
              >
                Back to sign in
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-center">
                <div className="icon-orbit gradient-cyan flex h-12 w-12 items-center justify-center rounded-xl shadow-lg shadow-cyan/20">
                  <Shield className="h-6 w-6 text-primary-foreground" />
                </div>
              </div>
              <h1 className="mt-6 text-center text-2xl font-semibold tracking-tight text-foreground">
                Reset your password
              </h1>
              <p className="mt-2 text-center text-sm text-muted-foreground">
                Enter your account email and we&apos;ll send you a reset link
              </p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="email" className="text-xs font-medium text-muted-foreground">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-input bg-secondary px-10 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                      placeholder="name@company.com"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={resetMutation.isPending}
                  className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90 hover:shadow-lg hover:shadow-cyan/20 disabled:opacity-50"
                >
                  {resetMutation.isPending ? "Sending link..." : "Send reset link"}
                </button>
              </form>

              <div className="mt-6 text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </TiltCard>
    </div>
  );
}
