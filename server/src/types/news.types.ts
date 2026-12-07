
export type NewsSource =
  | "eenadu"
  | "the-hindu"
  | "times-of-india";

export type NewsLanguage = "te" | "en";

export interface NewsSourceConfig {
  id: NewsSource;
  name: string;
  domain: string;
  websiteUrl: string;
  language: NewsLanguage;
}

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

// Original NewsData API article structure

export interface NewsDataArticle {
  id: string;
  title: string;
  meta_description: string | null;
  content: string | null;
  url: string;
  published_at: string;
  fetched_at?: string;
  datatype?: string;
  language: string;
  country?: string[];
  category?: string[];
  keyword?: string[] | null;
  duplicate?: boolean;

  media?: {
    image_url: string | null;
    video_url: string | null;
  };

  source: {
    name: string;
    url: string;
    icon_url?: string;
    priority?: number;
  };
}

export interface NewsDataResponse {
  status: string;
  total_results?: number;
  results?: NewsDataArticle[];
  next_page?: string | null;
  message?: string;
}

export interface NewsQuery {
  source: NewsSource;
  date: string;
  page?: string;
}

export interface NewsResponse {
  success: boolean;
  source: NewsSource;
  date: string;
  totalResults: number;
  articles: NewsArticle[];
  nextPage: string | null;
  fetchedAt: string;
}


