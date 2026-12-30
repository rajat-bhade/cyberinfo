import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Shield, Lock, Eye, EyeOff, CheckCircle2, AlertTriangle } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { resetPasswordFn } from "@/lib/auth";
import { TiltCard } from "@/components/effects/tilt-card";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  head: () => ({
    meta: [
      { title: "Set new password — CyberInfo" },
      { name: "description", content: "Choose a new password for your CyberInfo account." },
    ],
  }),
});

interface RecoveryToken {
  accessToken?: string;
  tokenHash?: string;
}

function ResetPasswordPage() {
  const [token, setToken] = useState<RecoveryToken | null>(null);
  const [checkedUrl, setCheckedUrl] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(window.location.search);

    const accessToken = hashParams.get("access_token") ?? undefined;
    const tokenHash = queryParams.get("token_hash") ?? undefined;
    const hashError = hashParams.get("error_description") ?? queryParams.get("error_description");

    if (hashError) {
      setError(hashError);
    }

    if (accessToken || tokenHash) {
      setToken({ accessToken, tokenHash });
      // Remove sensitive tokens from the address bar and browser history.
      window.history.replaceState(null, "", window.location.pathname);
    }
    setCheckedUrl(true);
  }, []);

  const mutation = useMutation({
    mutationFn: (vars: { accessToken?: string; tokenHash?: string; password: string }) =>
      resetPasswordFn({ data: vars }),
    onSuccess: () => {
      setDone(true);
      setToken(null);
    },
    onError: (err: Error) => {
      setError(err.message || "Could not reset password.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    if (!token) {
      setError("Reset link is missing or expired. Please request a new one.");
      return;
    }
    mutation.mutate({ ...token, password });
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div className="pointer-events-none absolute inset-0 cyber-grid-bg" />
      <div className="pointer-events-none absolute inset-0 cyber-ambient-glow" />

      <TiltCard maxTilt={4} className="relative z-10 w-full max-w-md" glare>
        <div className="scan-line" />
        <div className="p-8">
          {done ? (
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-low/15 text-low">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground">
                Password updated
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Your password has been changed. You can now sign in with your new password.
              </p>
              <Link
                to="/login"
                className="mt-6 w-full rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90"
              >
                Go to sign in
              </Link>
            </div>
          ) : checkedUrl && !token ? (
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground">
                Invalid or expired link
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {error || "This password reset link is missing or has expired. Please request a new one."}
              </p>
              <Link
                to="/forgot-password"
                className="mt-6 w-full rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90"
              >
                Request new reset link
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
                Set a new password
              </h1>
              <p className="mt-2 text-center text-sm text-muted-foreground">
                Choose a strong password of at least 8 characters
              </p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="password" className="text-xs font-medium text-muted-foreground">
                    New password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-input bg-secondary px-10 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                      placeholder="At least 8 characters"
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="confirmPassword"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Confirm new password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full rounded-lg border border-input bg-secondary px-10 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                      placeholder="••••••••"
                      minLength={8}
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
                  disabled={mutation.isPending}
                  className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90 hover:shadow-lg hover:shadow-cyan/20 disabled:opacity-50"
                >
                  {mutation.isPending ? "Updating password..." : "Update password"}
                </button>
              </form>
            </>
          )}
        </div>
      </TiltCard>
    </div>
  );
}
