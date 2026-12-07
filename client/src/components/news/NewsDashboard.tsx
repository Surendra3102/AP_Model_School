import NewsSkeleton from "./NewsSkeleton";

import NewsEmptyState from "./NewsEmptyState";

import NewsErrorState from "./NewsErrorState";

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";

import {
  Newspaper,
  AlertCircle,
  ChevronDown,
  Clock,
  Database,
  LoaderCircle,
} from "lucide-react";

import NewsCard from "./NewsCard";

import NewsFilters from "./NewsFilters";

import {
  getNewsSources,
} from "../../services/newsService";

import {
  getCachedNewsArticles,
  refreshCachedNews,
} from "../../services/newsCacheService";

import {
  useDebounce,
} from "../../hooks/useDebounce";

import {
  getToday,
  formatPublishedDate,
} from "../../utils/newsDateUtils";

import type {
  NewsArticle,
  NewsSource,
  NewsSourceConfig,
  NewsFilterState,
  NewsResponse,
} from "../../types/news.types";

import "./NewsDashboard.css";

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function isAbortError(error: unknown): boolean {

  return error instanceof Error &&
    error.name === "AbortError";

}

function getErrorMessage(error: unknown): string {

  return error instanceof Error
    ? error.message
    : "Unable to load newspaper articles.";

}

