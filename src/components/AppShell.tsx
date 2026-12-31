"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Sparkles } from "lucide-react";

const navItems = [
  { href: "/", label: "Overview" },
  { href: "/research", label: "New Research" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#FFF4D2] text-[#5B1A03] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#EED49B] bg-[#FFF4D2]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EE7022] text-[#5B1A03] shadow-sm transition-transform group-hover:scale-105">
              <Compass className="h-5 w-5 stroke-[2.3]" />
            </span>
            <div className="leading-tight">
              <div className="font-display text-base font-extrabold tracking-tight text-[#5B1A03]">
                Universal Research
              </div>
              <div className="text-[11px] font-medium text-[#84452E]">
                Powered by Produck &amp; Gemini
              </div>
            </div>
          </Link>

          <nav className="flex items-center gap-2">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[#EE7022] text-[#5B1A03] shadow-sm"
                      : "bg-[#FFC15C]/45 text-[#5B1A03] hover:bg-[#FFC15C]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#EED49B] bg-white px-3 py-1.5 text-xs font-semibold text-[#84452E]">
              <Sparkles className="h-3.5 w-3.5 text-[#EE7022]" />
              Stage 1
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-[#EED49B] bg-[#FFF9E6] py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#84452E] sm:flex-row sm:px-6">
          <span>Universal Research Agent · Stage 1 (Live Research &amp; Verified Sources)</span>
          <span>Stage 2 adds Follow-up Chat, Saved Reports &amp; History</span>
        </div>
      </footer>
    </div>
  );
}
