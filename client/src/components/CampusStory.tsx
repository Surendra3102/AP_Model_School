import { useEffect, useRef } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import "./CampusStory.css";

interface CampusChapter {
  label: string;
  src: string;
  alt: string;
  heading: string;
  description: string;
}

export default function CampusStory({ chapters }: { chapters: CampusChapter[] }) {
  const storyRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const story = storyRef.current;
    if (!story) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const stage = story.querySelector<HTMLElement>(".campus-story-stage");
    const panels = Array.from(story.querySelectorAll<HTMLElement>(".campus-story-chapter"));
    const photos = stage?.querySelectorAll<HTMLImageElement>("img");
    if (!stage || !photos) return;
    const backdrop = stage;
    const slides = photos;
    let frame = 0;

    function draw() {
      frame = 0;
      if (!motion.matches || !story) return;
      const bounds = story.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
      const height = backdrop.offsetHeight;
      const point = backdrop.getBoundingClientRect().top + height / 2 - bounds.top;
      const fade = height * 0.16;
      const offsets = panels.map(panel => panel.offsetTop);
      const clamp = (value: number) => Math.min(1, Math.max(0, value));

      slides.forEach((photo, index) => {
        const start = offsets[index];
        const end = offsets[index + 1] ?? story.offsetHeight;
        const arriving = index === 0 ? 1 : clamp((point - start + fade) / (fade * 2));
        const phase = clamp((point - start) / (end - start));
        // Higher layers fade in over the previous image, with one opaque base.
        photo.style.opacity = point > end + fade ? "0" : String(arriving);
        photo.style.setProperty("--campus-zoom", String(1.015 + phase * 0.105));
      });
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(draw);
    }

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    motion.addEventListener("change", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motion.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <section className="campus-story" id="home" ref={storyRef} aria-labelledby="school-title">
      <div className="campus-story-stage" aria-hidden="true">
        {chapters.map(({ src }, index) => (
          <img key={src} src={src} alt="" fetchPriority={index === 0 ? "high" : "low"} decoding="async" />
        ))}
      </div>
      {chapters.map(({ label, src, alt, heading, description }, index) => (
        <div className="campus-story-chapter" key={src} id={index === 1 ? "campus-story" : undefined}>
          <img className="campus-story-still" src={src} alt={alt} loading={index === 0 ? "eager" : "lazy"} />
          <div className="school-wrap campus-story-layout">
            <div className="campus-story-copy">
              <p className="school-kicker">{index === 0 ? "AP Model School" : label}</p>
              {index === 0
                ? <h1 id="school-title">Learn today.<br /><em>Lead tomorrow.</em></h1>
                : <h2>{heading}</h2>}
              <p className="campus-story-description">{description}</p>
              {index === 0 && (
                <div className="school-actions">
                  <a className="school-button school-button-gold" href="#campus-story">Explore campus <ArrowDown size={18} aria-hidden="true" /></a>
                  <Link className="school-button school-button-outline" to="/login">School login <ArrowRight size={18} aria-hidden="true" /></Link>
                </div>
              )}
              {index === chapters.length - 1 && (
                <a className="school-button school-button-gold campus-story-gallery-link" href="#gallery">Open photo gallery <ArrowDown size={18} aria-hidden="true" /></a>
              )}
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
