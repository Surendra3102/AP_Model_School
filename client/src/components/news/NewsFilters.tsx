
import { memo } from "react";

import {
  Newspaper,
  CalendarDays,
  Search,
  RefreshCw,
  X,
  Filter,
  RotateCcw,
} from "lucide-react";

import type {
  NewsSource,
  NewsSourceConfig,
  NewsFilterState,
} from "../../types/news.types";

import {
  getToday,
  getYesterday,
} from "../../utils/newsDateUtils";

import "./NewsFilters.css";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface NewsFiltersProps {

  sources: NewsSourceConfig[];

  filters: NewsFilterState;

  categories: string[];

  loading?: boolean;

  refreshing?: boolean;

  refreshRemaining?: number;

  onSourceChange: (source: NewsSource) => void;

  onDateChange: (date: string) => void;

  onSearchChange: (search: string) => void;

  onCategoryChange: (category: string) => void;

  onRefresh: () => void;

  onClearFilters: () => void;

}

// ==========================================
// FORMAT CATEGORY NAME
// ==========================================

function formatCategory(
  category: string
): string {

  return category
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, char =>
      char.toUpperCase()
    );

}

// ==========================================
// NEWSPAPER DISPLAY NAME
// ==========================================

function getDisplayName(
  source: NewsSourceConfig
): string {

  return source.id === "eenadu"
    ? "ఈనాడు"
    : source.name;

}

// ==========================================
// MAIN COMPONENT
// ==========================================

function NewsFilters({

  sources,

  filters,

  categories,

  loading = false,

  refreshing = false,

  refreshRemaining = 0,

  onSourceChange,

  onDateChange,

  onSearchChange,

  onCategoryChange,

  onRefresh,

  onClearFilters,

}: NewsFiltersProps) {

  const today = getToday();

  const yesterday = getYesterday();

  const refreshDisabled =
    loading ||
    refreshing ||
    refreshRemaining > 0;

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.category !== "all";

  return (

    <section
      className="nf-container"
      aria-label="Newspaper filters"
    >

      {/* NEWSPAPER SELECTION */}

      <div className="nf-section">

        <div className="nf-section-heading">

          <Newspaper size={19} />

          <h3>Select Newspaper</h3>

        </div>

        <div
          className="nf-source-grid"
          role="group"
          aria-label="Select newspaper"
        >

          {sources.map(source => (

            <button

              key={source.id}

              type="button"

              className={
                `nf-source-card ${
                  filters.source === source.id
                    ? "nf-source-active"
                    : ""
                }`
              }

              aria-pressed={
                filters.source === source.id
              }

              onClick={() =>
                onSourceChange(source.id)
              }

            >

              <div className="nf-source-icon">

                <Newspaper size={27} />

              </div>

              <div className="nf-source-info">

                <strong
                  lang={source.language}
                >

                  {getDisplayName(source)}

                </strong>

                <span>

                  {source.language === "te"
                    ? "Telugu Newspaper"
                    : "English Newspaper"}

                </span>

              </div>

              {filters.source === source.id && (

                <span
                  className="nf-selected-dot"
                  aria-hidden="true"
                />

              )}

            </button>

          ))}

        </div>

      </div>

      {/* DATE AND REFRESH */}

      <div className="nf-section">

        <div className="nf-section-heading">

          <CalendarDays size={19} />

          <h3>Publication Date</h3>

        </div>

        <div className="nf-date-toolbar">

          <div className="nf-date-controls">

            <button

              type="button"

              className={
                `nf-date-button ${
                  filters.date === today
                    ? "nf-date-active"
                    : ""
                }`
              }

              aria-pressed={
                filters.date === today
              }

              onClick={() =>
                onDateChange(today)
              }

            >

              Today

            </button>

            <button

              type="button"

              className={
                `nf-date-button ${
                  filters.date === yesterday
                    ? "nf-date-active"
                    : ""
                }`
              }

              aria-pressed={
                filters.date === yesterday
              }

              onClick={() =>
                onDateChange(yesterday)
              }

            >

              Yesterday

            </button>

            <div className="nf-date-picker">

              <CalendarDays size={17} />

              <input

                type="date"

                value={filters.date}

                max={today}

                aria-label="Custom publication date"

                onChange={event => {

                  const selectedDate =
                    event.target.value;

                  if (
                    selectedDate &&
                    selectedDate <= today
                  ) {

                    onDateChange(selectedDate);

                  }

                }}

              />

            </div>

          </div>

          {/* REFRESH BUTTON */}

          <button

            type="button"

            className="nf-refresh-button"

            disabled={refreshDisabled}

            onClick={onRefresh}

            aria-label="Refresh newspaper articles"

          >

            <RefreshCw

              size={17}

              className={
                refreshing
                  ? "nf-spinning"
                  : ""
              }

            />

            {refreshing

              ? "Refreshing..."

              : refreshRemaining > 0

                ? `Refresh (${refreshRemaining}s)`

                : "Refresh News"}

          </button>

        </div>

      </div>

      {/* SEARCH */}

      <div className="nf-section">

        <label
          className="nf-input-label"
          htmlFor="nf-news-search"
        >

          Search News

        </label>

        <div className="nf-search-wrapper">

          <Search
            size={21}
            aria-hidden="true"
          />

          <input

            id="nf-news-search"

            type="search"

            value={filters.search}

            placeholder={
              "Search headlines, descriptions or keywords..."
            }

            maxLength={200}

            autoComplete="off"

            onChange={event =>
              onSearchChange(event.target.value)
            }

          />

          {filters.search && (

            <button

              type="button"

              className="nf-clear-search"

              aria-label="Clear news search"

              onClick={() =>
                onSearchChange("")
              }

            >

              <X size={19} />

            </button>

          )}

        </div>

        <small className="nf-search-hint">

          Search applies to currently loaded articles.

        </small>

      </div>

      {/* CATEGORY FILTERS */}

      <div className="nf-section">

        <div className="nf-category-heading">

          <div className="nf-section-heading">

            <Filter size={19} />

            <h3>Categories</h3>

          </div>

          {hasActiveFilters && (

            <button

              type="button"

              className="nf-clear-filters"

              onClick={onClearFilters}

            >

              <RotateCcw size={15} />

              Clear Filters

            </button>

          )}

        </div>

        <div

          className="nf-category-list"

          role="group"

          aria-label="Filter news by category"

        >

          <button

            type="button"

            className={
              `nf-category-button ${
                filters.category === "all"
                  ? "nf-category-active"
                  : ""
              }`
            }

            aria-pressed={
              filters.category === "all"
            }

            onClick={() =>
              onCategoryChange("all")
            }

          >

            All Categories

          </button>

          {categories

            .filter(category =>
              category.trim() !== "" &&
              category !== "all"
            )

            .map(category => (

              <button

                key={category}

                type="button"

                className={
                  `nf-category-button ${
                    filters.category === category
                      ? "nf-category-active"
                      : ""
                  }`
                }

                aria-pressed={
                  filters.category === category
                }

                onClick={() =>
                  onCategoryChange(category)
                }

              >

                {formatCategory(category)}

              </button>

            ))}

        </div>

      </div>

    </section>

  );

}

export default memo(NewsFilters);
