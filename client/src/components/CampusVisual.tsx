import { useState, type CSSProperties } from "react";
import { MapPin, RotateCcw } from "lucide-react";
import "./CampusVisual.css";

export default function CampusVisual({ src, alt, caption }: {
  src: string;
  alt: string;
  caption: string;
}) {
  const [angle, setAngle] = useState(0);

  return (
    <figure className="campus-visual campus-visual-gallery">
      <div
        className="campus-stage"
        style={{ "--photo-y": `${angle}deg` } as CSSProperties}
      >
        <div className="campus-stage-grid" aria-hidden="true" />
        <div className="campus-frame">
          <div className="campus-frame-back" aria-hidden="true" />
          <div className="campus-frame-front">
            <img src={src} alt={alt} loading="lazy" decoding="async" />
          </div>
          <div className="campus-frame-edge" aria-hidden="true" />
        </div>
      </div>
      <figcaption className="campus-visual-caption">
        <span><MapPin size={16} aria-hidden="true" /> {caption}</span>
        <div className="campus-view-controls">
          <label>Rotate photo
            <input type="range" min={-30} max={30} step={1} value={angle}
              aria-valuetext={angle === 0 ? "Front view" : `${Math.abs(angle)} degrees ${angle < 0 ? "left" : "right"}`}
              onChange={event => setAngle(event.currentTarget.valueAsNumber)} />
          </label>
          <button type="button" onClick={() => setAngle(0)} disabled={angle === 0}>
            <RotateCcw size={15} aria-hidden="true" /> Reset
          </button>
        </div>
      </figcaption>
    </figure>
  );
}
