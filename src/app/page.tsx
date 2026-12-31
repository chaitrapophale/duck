import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Cpu,
  HeartPulse,
  Newspaper,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";

const CATEGORIES = [
  {
    label: "AI & Tech",
    icon: Cpu,
    prompt: "What are the latest open-weight AI models and how do they compare for developers in 2026?",
  },
  {
    label: "Finance",
    icon: TrendingUp,
    prompt: "Analyze Apple (AAPL) stock performance and current USD/INR currency trends.",
  },
  {
    label: "Health",
    icon: HeartPulse,
    prompt: "What does recent peer-reviewed research say about sleep quality and cognitive performance?",
  },
  {
    label: "Science",
    icon: BookOpen,
    prompt: "What are the biggest breakthroughs in solid-state batteries from recent research papers?",
  },
  {
    label: "Business",
    icon: BarChart3,
    prompt: "What are the opportunities and challenges for solar energy adoption in India?",
  },
  {
    label: "World News",
    icon: Newspaper,
    prompt: "What are the top trending technology discussions on Hacker News and the web right now?",
  },
];

const EXAMPLES = [
  {
    title: "Solar Energy in India",
    mode: "deep",
    question: "What are the opportunities and challenges of grid-scale solar energy in India?",
  },
  {
    title: "Bitcoin & DeFi Snapshot",
    mode: "quick",
    question: "Give me a quick snapshot of Bitcoin price and top DeFi protocols right now.",
  },
  {
    title: "CRISPR Gene Editing",
    mode: "deep",
    question: "Summarize recent peer-reviewed developments in CRISPR gene editing therapies.",
  },
];

export default function LandingPage() {
  return (
    <AppShell>
      <div className="space-y-12 py-4">
        {/* Hero */}
        <section className="rounded-[2rem] border border-[#EED49B] bg-white p-7 shadow-sm sm:p-12">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC15C] px-3.5 py-1 text-xs font-bold text-[#5B1A03]">
              <Sparkles className="h-3.5 w-3.5" />
              Any Topic · Live APIs · Verified Sources
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-[#5B1A03] sm:text-5xl">
              Research any topic with real data and cited sources.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#84452E] sm:text-lg">
              Ask any question. Our agent plans the investigation, discovers live APIs through{" "}
              <strong className="text-[#5B1A03]">Produck</strong>, cross-checks real results using{" "}
              <strong className="text-[#5B1A03]">Gemini</strong>, and writes a structured report with every source verified.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/research"
                className="inline-flex items-center gap-2 rounded-full bg-[#EE7022] px-6 py-3.5 text-sm font-extrabold text-[#5B1A03] shadow-sm transition-transform hover:scale-[1.02] hover:bg-[#D96117]"
              >
                <Search className="h-4 w-4 stroke-[2.5]" />
                Start New Research
                <ArrowRight className="h-4 w-4 stroke-[2.5]" />
              </Link>
              <Link
                href="/research?mode=deep&q=What%20are%20the%20opportunities%20and%20challenges%20of%20grid-scale%20solar%20energy%20in%20India%3F"
                className="inline-flex items-center gap-2 rounded-full bg-[#FFC15C] px-5 py-3.5 text-sm font-bold text-[#5B1A03] transition-colors hover:bg-[#FFD996]"
              >
                Try Deep Research Example
              </Link>
            </div>
          </div>

          {/* Pipeline ribbon */}
          <div className="mt-9 grid gap-2.5 sm:grid-cols-6">
            {[
              "1. Understand",
              "2. Plan",
              "3. Discover APIs",
              "4. Execute Calls",
              "5. Cross-check",
              "6. Report",
            ].map((step) => (
              <div
                key={step}
                className="rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-3 py-2.5 text-center text-xs font-bold text-[#5B1A03]"
              >
                {step}
              </div>
            ))}
          </div>
        </section>

        {/* Category Shortcuts */}
        <section>
          <div className="mb-4">
            <h2 className="font-display text-2xl font-extrabold text-[#5B1A03]">
              Category Shortcuts
            </h2>
            <p className="text-sm text-[#84452E]">
              Shortcuts to jump right in — any custom topic is always supported.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.label}
                  href={`/research?q=${encodeURIComponent(cat.prompt)}`}
                  className="inline-flex items-center gap-2 rounded-full border border-[#EED49B] bg-[#FFC15C] px-4 py-2.5 text-sm font-bold text-[#5B1A03] shadow-sm transition-colors hover:bg-[#EE7022]"
                >
                  <Icon className="h-4 w-4" />
                  {cat.label}
                </Link>
              );
            })}
          </div>
        </section>

        {/* Example Cards */}
        <section>
          <h2 className="mb-4 font-display text-2xl font-extrabold text-[#5B1A03]">
            Example Questions
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {EXAMPLES.map((ex) => (
              <Link
                key={ex.title}
                href={`/research?mode=${ex.mode}&q=${encodeURIComponent(ex.question)}`}
                className="group flex flex-col justify-between rounded-3xl border border-[#EED49B] bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#EE7022]"
              >
                <div>
                  <span className="inline-block rounded-full bg-[#FFC15C] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#5B1A03]">
                    {ex.mode === "deep" ? "Deep Research" : "Quick Answer"}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-bold text-[#5B1A03]">
                    {ex.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#84452E]">
                    {ex.question}
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#5B1A03] group-hover:text-[#EE7022]">
                  Run this research
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
