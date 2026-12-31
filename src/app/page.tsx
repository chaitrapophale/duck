import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ChatWorkspace } from "@/components/ChatWorkspace";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFF4D2] px-4 py-12 text-[#5B1A03]">
        <div className="w-full max-w-xl rounded-3xl border border-[#EED49B] bg-white p-8 text-center shadow-sm sm:p-12">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EE7022] text-[#5B1A03] shadow-sm">
            <Compass className="h-7 w-7 stroke-[2.3]" />
          </span>
          <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight text-[#5B1A03] sm:text-4xl">
            Universal Research
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#84452E] sm:text-base">
            Ask anything and get clear, source-backed answers in a calm, private research workspace.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#EE7022] px-6 py-3 text-sm font-extrabold text-[#5B1A03] shadow-sm transition-colors hover:bg-[#D96117]"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-full border border-[#EED49B] bg-[#FFC15C]/65 px-6 py-3 text-sm font-bold text-[#5B1A03] transition-colors hover:bg-[#FFC15C]"
            >
              Log in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AppShell user={{ id: user.id, name: user.name, email: user.email }}>
      <ChatWorkspace
        userName={user.name}
        initialMode={user.preferences.defaultMode === "deep" ? "deep" : "quick"}
      />
    </AppShell>
  );
}
