"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Compass,
  History,
  LogOut,
  Menu,
  Plus,
  Settings,
  User,
  X,
} from "lucide-react";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
}

const SIDEBAR_LINKS = [
  { href: "/", label: "New Research", icon: Plus },
  { href: "/history", label: "History", icon: History },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  user,
  children,
}: {
  user?: ShellUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EE7022] text-[#5B1A03] shadow-sm">
              <Compass className="h-5 w-5 stroke-[2.3]" />
            </span>
            <span className="font-display text-[15px] font-extrabold tracking-tight text-[#5B1A03]">
              Universal Research
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="rounded-lg p-1.5 text-[#5B1A03] hover:bg-[#FFC15C]/50 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {SIDEBAR_LINKS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/" || pathname === "/research"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? "bg-[#FFC15C] text-[#5B1A03] shadow-xs"
                    : "text-[#5B1A03] hover:bg-[#FFC15C]/40"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#EED49B] pt-4">
        {user ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 px-1">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFC15C] font-display text-sm font-extrabold text-[#5B1A03]">
                {user.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[#5B1A03]">
                  {user.name}
                </div>
                <div className="truncate text-[11px] text-[#84452E]">
                  {user.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#EED49B] bg-white px-3 py-2 text-xs font-bold text-[#5B1A03] transition-colors hover:bg-[#FFC15C]/50 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              {loggingOut ? "Signing out…" : "Log out"}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Link
              href="/login"
              className="rounded-xl bg-[#EE7022] px-3 py-2 text-center text-xs font-extrabold text-[#5B1A03] hover:bg-[#D96117]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-xl border border-[#EED49B] bg-white px-3 py-2 text-center text-xs font-bold text-[#5B1A03] hover:bg-[#FFC15C]/50"
            >
              Create account
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FFF4D2] text-[#5B1A03]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#EED49B] bg-[#FFF9E6] lg:block lg:sticky lg:top-0 lg:h-screen print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-[#5B1A03]/25 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#EED49B] bg-[#FFF9E6] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#EED49B] bg-[#FFF4D2]/95 px-4 py-3 backdrop-blur-sm lg:hidden print:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="rounded-xl border border-[#EED49B] bg-white p-2 text-[#5B1A03]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-sm font-extrabold text-[#5B1A03]">
            Universal Research
          </span>
          <div className="w-9" />
        </header>

        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
