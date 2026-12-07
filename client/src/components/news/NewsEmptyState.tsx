
import {
  Newspaper,
  SearchX,
  RotateCcw,
  CalendarDays,
} from "lucide-react";

import "./NewsEmptyState.css";

interface NewsEmptyStateProps {

  hasArticles: boolean;

  hasMore?: boolean;

  onClearFilters: () => void;

  onViewToday: () => void;

}

export default function NewsEmptyState({

  hasArticles,

  hasMore = false,

  onClearFilters,

  onViewToday,

}: NewsEmptyStateProps) {

  return (

    <div
      className="nes-container"
      role="status"
    >

      <div className="nes-icon">

        {hasArticles
          ? <SearchX size={44} />
          : <Newspaper size={44} />}

      </div>

      <h3>

        {hasArticles
          ? "No matching articles"
          : "No articles available"}

      </h3>

      <p>

        {hasArticles

          ? "Try a different keyword or select another category."

          : "No articles were returned for the selected newspaper and publication date."}

      </p>

      {hasMore && (

        <p className="nes-hint">

          More articles may be available.
          Use Load More Articles below.

        </p>

      )}

      <button

        type="button"

        className="nes-button"

        onClick={
          hasArticles
            ? onClearFilters
            : onViewToday
        }

      >

        {hasArticles ? (

          <>

            <RotateCcw size={17} />

            Clear Filters

          </>

        ) : (

          <>

            <CalendarDays size={17} />

            View Today's News

          </>

        )}

      </button>

    </div>

  );

}
