export type Role = "student" | "business";
export type OpportunityType = "sales" | "service";
export type ApplicationStatus = "pending" | "accepted" | "rejected" | "completed";

export interface Opportunity {
  id: string;
  business_id: string;
  type: OpportunityType;
  title: string;
  description: string;
  university: string | null;
  product: string | null;
  preferred_experience: string | null;
  target_audience: string | null;
  compensation_type: "commission" | "fixed";
  compensation_amount: number;
  target_students: number;
  deadline: string | null;
  status: "open" | "closed";
  created_at: string;
  business_profiles?: {
    business_name: string;
    industry: string | null;
    logo_url: string | null;
    rating: number;
  } | null;
  opportunity_skills?: { skill: string }[];
}

export interface MatchResult {
  score: number;
  explanation: string;
  strengths: string[];
  gaps: string[];
}

export interface StudentSummary {
  id: string;
  full_name: string;
  university: string | null;
  department: string | null;
  skills: string[];
  interests: string[];
  experience: string | null;
  avatar_url: string | null;
  rating: number;
  completed_opportunities: number;
  campus_network_size: number;
  sales_count: number;
  earnings_total: number;
}

export interface CandidateMatch {
  student: StudentSummary;
  match: MatchResult | null;
  application: { id: string; status: ApplicationStatus } | null;
}

export interface RecommendedOpportunity {
  opportunity: Opportunity;
  match: MatchResult | null;
  application: { id: string; status: ApplicationStatus } | null;
}

export interface AiRunInfo {
  /** "gemini" when new scores were generated, "cache" when everything came from saved results */
  source: "gemini" | "cache" | "mixed" | "none";
  /** Friendly message shown if Gemini could not be reached */
  error?: string;
  model?: string;
}
