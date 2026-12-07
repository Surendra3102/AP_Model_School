
export type NewsSource =
  | "eenadu"
  | "the-hindu"
  | "times-of-india";

export type NewsLanguage = "te" | "en";

export type CacheStatus =
  | "HIT"
  | "MISS"
  | "STALE";

// Newspaper information

export interface NewsSourceConfig {
  id: NewsSource;
  name: string;
  domain: string;
  websiteUrl: string;
  language: NewsLanguage;
}

// Individual news article

export interface NewsArticle {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  source: NewsSource;
  sourceName: string;
  categories: string[];
  language: NewsLanguage;
  articleUrl: string;
  imageUrl: string | null;
  publishedAt: string;
  keywords: string[];
  canSummarize: boolean;
}

// Newspaper sources API response

export interface NewsSourcesResponse {
  success: boolean;
  sources: NewsSourceConfig[];
  today: string;
}

// News request parameters

export interface NewsQuery {
  source: NewsSource;
  date: string;
  page?: string;
}

// News articles API response

export interface NewsResponse {
  success: boolean;
  source: NewsSource;
  date: string;
  totalResults: number;
  articles: NewsArticle[];
  nextPage: string | null;
  fetchedAt: string;
  cacheStatus: CacheStatus;
  cachedAt: string;
}

// News dashboard filters

export interface NewsFilterState {
  source: NewsSource;
  date: string;
  search: string;
  category: string;
}
