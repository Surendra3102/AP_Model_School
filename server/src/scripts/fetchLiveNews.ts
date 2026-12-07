
import "dotenv/config";

import {
  fetchNews
} from "../services/newsService.js";

import type {
  NewsSource
} from "../types/news.types.js";

async function main() {

  const source = (
    process.argv[2] || "eenadu"
  ) as NewsSource;

  const date =
    process.argv[3] || "2026-12-02";

  const page = process.argv[4];

  console.log("Fetching real newspaper articles...");

  const result = await fetchNews({
    source,
    date,
    page,
  });

  console.log("Source:", result.source);
  console.log("Date:", result.date);

  console.log(
    "Total matching results:",
    result.totalResults
  );

  console.log(
    "Articles retrieved:",
    result.articles.length
  );

  console.log(
    "Next page:",
    result.nextPage
  );

  console.table(
    result.articles.map(article => ({
      title: article.title,
      source: article.sourceName,
      language: article.language,
      publishedAt: article.publishedAt,
    }))
  );

}

main().catch(error => {

  console.error(
    error instanceof Error
      ? error.message
      : "News request failed."
  );

  process.exitCode = 1;

});
