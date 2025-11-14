export interface SSEEvent {
  type: 'query' | 'status' | 'scraped' | 'embedded' | 'context' | 'warning' | 'fallback' | 'start' | 'token' | 'done' | 'error';
  content?: string;
  message?: string;
  count?: number;
  docs?: Array<{ url: string; title: string; length: number }>;
  sources?: Array<{ url: string; title: string; score: string }>;
}

export interface AnswerRequest {
  query: string;
  urls?: string[];
}

export interface AnswerResponse {
  query: string;
  answer: string;
  status: string;
  sources: Array<{ url: string; title: string; score?: string }>;
  isComplete: boolean;
  error?: string;
}
