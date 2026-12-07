
import "dotenv/config";

import assert from "node:assert/strict";

import {
  getCachedNews,
  getNewsCacheStatistics,
} from "../services/newsCacheService.js";

import type {
  NewsQuery
} from "../types/news.types.js";

async function main() {

  const query: NewsQuery = {
    source: "eenadu",
    date: "2026-12-02",
  };

  console.log("First request:");

  const first = await getCachedNews(query);

  console.log("Status:", first.cacheStatus);
  console.log("Articles:", first.articles.length);

  assert.equal(first.cacheStatus, "MISS");

  console.log("\nSecond request:");

  const second = await getCachedNews(query);

  console.log("Status:", second.cacheStatus);
  console.log("Articles:", second.articles.length);

  assert.equal(second.cacheStatus, "HIT");

  console.log("\nThree simultaneous requests:");

  const results = await Promise.all([
    getCachedNews(query),
    getCachedNews(query),
    getCachedNews(query),
  ]);

  for (const result of results) {

    console.log(
      "Status:",
      result.cacheStatus
    );

    assert.equal(result.cacheStatus, "HIT");

  }

  console.log("\nManual refresh:");

  const refreshed = await getCachedNews(
    query,
    true
  );

  console.log(
    "Status:",
    refreshed.cacheStatus
  );

  assert.equal(refreshed.cacheStatus, "HIT");

  const stats = getNewsCacheStatistics();

  console.log("\nCache statistics:");

  console.table(stats);

  assert.equal(stats.externalRequests, 1);

  console.log("\nCache tests passed!");

}

main().catch(error => {

  console.error(error.message);

  process.exitCode = 1;

});
