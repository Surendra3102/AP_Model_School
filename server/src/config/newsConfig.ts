import type {
  NewsSource,
  NewsSourceConfig,
} from "../types/news.types.js";

export const newsConfig = {
  timezone: "Asia/Kolkata",
  cacheTTL: 15 * 60 * 1000,
  refreshCooldown: 60 * 1000,
  requestTimeout: 10 * 1000,
  pageSize: 10,
} as const;

export const newsSources: Record<
  NewsSource,
  NewsSourceConfig
> = {
  eenadu: {
    id: "eenadu",
    name: "Eenadu",
    domain: "eenadu.net",
    websiteUrl: "https://www.eenadu.net/",
    language: "te",
  },

  "the-hindu": {
    id: "the-hindu",
    name: "The Hindu",
    domain: "thehindu.com",
    websiteUrl: "https://www.thehindu.com/",
    language: "en",
  },

  "times-of-india": {
    id: "times-of-india",
    name: "Times of India",
    domain: "timesofindia.indiatimes.com",
    websiteUrl: "https://timesofindia.indiatimes.com/",
    language: "en",
  },
};