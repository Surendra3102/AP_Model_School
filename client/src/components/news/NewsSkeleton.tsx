
import { memo } from "react";

import "./NewsSkeleton.css";

interface NewsSkeletonProps {
  count?: number;
}

// ==========================================
// INDIVIDUAL SKELETON CARD
// ==========================================

function SkeletonCard() {

  return (

    <div
      className="nsk-card"
      aria-hidden="true"
    >

      <div className="nsk-image nsk-shimmer" />

      <div className="nsk-content">

        <div className="nsk-meta">

          <div className="nsk-category nsk-shimmer" />

          <div className="nsk-language nsk-shimmer" />

        </div>

        <div className="nsk-title nsk-shimmer" />

        <div className="nsk-title nsk-title-short nsk-shimmer" />

        <div className="nsk-description nsk-shimmer" />

        <div className="nsk-description nsk-description-short nsk-shimmer" />

        <div className="nsk-date nsk-shimmer" />

        <div className="nsk-actions">

          <div className="nsk-action-group">

            <div className="nsk-button nsk-shimmer" />

            <div className="nsk-button nsk-shimmer" />

          </div>

          <div className="nsk-read-button nsk-shimmer" />

        </div>

      </div>

    </div>

  );

}

// ==========================================
// SKELETON GRID
// ==========================================

function NewsSkeleton({
  count = 6,
}: NewsSkeletonProps) {

  const safeCount = Number.isFinite(count)
    ? Math.min(20, Math.max(1, Math.floor(count)))
    : 6;

  return (

    <div
      role="status"
      aria-label="Loading newspaper articles"
      aria-live="polite"
    >

      <span className="nsk-sr-only">

        Loading newspaper articles.
        Please wait.

      </span>

      <div className="nd-article-grid">

        {Array.from(
          { length: safeCount },
          (_, index) => (

            <SkeletonCard key={index} />

          )
        )}

      </div>

    </div>

  );

}

export default memo(NewsSkeleton);
