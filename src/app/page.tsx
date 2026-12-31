import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CATEGORIES } from "@/lib/categories";

const EXAMPLES = [
  "What are the opportunities and challenges of solar energy in India?",
  "How does CRISPR gene editing work?",
  "Compare index funds and ETFs for beginners.",
];

export default function LandingPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-8 py-6">
        <section className="rounded-3xl border border-[#EED49B] bg-white p-7 shadow-sm sm:p-10 text-center">
          <h1 className="font-display text-3xl font-extrabold leading-tight text-[#5B1A03] sm:text-4xl">
            Ask anything. Get clear answers with real sources.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#84452E] sm:text-base">
            Short, direct answers by default — or switch to Deep Research for a full report powered by Produck and Gemini.
          </p>

          <form action="/research" method="get" className="mx-auto mt-6 flex max-w-xl flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              name="q"
              placeholder="Ask any question…"
              className="flex-1 rounded-full border border-[#EED49B] bg-[#FFF9E6] px-5 py-3 text-sm text-[#5B1A03] placeholder:text-[#84452E]/65 focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#EE7022] px-6 py-3 text-sm font-extrabold text-[#5B1A03] shadow-sm transition-colors hover:bg-[#D96117]"
            >
              <Search className="h-4 w-4 stroke-[2.5]" />
              Ask
            </button>
          </form>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {EXAMPLES.map((q) => (
              <Link
                key={q}
                href={`/research?q=${encodeURIComponent(q)}`}
                className="inline-flex items-center gap-1 rounded-full border border-[#EED49B] bg-[#FFF9E6] px-3.5 py-1.5 text-xs font-semibold text-[#5B1A03] hover:bg-[#FFC15C]"
              >
                {q}
                <ArrowRight className="h-3 w-3" />
              </Link>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="text-center">
            <h2 className="font-display text-lg font-bold text-[#5B1A03]">
              Browse by Category
            </h2>
            <p className="text-xs text-[#84452E]">
              Optional — categories are also detected automatically.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat}
                href={`/research?category=${encodeURIComponent(cat)}`}
                className="rounded-full border border-[#EED49B] bg-[#FFC15C]/70 px-3.5 py-1.5 text-xs font-bold text-[#5B1A03] transition-colors hover:bg-[#EE7022]"
              >
                {cat}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
