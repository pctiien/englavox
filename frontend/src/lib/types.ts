export type IeltsPart = "Part 1" | "Part 2" | "Part 3";

export type SubmissionStatus =
  | "PENDING"
  | "PROCESSING_AUDIO"
  | "GRADING_LLM"
  | "COMPLETED"
  | "FAILED";

export interface AccountQuota {
  date: string;
  free_used_today: number;
  free_daily_limit: number;
  free_remaining_today: number;
  trial_active: boolean;
  pro_active: boolean;
  max_duration_seconds: number;
}

export interface Account {
  id: string;
  email: string;
  role: string;
  plan_type: string;
  plan_expires_at: string | null;
  paid_credits: number;
  trial_ends_at: string | null;
  is_banned: boolean;
  quota: AccountQuota;
}

export interface MispronouncedWord {
  word: string;
  score: number;
  detected_phonemes: string;
  ipa?: string;
}

export interface CriterionFeedback {
  strengths?: string[];
  weaknesses?: string[];
  actionable_tip?: string;
  summary?: string;
  priority_words_to_practice?: { word: string; ipa: string; issue: string }[];
  grammar_improvement?: string[];
  grammar_corrections?: {
    original_sentence: string;
    corrected_sentence: string;
    explanation: string;
  }[];
  upgraded_vocabulary?: {
    original: string;
    suggested: string;
    context_explanation: string;
  }[];
}

export interface GradingScores {
  fluency_coherence: number;
  lexical_resource: number;
  grammatical_range_accuracy: number;
  pronunciation: number;
  overall: number;
}

export interface UsefulPhrase {
  text: string;
  meaning?: string;
}

export interface GradingResult {
  scores: GradingScores;
  detailed_feedback: {
    fluency_coherence?: CriterionFeedback;
    lexical_resource?: CriterionFeedback;
    grammatical_range_accuracy?: CriterionFeedback;
    pronunciation?: CriterionFeedback;
  };
  /** The candidate's own answer with grammar/vocabulary errors fixed. */
  corrected_answer?: { content: string; phrases?: UsefulPhrase[] };
  /** Higher-band model answer. */
  sample_answer?: { target_band: number; content: string; phrases?: UsefulPhrase[] };
}

export interface AcousticMetrics {
  duration_seconds: number;
  wpm: number;
  total_pauses_over_1s: number;
  longest_pause_seconds: number;
  average_pronunciation_score: number;
  mispronounced_words: MispronouncedWord[];
}

export interface SubmissionResult {
  grading: GradingResult;
  acoustic_details: {
    transcript: string;
    metrics: AcousticMetrics;
  };
}

export interface JobStatus {
  job_id: string;
  status: SubmissionStatus;
  result: SubmissionResult | null;
  error?: string | null;
  updated_at?: number;
}

export interface HistoryItem {
  job_id: string;
  ielts_part: string;
  question: string;
  duration_seconds: number;
  status: SubmissionStatus;
  overall_band: number | null;
  created_at: string;
}

export interface OrderResponse {
  order_code: number;
  package_code: string;
  amount_vnd: number;
  status: string;
  transfer_note: string;
  vietqr_url: string;
  bank_name?: string;
  bank_code?: string;
  account_number?: string;
  account_name?: string;
  credits_granted?: number;
  plan_extension_days?: number;
  plan_expires_at?: string | null;
  projected_plan_expires_at?: string | null;
  current_plan_expires_at?: string | null;
}

export interface OrderStatus {
  order_code: number;
  package_code: string;
  amount_vnd: number;
  status: string;
  paid_at: string;
}
