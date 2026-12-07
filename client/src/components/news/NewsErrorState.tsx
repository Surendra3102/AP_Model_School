
import {
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import "./NewsErrorState.css";

interface NewsErrorStateProps {

  message: string;

  title?: string;

  retrying?: boolean;

  onRetry: () => void;

}

export default function NewsErrorState({

  message,

  title = "Unable to load news",

  retrying = false,

  onRetry,

}: NewsErrorStateProps) {

  return (

    <div
      className="ner-container"
      role="alert"
    >

      <div className="ner-icon">

        <AlertCircle size={42} />

      </div>

      <h3>{title}</h3>

      <p>

        Something went wrong while
        retrieving newspaper articles.

      </p>

      <div className="ner-message">

        {message}

      </div>

      <button

        type="button"

        className="ner-button"

        disabled={retrying}

        onClick={onRetry}

      >

        <RefreshCw

          size={17}

          className={
            retrying
              ? "ner-spinning"
              : ""
          }

        />

        {retrying
          ? "Retrying..."
          : "Try Again"}

      </button>

    </div>

  );

}
