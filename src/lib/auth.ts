import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "U";
}

export const registerFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: z.string().trim().min(2, "Please enter your full name"),
      email: z.string().email(),
      password: z.string().min(8, "Password must be at least 8 characters"),
    }),
  )
  .handler(async ({ data }) => {
    const { supabaseAuth, publicAppUrl } = await import("../integrations/supabase/auth-client.server");
    // Self-service registration always creates a standard user.
    // Analyst privileges can only be granted by an existing analyst in User Management.
    const assignedRole = "user" as const;

    const { data: signUpData, error } = await supabaseAuth.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: { name: data.name, role: assignedRole },
        emailRedirectTo: `${publicAppUrl()}/login?confirmed=1`,
      },
    });

    if (error) {
      // Supabase returns a generic-ish message here already; surface it as-is.
      throw new Error(error.message);
    }

    // Supabase intentionally returns a user with no error even when the email
    // is already registered (to avoid leaking which emails exist), but the
    // returned identities array is empty in that case.
    const alreadyRegistered = (signUpData.user?.identities?.length ?? 0) === 0;
    if (alreadyRegistered) {
      throw new Error("An account with that email already exists. Try signing in instead.");
    }

    const needsEmailConfirmation = !signUpData.session;

    if (!needsEmailConfirmation && signUpData.user) {
      // Email confirmations are disabled on this Supabase project — log the
      // new user in immediately.
      const { setSessionUser } = await import("./session.server");
      const user = {
        id: signUpData.user.id,
        name: data.name,
        email: data.email,
        initials: initialsOf(data.name),
        role: assignedRole,
      };
      await setSessionUser(user);
      return { needsEmailConfirmation: false as const, user };
    }

    return { needsEmailConfirmation: true as const };
  });

export const loginFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.string().email(),
      password: z.string().min(1),
    }),
  )
  .handler(async ({ data }) => {
    const { supabaseAuth } = await import("../integrations/supabase/auth-client.server");
    const { setSessionUser } = await import("./session.server");
    const { normalizeRole } = await import("./roles");

    const { data: signInData, error } = await supabaseAuth.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        throw new Error("Please confirm your email address before signing in — check your inbox for the link.");
      }
      // Generic message — never reveal whether the email exists.
      throw new Error("Invalid email or password");
    }
    if (!signInData.user) {
      throw new Error("Invalid email or password");
    }

    const meta = signInData.user.user_metadata as { name?: string; role?: string } | null;
    const name = meta?.name?.trim() || signInData.user.email?.split("@")[0] || "User";

    const user = {
      id: signInData.user.id,
      name,
      email: signInData.user.email ?? data.email,
      initials: initialsOf(name),
      role: normalizeRole(meta?.role),
    };
    await setSessionUser(user);
    return { user };
  });

export const getSessionFn = createServerFn({ method: "GET" }).handler(async () => {
  const { getSessionUser } = await import("./session.server");
  return { user: await getSessionUser() };
});

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  const { clearSessionUser } = await import("./session.server");
  await clearSessionUser();
  return { success: true as const };
});

export const updateProfileFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
    }),
  )
  .handler(async ({ data }) => {
    const { requireSessionUser, setSessionUser } = await import("./session.server");
    const current = await requireSessionUser();
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");

    const { data: existing, error: fetchError } = await supabaseAdmin.auth.admin.getUserById(current.id);
    if (fetchError) throw new Error(fetchError.message);
    const existingMeta = (existing.user.user_metadata ?? {}) as Record<string, unknown>;

    const { error } = await supabaseAdmin.auth.admin.updateUserById(current.id, {
      user_metadata: { ...existingMeta, name: data.name },
    });
    if (error) throw new Error(error.message);

    const updated = {
      ...current,
      name: data.name,
      initials: initialsOf(data.name),
    };
    await setSessionUser(updated);
    return { user: updated };
  });

