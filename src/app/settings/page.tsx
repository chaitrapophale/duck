"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";

const LANGUAGES = [
  "English",
  "Hindi",
  "Spanish",
  "French",
  "German",
  "Portuguese",
  "Japanese",
];

interface UserInfo {
  id: string;
  name: string;
  email: string;
}

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  // Preferences
  const [answerStyle, setAnswerStyle] = useState<"simple" | "expert">("simple");
  const [defaultMode, setDefaultMode] = useState<"quick" | "deep">("quick");
  const [language, setLanguage] = useState("English");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState<string | null>(null);

  // Change password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Delete account
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/settings").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([me, s]) => {
        if (!me?.user) {
          router.push("/login");
          return;
        }
        setUser(me.user);
        const prefs = s?.settings ?? me.user.preferences ?? {};
        setAnswerStyle(prefs.answerStyle === "expert" ? "expert" : "simple");
        setDefaultMode(prefs.defaultMode === "deep" ? "deep" : "quick");
        setLanguage(prefs.language || "English");
        setNotificationsEnabled(prefs.notificationsEnabled !== false);
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answerStyle,
          defaultMode,
          language,
          notificationsEnabled,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPrefsMsg(d.error || "Could not save settings.");
        return;
      }
      setPrefsMsg("Settings saved.");
    } catch {
      setPrefsMsg("Could not save settings. Please try again.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: "err", text: "New passwords do not match." });
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwMsg({ type: "err", text: d.error || "Could not update password." });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMsg({ type: "ok", text: "Password updated." });
    } catch {
      setPwMsg({ type: "err", text: "Could not update password. Please try again." });
    } finally {
      setSavingPw(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(d.error || "Could not delete account.");
        return;
      }
      router.push("/signup");
      router.refresh();
    } catch {
      setDeleteError("Could not delete account. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#5B1A03]">Settings</h1>
          <p className="text-sm text-[#84452E]">Customize how your answers and account work</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-[#84452E]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#EE7022]" />
            Loading settings…
          </div>
        ) : (
          <>
            {/* Preferences */}
            <form
              onSubmit={handleSavePrefs}
              className="space-y-5 rounded-3xl border border-[#EED49B] bg-white p-6 shadow-xs"
            >
              <h2 className="font-display text-base font-bold text-[#5B1A03]">Preferences</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#5B1A03]">
                    Answer style
                  </label>
                  <div className="flex gap-2">
                    {(
                      [
                        { id: "simple", label: "Simple" },
                        { id: "expert", label: "Expert" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswerStyle(opt.id)}
                        className={`flex-1 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                          answerStyle === opt.id
                            ? "border-[#EE7022] bg-[#FFC15C] text-[#5B1A03]"
                            : "border-[#EED49B] bg-[#FFF9E6] text-[#5B1A03] hover:bg-[#FFC15C]/40"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#5B1A03]">
                    Default mode
                  </label>
                  <div className="flex gap-2">
                    {(
                      [
                        { id: "quick", label: "Quick Answer" },
                        { id: "deep", label: "Deep Research" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDefaultMode(opt.id)}
                        className={`flex-1 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                          defaultMode === opt.id
                            ? "border-[#EE7022] bg-[#FFC15C] text-[#5B1A03]"
                            : "border-[#EED49B] bg-[#FFF9E6] text-[#5B1A03] hover:bg-[#FFC15C]/40"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-language"
                    className="mb-1.5 block text-xs font-bold text-[#5B1A03]"
                  >
                    Language
                  </label>
                  <select
                    id="settings-language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-3.5 py-2.5 text-sm font-medium text-[#5B1A03] focus:border-[#EE7022] focus:outline-none"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col justify-end">
                  <div className="flex items-center justify-between rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5">
                    <div>
                      <div className="text-xs font-bold text-[#5B1A03]">Notifications</div>
                      <div className="text-[11px] text-[#84452E]">
                        Alerts when research finishes or is saved
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={notificationsEnabled}
                      aria-label="Toggle notifications"
                      onClick={() => setNotificationsEnabled((v) => !v)}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        notificationsEnabled ? "bg-[#EE7022]" : "bg-[#EED49B]"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                          notificationsEnabled ? "left-[22px]" : "left-0.5"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={savingPrefs}
                  className="inline-flex items-center gap-2 rounded-full bg-[#EE7022] px-6 py-2.5 text-sm font-extrabold text-[#5B1A03] transition-colors hover:bg-[#D96117] disabled:opacity-60"
                >
                  {savingPrefs && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save settings
                </button>
                {prefsMsg && (
                  <span className="text-xs font-semibold text-[#84452E]">{prefsMsg}</span>
                )}
              </div>
            </form>

            {/* Change Password */}
            <form
              onSubmit={handleChangePassword}
              className="space-y-4 rounded-3xl border border-[#EED49B] bg-white p-6 shadow-xs"
            >
              <h2 className="font-display text-base font-bold text-[#5B1A03]">Change password</h2>

              {pwMsg && (
                <div
                  className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold text-[#5B1A03] ${
                    pwMsg.type === "ok"
                      ? "border-[#EED49B] bg-[#FFF9E6]"
                      : "border-[#EE7022] bg-[#FFC15C]/45"
                  }`}
                >
                  {pwMsg.text}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#5B1A03]">
                    Current password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-3.5 py-2 text-sm text-[#5B1A03] focus:border-[#EE7022] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#5B1A03]">
                    New password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-3.5 py-2 text-sm text-[#5B1A03] focus:border-[#EE7022] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#5B1A03]">
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-3.5 py-2 text-sm text-[#5B1A03] focus:border-[#EE7022] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPw}
                className="inline-flex items-center gap-2 rounded-full bg-[#FFC15C] px-5 py-2 text-xs font-extrabold text-[#5B1A03] transition-colors hover:bg-[#EE7022] disabled:opacity-60"
              >
                {savingPw && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Update password
              </button>
            </form>

            {/* Delete Account */}
            <form
              onSubmit={handleDeleteAccount}
              className="space-y-3 rounded-3xl border border-[#EE7022]/60 bg-[#FFC15C]/25 p-6"
            >
              <h2 className="font-display text-base font-bold text-[#5B1A03]">
                Delete account
              </h2>
              <p className="text-xs text-[#84452E]">
                Permanently removes your account and all saved research, history, and notifications.
              </p>
              {deleteError && (
                <div className="rounded-xl border border-[#EE7022] bg-white px-3 py-2 text-xs font-semibold text-[#5B1A03]">
                  {deleteError}
                </div>
              )}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter your password to confirm"
                  className="flex-1 rounded-2xl border border-[#EED49B] bg-white px-4 py-2 text-sm text-[#5B1A03] focus:border-[#EE7022] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={deleting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#5B1A03] px-5 py-2 text-xs font-extrabold text-[#FFF4D2] hover:opacity-90 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleting ? "Deleting…" : "Delete account"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </AppShell>
  );
}
