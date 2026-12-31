import type { Category } from "./categories";

export type ResearchMode =
  | "quick"
  | "deep"
  | "trends"
  | "compare"
  | "business"
  | "factcheck";

export type ResearchDepth = "concise" | "standard" | "thorough";
export type DateRangeFilter = "any" | "day" | "week" | "month" | "year";

export type StepStatus = "running" | "success" | "warning" | "error";

export interface ActivityEvent {
  id: string;
  stage:
    | "understand"
    | "plan"
    | "discover"
    | "execute"
    | "analyse"
    | "report"
    | "error"
    | "done";
  status: StepStatus;
  title: string;
  detail?: string;
  api?: string;
  latencyMs?: number;
  timestamp: string;
}

export interface SourceItem {
  id: string;
  title: string;
  url: string;
  provider: string;
  snippet?: string;
  publishedAt?: string;
  relevance?: number;
}

export interface ReportSection {
  id: string;
  heading: string;
  bullets?: string[];
  body: string;
}

export interface ResearchReport {
  id: string;
  question: string;
  mode: ResearchMode;
  category: Category;
  categoryAutoDetected: boolean;
  topicDomain: string;
  title: string;
  disclaimer?: string | null;
  shortAnswer: string;
  summary: string;
  verdict?: string | null;
  sections: ReportSection[];
  followUpQuestions: string[];
  sources: SourceItem[];
  apisUsed: {
    routeId: string;
    provider: string;
    status: "success" | "failed";
    note?: string;
  }[];
  partialFailures: string[];
  crossCheckNotes: string[];
  planSteps?: string[];
  simpleActivity?: string[];
  webSearchUsed?: boolean;
  modelUsed: string;
  language?: string;
  createdAt: string;
}

export interface ResearchPlan {
  category: Category;
  subQuestions: string[];
  apiIntents: {
    purpose: string;
    searchQuery: string;
    preferredHint?: string;
  }[];
  reportSectionTitles: string[];
}

export interface DiscoveredRoute {
  routeId: string;
  providerId: string;
  method: string;
  path: string;
  summary: string;
  authStatus: string;
  purpose: string;
}

export interface GatheredSourceResult {
  routeId: string;
  providerId: string;
  purpose: string;
  status: "success" | "failed";
  error?: string;
  latencyMs: number;
  extractedFacts: string[];
  sources: SourceItem[];
}
