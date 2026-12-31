export const CATEGORIES = [
  "Business & Entrepreneurship",
  "Technology & AI",
  "Science & Research",
  "Education",
  "Finance & Economics",
  "Marketing & Branding",
  "Healthcare",
  "Law & Legal Studies",
  "Engineering",
  "Design & Creativity",
  "Career & Jobs",
  "Government & Politics",
  "Agriculture",
  "Environment",
  "Psychology",
  "History",
  "Sports",
  "Entertainment",
  "Travel & Tourism",
  "Real Estate",
  "Social Issues",
  "General Knowledge",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export function normalizeCategory(value: unknown): Category {
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    const exact = CATEGORIES.find((c) => c.toLowerCase() === trimmed);
    if (exact) return exact;
    const partial = CATEGORIES.find(
      (c) => c.toLowerCase().includes(trimmed) || trimmed.includes(c.toLowerCase().split(" ")[0])
    );
    if (partial) return partial;
  }
  return "General Knowledge";
}

export function detectCategoryFallback(question: string): Category {
  const q = question.toLowerCase();
  if (/\b(health|medical|medicine|symptom|disease|vaccine|drug|diet|doctor|hospital|clinical|cancer|diabetes|heart|sleep)\b/.test(q)) {
    return "Healthcare";
  }
  if (/\b(law|legal|court|contract|sue|statute|constitution|lawyer|rights|patent|copyright|compliance|regulation)\b/.test(q)) {
    return "Law & Legal Studies";
  }
  if (/\b(stock|share|invest|crypto|bitcoin|ethereum|inflation|currency|fx|forex|gdp|revenue|earnings|market cap|bond|etf|defi|finance|financial|economy|tax|bank)\b/.test(q)) {
    return "Finance & Economics";
  }
  if (/\b(startup|business|entrepreneur|company|competitor|funding|saas|enterprise|strategy|revenue model)\b/.test(q)) {
    return "Business & Entrepreneurship";
  }
  if (/\b(marketing|brand|seo|ads|advertising|campaign|social media|conversion|copywriting|audience)\b/.test(q)) {
    return "Marketing & Branding";
  }
  if (/\b(ai|llm|software|chip|semiconductor|cloud|cybersecurity|programming|code|app|robot|tech)\b/.test(q)) {
    return "Technology & AI";
  }
  if (/\b(paper|study|research|science|physics|biology|chemistry|quantum|space|nasa|genome|crispr)\b/.test(q)) {
    return "Science & Research";
  }
  if (/\b(engineer|mechanical|civil|electrical|structural|battery|circuit|manufacturing|thermodynamic)\b/.test(q)) {
    return "Engineering";
  }
  if (/\b(climate|solar|wind energy|renewable|carbon|pollution|ecosystem|sustainability|environment|ocean)\b/.test(q)) {
    return "Environment";
  }
  if (/\b(farm|crop|agriculture|soil|irrigation|harvest|livestock|fertilizer)\b/.test(q)) {
    return "Agriculture";
  }
  if (/\b(school|university|exam|learn|course|student|teacher|curriculum|degree|education)\b/.test(q)) {
    return "Education";
  }
  if (/\b(job|career|resume|interview|salary|hiring|promotion|linkedin|freelance)\b/.test(q)) {
    return "Career & Jobs";
  }
  if (/\b(design|ux|ui|art|typography|graphic|creative|illustration|brand identity)\b/.test(q)) {
    return "Design & Creativity";
  }
  if (/\b(psychology|anxiety|habit|behavior|cognitive|therapy|memory|emotion|stress|mindset)\b/.test(q)) {
    return "Psychology";
  }
  if (/\b(government|policy|election|parliament|senate|politics|geopolitic|diplomacy|president|minister)\b/.test(q)) {
    return "Government & Politics";
  }
  if (/\b(history|ancient|century|war|empire|revolution|historical|medieval)\b/.test(q)) {
    return "History";
  }
  if (/\b(cricket|football|soccer|nba|tennis|olympic|match|athlete|sport|fifa|ipl)\b/.test(q)) {
    return "Sports";
  }
  if (/\b(movie|film|music|series|netflix|celebrity|concert|album|game|gaming|anime)\b/.test(q)) {
    return "Entertainment";
  }
  if (/\b(travel|flight|hotel|visa|itinerary|tourist|tourism|destination|trip|city guide)\b/.test(q)) {
    return "Travel & Tourism";
  }
  if (/\b(real estate|property|rent|mortgage|housing|apartment|land|commercial property)\b/.test(q)) {
    return "Real Estate";
  }
  if (/\b(poverty|inequality|education gap|human rights|climate justice|community|social issue|gender|migration)\b/.test(q)) {
    return "Social Issues";
  }
  return "General Knowledge";
}

export function getAdviceDisclaimer(category: Category): string | null {
  if (category === "Healthcare") {
    return "Note: This is not professional medical advice. Consult a qualified healthcare provider.";
  }
  if (category === "Law & Legal Studies") {
    return "Note: This is not professional legal advice. Consult a qualified lawyer for your situation.";
  }
  if (category === "Finance & Economics") {
    return "Note: This is not professional financial advice. Consult a licensed advisor before making decisions.";
  }
  return null;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "what", "when", "where",
  "which", "about", "into", "your", "does", "have", "will", "would", "could",
  "should", "how", "why", "who", "are", "was", "were", "been", "being", "can",
  "give", "tell", "explain", "summary", "quick", "compare", "best", "most", "more",
  "some", "than", "then", "also", "very", "just", "over", "under", "between", "their",
]);

export function extractKeywords(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
    )
  );
}

export function scoreRelevance(query: string, candidateText: string): number {
  const keywords = extractKeywords(query);
  if (keywords.length === 0) return 1;
  const hay = candidateText.toLowerCase();
  let matches = 0;
  for (const kw of keywords) {
    if (hay.includes(kw)) matches += 1;
  }
  return matches / keywords.length;
}
