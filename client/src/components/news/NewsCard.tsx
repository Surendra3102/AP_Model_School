
import { memo, useState } from "react";

import {
  Newspaper,
  Clock,
  ExternalLink,
  Bookmark,
  Volume2,
  VolumeX,
  Sparkles,
} from "lucide-react";

import type {
  NewsArticle
} from "../../types/news.types";

import {
  formatPublishedDate
} from "../../utils/newsDateUtils";

import "./NewsCard.css";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface NewsCardProps {

  article: NewsArticle;

  isBookmarked?: boolean;

  isSpeaking?: boolean;

  isBookmarkLoading?: boolean;

  onBookmark?: (article: NewsArticle) => void;

  onSpeak?: (article: NewsArticle) => void;

  onSummarize?: (article: NewsArticle) => void;

}

// ==========================================
// SAFE URL VALIDATION
// ==========================================

function getSafeUrl(
  value: string | null
): string | null {

  if (!value) return null;

  try {

    const url = new URL(value);

    if (
      url.protocol === "https:" ||
      url.protocol === "http:"
    ) {
      return url.href;
    }

    return null;

  } catch {

    return null;

  }

}

// ==========================================
// FORMAT CATEGORY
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
// NEWS IMAGE COMPONENT
// ==========================================

function NewsImage({
  article,
}: {
  article: NewsArticle;
}) {

  const [imageFailed, setImageFailed] =
    useState(false);

  const imageUrl = getSafeUrl(
    article.imageUrl
  );

  const showImage =
    Boolean(imageUrl) && !imageFailed;

  return (

    <div className="nc-image-wrapper">

      {showImage && imageUrl ? (

        <img
          src={imageUrl}
          alt=""
          className="nc-image"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />

      ) : (

        <div className="nc-image-placeholder">

          <Newspaper
            size={46}
            aria-hidden="true"
          />

          <strong>
            {article.sourceName}
          </strong>

          <span>
            {article.language === "te"
              ? "TELUGU NEWS"
              : "ENGLISH NEWS"}
          </span>

        </div>

      )}

      <span className="nc-source-label">

        {article.sourceName}

      </span>

    </div>

  );

}

// ==========================================
// MAIN NEWS CARD
// ==========================================

function NewsCard({

  article,

  isBookmarked = false,

  isSpeaking = false,

  isBookmarkLoading = false,

  onBookmark,

  onSpeak,

  onSummarize,

}: NewsCardProps) {

  const articleUrl = getSafeUrl(
    article.articleUrl
  );

  const categories =
    article.categories.filter(Boolean);

  const languageCode =
    article.language === "te"
      ? "te"
      : "en";

  return (

    <article className="nc-card">

      {/* ARTICLE IMAGE */}

      <NewsImage
        key={`${article.id}:${article.imageUrl}`}
        article={article}
      />

      <div className="nc-content">

        {/* CATEGORIES AND LANGUAGE */}

        <div className="nc-meta">

          <div className="nc-categories">

            {categories.length > 0 ? (

              categories
                .slice(0, 2)
                .map((category, index) => (

                  <span
                    key={`${category}-${index}`}
                    className="nc-category"
                  >

                    {formatCategory(category)}

                  </span>

                ))

            ) : (

              <span className="nc-category">
                News
              </span>

            )}

          </div>

          <span className="nc-language">

            {article.language === "te"
              ? "తెలుగు"
              : "English"}

          </span>

        </div>

        {/* ARTICLE HEADLINE */}

        <h3
          className="nc-title"
          lang={languageCode}
        >

          {articleUrl ? (

            <a
              href={articleUrl}
              target="_blank"
              rel="noopener noreferrer"
            >

              {article.title}

            </a>

          ) : (

            article.title

          )}

        </h3>

        {/* ARTICLE DESCRIPTION */}

        {article.description && (

          <p
            className="nc-description"
            lang={languageCode}
          >

            {article.description}

          </p>

        )}

        {/* PUBLICATION DATE */}

        <div className="nc-published">

          <Clock
            size={15}
            aria-hidden="true"
          />

          <time dateTime={article.publishedAt}>

            {formatPublishedDate(
              article.publishedAt
            )}

          </time>

        </div>

        {/* ARTICLE ACTIONS */}

        <div className="nc-actions">

          <div className="nc-action-group">

            {/* TEXT TO SPEECH */}

            {onSpeak && (

              <button
                type="button"
                className={
                  `nc-icon-button ${
                    isSpeaking
                      ? "nc-action-active"
                      : ""
                  }`
                }
                title={
                  isSpeaking
                    ? "Stop reading"
                    : "Listen to article"
                }
                aria-label={
                  isSpeaking
                    ? "Stop reading article"
                    : "Listen to article"
                }
                aria-pressed={isSpeaking}
                onClick={() => onSpeak(article)}
              >

                {isSpeaking
                  ? <VolumeX size={19} />
                  : <Volume2 size={19} />}

              </button>

            )}

            {/* BOOKMARK */}

            {onBookmark && (

              <button
                type="button"
                className={
                  `nc-icon-button ${
                    isBookmarked
                      ? "nc-action-active"
                      : ""
                  }`
                }
                disabled={isBookmarkLoading}
                aria-label={
                  isBookmarked
                    ? "Remove bookmark"
                    : "Bookmark article"
                }
                aria-pressed={isBookmarked}
                title={
                  isBookmarked
                    ? "Remove bookmark"
                    : "Save article"
                }
                onClick={() =>
                  onBookmark(article)
                }
              >

                <Bookmark
                  size={19}
                  fill={
                    isBookmarked
                      ? "currentColor"
                      : "none"
                  }
                />

              </button>

            )}

            {/* AI SUMMARIZATION */}

            {article.canSummarize &&
              onSummarize && (

              <button
                type="button"
                className="nc-icon-button"
                title="AI summary"
                aria-label="Generate AI summary"
                onClick={() =>
                  onSummarize(article)
                }
              >

                <Sparkles size={19} />

              </button>

            )}

          </div>

          {/* ORIGINAL NEWSPAPER LINK */}

          {articleUrl ? (

            <a
              className="nc-read-link"
              href={articleUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={
                `Read ${article.title} on ${
                  article.sourceName
                } (opens in a new tab)`
              }
            >

              Read article

              <ExternalLink size={15} />

            </a>

          ) : (

            <span className="nc-unavailable">
              Link unavailable
            </span>

          )}

        </div>

      </div>

    </article>

  );

}

export default memo(NewsCard);