function mergeArticles(
  existing: NewsArticle[],
  incoming: NewsArticle[]
): NewsArticle[] {

  const articles = new Map<string, NewsArticle>();

  for (const article of existing) {

    articles.set(article.id, article);

  }

  for (const article of incoming) {

    articles.set(article.id, article);

  }

  return Array.from(articles.values()).sort(

    (a, b) =>
      new Date(b.publishedAt).getTime() -
      new Date(a.publishedAt).getTime()

  );

}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function NewsDashboard() {

  // NEWSPAPER SOURCES

  const [sources, setSources] =
    useState<NewsSourceConfig[]>([]);

  const [sourcesLoading, setSourcesLoading] =
    useState(true);

  const [sourcesError, setSourcesError] =
    useState("");

  const [sourcesRetry, setSourcesRetry] =
    useState(0);

  // FILTER STATE

  const [filters, setFilters] =
    useState<NewsFilterState>(() => ({

      source: "eenadu",

      date: getToday(),

      search: "",

      category: "all",

    }));

  // ARTICLE STATE

  const [articles, setArticles] =
    useState<NewsArticle[]>([]);

  const [newsResponse, setNewsResponse] =
    useState<NewsResponse | null>(null);

  const [nextPage, setNextPage] =
    useState<string | null>(null);

  // LOADING STATE

  const [loading, setLoading] =
    useState(true);

  const [loadingMore, setLoadingMore] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [retryKey, setRetryKey] =
    useState(0);

  // REFRESH COOLDOWN

  const [refreshUntil, setRefreshUntil] =
    useState(0);

  const [refreshRemaining, setRefreshRemaining] =
    useState(0);

  // REQUEST MANAGEMENT

  const requestRef =
    useRef<AbortController | null>(null);

  const actionRef =
    useRef<AbortController | null>(null);

  const generationRef = useRef(0);

  const actionBusyRef = useRef(false);

  const usedCursorsRef =
    useRef(new Set<string>());

  // DEBOUNCED SEARCH

  const debouncedSearch = useDebounce(
    filters.search,
    500
  );

  // ==========================================
  // LOAD NEWSPAPER SOURCES
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    let active = true;

    async function loadSources() {

      setSourcesLoading(true);

      setSourcesError("");

      try {

        const response = await getNewsSources(
          controller.signal
        );

        if (active) {

          setSources(response.sources);

        }

      } catch (error) {

        if (active && !isAbortError(error)) {

          setSourcesError(
            getErrorMessage(error)
          );

        }

      } finally {

        if (active) {

          setSourcesLoading(false);

        }

      }

    }

    void loadSources();

    return () => {

      active = false;

      controller.abort();

    };

  }, [sourcesRetry]);

  // ==========================================
  // LOAD FIRST PAGE
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    requestRef.current = controller;

    const generation = ++generationRef.current;

    actionRef.current?.abort();

    actionBusyRef.current = false;

    usedCursorsRef.current.clear();

    setArticles([]);

    setNewsResponse(null);

    setNextPage(null);

    setError("");

    setLoading(true);

    setLoadingMore(false);

    setRefreshing(false);

    async function loadArticles() {

      try {

        const response =
          await getCachedNewsArticles(

            {
              source: filters.source,
              date: filters.date,
            },

            controller.signal

          );

        if (
          controller.signal.aborted ||
          generation !== generationRef.current
        ) return;

        setArticles(
          mergeArticles([], response.articles)
        );

        setNewsResponse(response);

        setNextPage(response.nextPage);

      } catch (error) {

        if (
          !controller.signal.aborted &&
          generation === generationRef.current &&
          !isAbortError(error)
        ) {

          setError(
            getErrorMessage(error)
          );

        }

      } finally {

        if (
          !controller.signal.aborted &&
          generation === generationRef.current
        ) {

          setLoading(false);

        }

      }

    }

    void loadArticles();

    return () => {

      controller.abort();

      actionRef.current?.abort();

      generationRef.current += 1;

    };

  }, [
    filters.source,
    filters.date,
    retryKey,
  ]);

  // ==========================================
  // REFRESH COUNTDOWN
  // ==========================================

  useEffect(() => {

    function updateCountdown() {

      const seconds = Math.max(

        0,

        Math.ceil(
          (refreshUntil - Date.now()) / 1000
        )

      );

      setRefreshRemaining(seconds);

    }

    updateCountdown();

    if (refreshUntil <= Date.now()) return;

    const timer = window.setInterval(
      updateCountdown,
      1000
    );

    const timeout = window.setTimeout(() => {

      window.clearInterval(timer);

      setRefreshRemaining(0);

    }, Math.max(0, refreshUntil - Date.now()));

    return () => {

      window.clearInterval(timer);

      window.clearTimeout(timeout);

    };

  }, [refreshUntil]);

  // ==========================================
  // FILTER HANDLERS
  // ==========================================

  const handleSourceChange = useCallback(
    (source: NewsSource) => {

      setFilters(previous => ({

        ...previous,

        source,

        category: "all",

        search: "",

      }));

    }, []
  );

  const handleDateChange = useCallback(
    (date: string) => {

      if (!date || date > getToday()) return;

      setFilters(previous => ({

        ...previous,

        date,

        category: "all",

        search: "",

      }));

    }, []
  );

  const handleSearchChange = useCallback(
    (search: string) => {

      setFilters(previous => ({

        ...previous,

        search,

      }));

    }, []
  );

  const handleCategoryChange = useCallback(
    (category: string) => {

      setFilters(previous => ({

        ...previous,

        category,

      }));

    }, []
  );

  const handleClearFilters = useCallback(() => {

    setFilters(previous => ({

      ...previous,

      search: "",

      category: "all",

    }));

  }, []);

  // ==========================================
  // DYNAMIC CATEGORIES
  // ==========================================

  const categories = useMemo(() => {

    return Array.from(

      new Set(

        articles.flatMap(article =>

          article.categories.map(category =>
            category.trim().toLowerCase()
          )

        ).filter(Boolean)

      )

    ).sort();

  }, [articles]);

  // ==========================================
  // FILTER ARTICLES LOCALLY
  // ==========================================

  const filteredArticles = useMemo(() => {

    const searchTerm =
      debouncedSearch.trim().toLowerCase();

    return articles.filter(article => {

      const matchesCategory =

        filters.category === "all" ||

        article.categories.some(category =>

          category.trim().toLowerCase() ===
          filters.category

        );

      const searchableText = [

        article.title,

        article.description || "",

        article.sourceName,

        ...article.keywords,

        ...article.categories,

      ].join(" ").toLowerCase();

      const matchesSearch =

        !searchTerm ||

        searchableText.includes(searchTerm);

      return matchesCategory && matchesSearch;

    });

  }, [
    articles,
    filters.category,
    debouncedSearch,
  ]);

  // ==========================================
  // LOAD MORE ARTICLES
  // ==========================================

  async function handleLoadMore() {

    if (
      !nextPage ||
      loading ||
      refreshing ||
      actionBusyRef.current
    ) return;

    if (usedCursorsRef.current.has(nextPage)) {

      setNextPage(null);

      return;

    }

    actionBusyRef.current = true;

    const cursor = nextPage;

    const generation = generationRef.current;

    const controller = new AbortController();

    actionRef.current = controller;

    setLoadingMore(true);

    setError("");

    try {

      const response =
        await getCachedNewsArticles(

          {
            source: filters.source,
            date: filters.date,
            page: cursor,
          },

          controller.signal

        );

      if (
        controller.signal.aborted ||
        generation !== generationRef.current
      ) return;

      usedCursorsRef.current.add(cursor);

      setArticles(previous =>

        mergeArticles(
          previous,
          response.articles
        )

      );

      setNextPage(

        response.nextPage &&
        !usedCursorsRef.current.has(response.nextPage)

          ? response.nextPage

          : null

      );

    } catch (error) {

      if (
        generation === generationRef.current &&
        !isAbortError(error)
      ) {

        setError(getErrorMessage(error));

      }

    } finally {

      if (generation === generationRef.current) {

        actionBusyRef.current = false;

        setLoadingMore(false);

      }

    }

  }

  // ==========================================
  // MANUAL REFRESH
  // ==========================================

  async function handleRefresh() {

    if (
      loading ||
      actionBusyRef.current ||
      Date.now() < refreshUntil
    ) return;

    actionBusyRef.current = true;

    const generation = generationRef.current;

    const controller = new AbortController();

    actionRef.current = controller;

    setRefreshing(true);

    setError("");

    // Start cooldown immediately to prevent
    // repeated requests even after failure.

    setRefreshUntil(Date.now() + 60_000);

    try {

      const response = await refreshCachedNews(

        {
          source: filters.source,
          date: filters.date,
        },

        controller.signal

      );

      if (
        controller.signal.aborted ||
        generation !== generationRef.current
      ) return;

      usedCursorsRef.current.clear();

      setArticles(
        mergeArticles([], response.articles)
      );

      setNewsResponse(response);

      setNextPage(response.nextPage);

      setFilters(previous => ({

        ...previous,

        category: "all",

      }));

    } catch (error) {

      if (
        generation === generationRef.current &&
        !isAbortError(error)
      ) {

        setError(getErrorMessage(error));

      }

    } finally {

      if (generation === generationRef.current) {

        actionBusyRef.current = false;

        setRefreshing(false);

      }

    }

  }

  // ==========================================
  // SELECTED NEWSPAPER
  // ==========================================

  const selectedSource = sources.find(

    source => source.id === filters.source

  );

  const isSearching =

    filters.search !== debouncedSearch;

  // ==========================================
  // MAIN UI
  // ==========================================

  return (

    <section className="nd-container">

      {/* NEWS HEADER */}

      <div className="nd-hero">

        <div className="nd-hero-content">

          <span className="nd-hero-tag">

            DAILY KNOWLEDGE HUB

          </span>

          <h2>News & Current Affairs</h2>

          <p>

            Stay informed with the latest news
            from your favourite newspapers.

          </p>

        </div>

        <Newspaper

          size={85}

          className="nd-hero-icon"

          aria-hidden="true"

        />

      </div>

      {/* SOURCE LOADING */}

      {sourcesLoading && (

        <div className="nd-status-panel">

          <LoaderCircle
            size={22}
            className="nd-spinner"
          />

          Loading newspaper sources...

        </div>

      )}

      {/* SOURCE ERROR */}

      {sourcesError && (

        <div className="nd-error" role="alert">

          <AlertCircle size={20} />

          <span>{sourcesError}</span>

          <button
            type="button"
            onClick={() =>
              setSourcesRetry(value => value + 1)
            }
          >

            Retry

          </button>

        </div>

      )}

      {/* FILTER COMPONENT */}

      <NewsFilters

        sources={sources}

        filters={filters}

        categories={categories}

        loading={loading || loadingMore}

        refreshing={refreshing}

        refreshRemaining={refreshRemaining}

        onSourceChange={handleSourceChange}

        onDateChange={handleDateChange}

        onSearchChange={handleSearchChange}

        onCategoryChange={handleCategoryChange}

        onRefresh={handleRefresh}

        onClearFilters={handleClearFilters}

      />

      {/* RESULTS SUMMARY */}

      <div className="nd-results-header">

        <div>

          <h3>

            {selectedSource?.name || "Newspaper"} Articles

          </h3>

          <p aria-live="polite">

            Showing {filteredArticles.length} of{" "}
            {articles.length} loaded articles

            {newsResponse && (

              <> · {newsResponse.totalResults}
              {" "}provider-reported results</>

            )}

          </p>

        </div>

        {newsResponse && (

          <div className="nd-cache-info">

            <Database size={15} />

            {newsResponse.cacheStatus === "STALE"

              ? "Saved news"

              : "News available"}

          </div>

        )}

      </div>

      {/* STALE CACHE MESSAGE */}

      {newsResponse?.cacheStatus === "STALE" && (

        <div
          className="nd-warning"
          role="status"
        >

          <Clock size={20} />

          <span>

            The news provider is temporarily
            unavailable. Previously saved
            articles are being displayed.

          </span>

        </div>

      )}

      {/* SEARCH STATUS */}

      {isSearching && (

        <p className="nd-search-status">

          Filtering articles...

        </p>

      )}

      {/* ERROR MESSAGE */}

      
{/* INITIAL ARTICLE ERROR */}

{error &&
  !loading &&
  articles.length === 0 && (

    <NewsErrorState

      message={error}

      onRetry={() =>
        setRetryKey(value => value + 1)
      }

    />

)}


{/* NON-BLOCKING ERROR */}

{error &&
  !loading &&
  articles.length > 0 && (

    <div
      className="nd-error"
      role="alert"
    >

      <AlertCircle size={21} />

      <span>{error}</span>

      <button

        type="button"

        onClick={() => setError("")}

      >

        Dismiss

      </button>

    </div>

)}

      {/* INITIAL LOADING */}


{loading && (

  <NewsSkeleton count={6} />

)}

      {/* EMPTY STATE */}

{!loading &&
  !error &&
  !isSearching &&
  filteredArticles.length === 0 && (

    <NewsEmptyState

      hasArticles={articles.length > 0}

      hasMore={Boolean(nextPage)}

      onClearFilters={handleClearFilters}

      onViewToday={() => {

        const today = getToday();

        if (filters.date === today) {

          setRetryKey(value => value + 1);

        } else {

          handleDateChange(today);

        }

      }}

    />

)}

      

      {/* NEWS ARTICLE GRID */}

      {!loading && (

        <div

          className="nd-article-grid"

          aria-busy={refreshing || loadingMore}

        >

          {filteredArticles.map(article => (

            <NewsCard

              key={article.id}

              article={article}

            />

          ))}

        </div>

      )}
            {/* PAGINATION SKELETON */}

{!loading && loadingMore && (

  <NewsSkeleton count={3} />

)}
      {/* LOAD MORE */}

      {!loading && nextPage && (

        <div className="nd-pagination">

          <p>

            More articles may be available.

          </p>

          <button

            type="button"

            className="nd-primary-button"

            disabled={loadingMore || refreshing}

            onClick={handleLoadMore}

          >

            {loadingMore ? (

              <>

                <LoaderCircle
                  size={19}
                  className="nd-spinner"
                />

                Loading More...

              </>

            ) : (

              <>

                Load More Articles

                <ChevronDown size={19} />

              </>

            )}

          </button>

        </div>

      )}

      {/* NEWS FOOTER */}

      {newsResponse && (

        <footer className="nd-footer">

          <Clock size={15} />

          <span>

            First page fetched:{" "}

            {formatPublishedDate(
              newsResponse.fetchedAt
            )}

            {" "}IST

          </span>

        </footer>

      )}

    </section>

  );

}