export const updatePasswordFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      currentPassword: z.string().min(1, "Enter your current password"),
      newPassword: z.string().min(8, "New password must be at least 8 characters").max(200),
    }),
  )
  .handler(async ({ data }) => {
    const { requireSessionUser } = await import("./session.server");
    const current = await requireSessionUser();
    const { supabaseAuth } = await import("../integrations/supabase/auth-client.server");
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");

    const { error: verifyError } = await supabaseAuth.auth.signInWithPassword({
      email: current.email,
      password: data.currentPassword,
    });
    if (verifyError) throw new Error("Current password is incorrect.");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(current.id, {
      password: data.newPassword,
    });
    if (error) throw new Error(error.message);
    return { success: true as const };
  });

export const getIntegrationStatusFn = createServerFn({ method: "GET" }).handler(async () => {
  const { requirePermission } = await import("./session.server");
  await requirePermission("settings.edit");
  const { cleanEnv } = await import("./env");

  return [
    {
      name: "Supabase (Database & Auth)",
      configured: Boolean(cleanEnv("SUPABASE_URL") && cleanEnv("SUPABASE_PUBLISHABLE_KEY") && cleanEnv("SUPABASE_SERVICE_ROLE_KEY")),
      detail: cleanEnv("SUPABASE_URL") ? "Project URL configured" : "Missing Supabase environment variables",
    },
    {
      name: "NVD API (CVE Backfill)",
      configured: Boolean(cleanEnv("NVD_API_KEY")),
      detail: cleanEnv("NVD_API_KEY") ? "API key configured (higher rate limits)" : "Optional — using unauthenticated rate limit",
    },
    {
      name: "PagerDuty Events API v2",
      configured: Boolean(cleanEnv("PAGERDUTY_ROUTING_KEY") ?? cleanEnv("PAGERDUTY_INTEGRATION_KEY")),
      detail: Boolean(cleanEnv("PAGERDUTY_ROUTING_KEY") ?? cleanEnv("PAGERDUTY_INTEGRATION_KEY"))
        ? "Routing key configured"
        : "Optional — PAGERDUTY_ROUTING_KEY not set",
    },
    {
      name: "Public Blocklist Feed Token",
      configured: Boolean(cleanEnv("BLOCKLIST_API_TOKEN")),
      detail: cleanEnv("BLOCKLIST_API_TOKEN")
        ? "Protected by BLOCKLIST_API_TOKEN"
        : "Open feed — set BLOCKLIST_API_TOKEN before public exposure",
    },
  ];
});

export const requestPasswordResetFn = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.string().trim().email("Enter a valid email address") }))
  .handler(async ({ data }) => {
    const { supabaseAuth, publicAppUrl } = await import("../integrations/supabase/auth-client.server");

    const { error } = await supabaseAuth.auth.resetPasswordForEmail(data.email, {
      redirectTo: `${publicAppUrl()}/reset-password`,
    });

    if (error) {
      if (error.status === 429 || /rate limit/i.test(error.message)) {
        throw new Error("Too many reset requests. Please wait a minute and try again.");
      }
      // Do not reveal whether the email exists.
      console.warn("[auth] resetPasswordForEmail failed:", error.message);
    }

    return { success: true as const };
  });

export const resetPasswordFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      accessToken: z.string().min(1).optional(),
      tokenHash: z.string().min(1).optional(),
      password: z.string().min(8, "Password must be at least 8 characters").max(200),
    }),
  )
  .handler(async ({ data }) => {
    if (!data.accessToken && !data.tokenHash) {
      throw new Error("Missing password reset token. Please request a new reset link.");
    }

    const { supabaseAuth } = await import("../integrations/supabase/auth-client.server");
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");

    let userId: string | undefined;

    if (data.tokenHash) {
      const { data: verified, error } = await supabaseAuth.auth.verifyOtp({
        token_hash: data.tokenHash,
        type: "recovery",
      });
      if (error || !verified.user) {
        throw new Error("This reset link is invalid or has expired. Please request a new one.");
      }
      userId = verified.user.id;
    } else if (data.accessToken) {
      const { data: userData, error } = await supabaseAuth.auth.getUser(data.accessToken);
      if (error || !userData.user) {
        throw new Error("This reset link is invalid or has expired. Please request a new one.");
      }
      userId = userData.user.id;
    }

    if (!userId) {
      throw new Error("Could not verify reset link. Please request a new one.");
    }

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: data.password,
    });
    if (updateError) throw new Error(updateError.message);

    return { success: true as const };
  });
