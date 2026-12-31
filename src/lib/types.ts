export type ResearchMode = "quick" | "deep";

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
  topicDomain: "general" | "finance" | "health" | "science" | "technology" | "business" | "news";
  title: string;
  disclaimer?: string | null;
  summary: string;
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
  modelUsed: string;
  createdAt: string;
}

export interface ResearchPlan {
  topicDomain: ResearchReport["topicDomain"];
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
