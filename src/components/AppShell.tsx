"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass } from "lucide-react";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/research", label: "Ask" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#FFF4D2] text-[#5B1A03] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#EED49B] bg-[#FFF4D2]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EE7022] text-[#5B1A03] shadow-sm">
              <Compass className="h-5 w-5 stroke-[2.3]" />
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-[#5B1A03]">
              Universal Research
            </span>
          </Link>

          <nav className="flex items-center gap-1.5">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[#EE7022] text-[#5B1A03]"
                      : "bg-[#FFC15C]/45 text-[#5B1A03] hover:bg-[#FFC15C]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
