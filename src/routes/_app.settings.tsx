import { createFileRoute } from "@tanstack/react-router";
import { Shield, Bell, Eye, Lock, Database, Moon, Sun, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { RequirePermission } from "@/components/require-permission";
import { useAuth } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { roleLabel } from "@/lib/roles";
import { getIntegrationStatusFn, updatePasswordFn, updateProfileFn } from "@/lib/auth";

export const Route = createFileRoute("/_app/settings")({
  component: () => (
    <RequirePermission permission="settings.edit">
      <SettingsPage />
    </RequirePermission>
  ),
  head: () => ({
    meta: [
      { title: "Settings — CyberInfo" },
      { name: "description", content: "Configure CyberInfo platform settings and integrations." },
    ],
  }),
});

const tabs = [
  { id: "profile", label: "Profile", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Lock },
  { id: "integrations", label: "Integrations", icon: Database },
  { id: "appearance", label: "Appearance", icon: Eye },
];

const PREFS_KEY = "cyberinfo:notification-prefs";

function loadPrefs() {
  if (typeof window === "undefined") {
    return { emailAlerts: true, slackAlerts: false, browserPush: true };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { emailAlerts: true, slackAlerts: false, browserPush: true };
    const parsed = JSON.parse(raw) as Partial<{
      emailAlerts: boolean;
      slackAlerts: boolean;
      browserPush: boolean;
    }>;
    return {
      emailAlerts: parsed.emailAlerts ?? true,
      slackAlerts: parsed.slackAlerts ?? false,
      browserPush: parsed.browserPush ?? true,
    };
  } catch {
    return { emailAlerts: true, slackAlerts: false, browserPush: true };
  }
}

function SettingsPage() {
  const auth = useAuth();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState("profile");

  const [fullName, setFullName] = useState(auth.user?.name ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [prefs, setPrefs] = useState(() => loadPrefs());

  useEffect(() => {
    if (auth.user?.name) setFullName(auth.user.name);
  }, [auth.user?.name]);

  const updatePref = (key: keyof typeof prefs, value: boolean) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      if (typeof window !== "undefined") {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      }
      toast.success("Notification preference saved");
      return next;
    });
  };

  const profileMutation = useMutation({
    mutationFn: (name: string) => updateProfileFn({ data: { name } }),
    onSuccess: ({ user }) => {
      auth.signIn(user);
      toast.success("Profile updated");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Could not update profile.");
    },
  });

  const passwordMutation = useMutation({
    mutationFn: (vars: { currentPassword: string; newPassword: string }) =>
      updatePasswordFn({ data: vars }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Could not update password.");
    },
  });

  const integrationsQuery = useQuery({
    queryKey: ["integration-status"],
    queryFn: () => getIntegrationStatusFn(),
    enabled: activeTab === "integrations",
  });

  if (!auth.user) return null;
  const user = auth.user;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    profileMutation.mutate(trimmed);
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Enter your current password.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords don't match.");
      return;
    }
    passwordMutation.mutate({ currentPassword, newPassword });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your account, security, and integrations.</p>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="w-full shrink-0 lg:w-64">
          <div className="rounded-xl border border-border/60 bg-card/90 backdrop-blur-sm transition-colors duration-200 hover:border-cyan/25 p-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  activeTab === tab.id
                    ? "bg-cyan/10 text-cyan"
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 rounded-xl border border-border/60 bg-card/90 backdrop-blur-sm transition-colors duration-200 hover:border-cyan/25 p-6">
          {activeTab === "profile" && (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <h2 className="text-lg font-semibold text-foreground">Profile Information</h2>
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cyan/10 text-xl font-semibold text-cyan">
                  {user.initials}
                </div>
                <div>
                  <p className="text-base font-medium text-foreground">{user.name}</p>
                  <p className="text-sm text-muted-foreground">{user.email}</p>
                  <p className="text-xs text-cyan">{roleLabel(user.role)}</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Full name"
                  value={fullName}
                  onChange={setFullName}
                />
                <Field label="Email" value={user.email} readOnly />
                <Field label="Role" value={roleLabel(user.role)} readOnly />
                <Field label="Department" value="Security Operations" readOnly />
              </div>
              <button
                type="submit"
                disabled={profileMutation.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {profileMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save changes
              </button>
            </form>
          )}

          {activeTab === "notifications" && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-foreground">Notification Preferences</h2>
              <ToggleRow
                label="Email alerts"
                description="Receive incident and feed alerts via email."
                checked={prefs.emailAlerts}
                onChange={(v) => updatePref("emailAlerts", v)}
              />
              <ToggleRow
                label="Slack alerts"
                description="Post critical alerts to the configured Slack channel."
                checked={prefs.slackAlerts}
                onChange={(v) => updatePref("slackAlerts", v)}
              />
              <ToggleRow
                label="Browser push notifications"
                description="Show native notifications when new incidents arrive."
                checked={prefs.browserPush}
                onChange={(v) => updatePref("browserPush", v)}
              />
              <p className="text-xs text-muted-foreground">
                Preferences are saved automatically on this device.
              </p>
            </div>
          )}

          {activeTab === "security" && (
            <form onSubmit={handleUpdatePassword} className="space-y-5">
              <h2 className="text-lg font-semibold text-foreground">Security</h2>
              <div className="grid gap-4">
                <Field
                  label="Current password"
                  value={currentPassword}
                  onChange={setCurrentPassword}
                  placeholder="Enter current password"
                  type="password"
                />
                <Field
                  label="New password"
                  value={newPassword}
                  onChange={setNewPassword}
                  placeholder="At least 8 characters"
                  type="password"
                />
                <Field
                  label="Confirm password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Confirm new password"
                  type="password"
                />
              </div>
              <button
                type="submit"
                disabled={passwordMutation.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {passwordMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Update password
              </button>
            </form>
          )}

          {activeTab === "integrations" && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-foreground">Configured Integrations</h2>
              {integrationsQuery.isLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking server configuration...
                </div>
              ) : (
                <div className="space-y-3">
                  {(integrationsQuery.data ?? []).map((item) => (
                    <IntegrationRow
                      key={item.name}
                      name={item.name}
                      status={item.configured ? "Configured" : "Not configured"}
                      detail={item.detail}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "appearance" && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-foreground">Appearance</h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setTheme("dark")}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 rounded-lg border px-4 py-3",
                    theme === "dark" ? "border-cyan bg-cyan/10 text-cyan" : "border-border bg-card text-foreground"
                  )}
                >
                  <Moon className="h-4 w-4" />
                  Dark
                </button>
                <button
                  onClick={() => setTheme("light")}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 rounded-lg border px-4 py-3",
                    theme === "light" ? "border-cyan bg-cyan/10 text-cyan" : "border-border bg-card text-foreground"
                  )}
                >
                  <Sun className="h-4 w-4" />
                  Light
                </button>
              </div>
              <p className="text-sm text-muted-foreground">
                Applies immediately and is remembered on this device. You can also toggle it from the sun/moon icon in the header.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  type?: string;
  readOnly?: boolean;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <input
        type={type}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        readOnly={readOnly}
        placeholder={placeholder}
        className={cn(
          "mt-1.5 w-full rounded-lg border border-input bg-secondary px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20",
          readOnly && "cursor-not-allowed opacity-70"
        )}
      />
    </div>
  );
}

function ToggleRow({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 rounded-full transition-colors",
          checked ? "bg-cyan" : "bg-secondary"
        )}
      >
        <span
          className={cn(
            "absolute top-1 h-4 w-4 rounded-full bg-white transition-transform",
            checked ? "left-6" : "left-1"
          )}
        />
      </button>
    </div>
  );
}

function IntegrationRow({ name, status, detail }: { name: string; status: string; detail: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border/40 bg-secondary/30 px-4 py-3">
      <div className="flex items-center gap-3">
        <Database className="h-4 w-4 text-cyan" />
        <div>
          <p className="text-sm font-medium text-foreground">{name}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </div>
      </div>
      <span
        className={cn(
          "rounded-full px-2.5 py-0.5 text-xs font-medium",
          status === "Configured" ? "bg-emerald-500/10 text-emerald-500" : "bg-muted text-muted-foreground"
        )}
      >
        {status}
      </span>
    </div>
  );
}
