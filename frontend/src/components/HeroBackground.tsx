// Full-bleed hero animation. Scroll position is the playhead.
import { useEffect, useRef } from "react";
import { smoothProgress } from "../lib/scrollProgress";
import { mountHeroScene } from "./heroScene";
import "./heroBackground.css";

/* Seconds on the animation's own timeline: the intro, then one 14s signal cycle. */
const START = 2; // at 0 the canvas is still blank
const END = 26.5;

export default function HeroBackground() {
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const svg = svgRef.current;
    const track = root?.closest<HTMLElement>(".hero-track");
    if (!root || !svg || !track) return;

    let animations: Animation[] = [];
    let time = START * 1000;
    const apply = () => { for (const animation of animations) animation.currentTime = time; };

    // Keep our own references: finished animations drop out of getAnimations().
    const build = () => {
      mountHeroScene(svg);
      animations = root.getAnimations?.({ subtree: true }) ?? [];
      animations.forEach((animation) => animation.pause());
      apply();
    };
    build();
    const scroll = smoothProgress(track, (progress) => {
      time = (START + progress * (END - START)) * 1000;
      track.dataset.marked = String(progress > 0.04);
      apply();
    });

    // The mobile and reduced-motion rules change which animations exist.
    const queries = ["(max-width: 767px)", "(prefers-reduced-motion: reduce)"]
      .map((query) => window.matchMedia(query));
    queries.forEach((query) => query.addEventListener("change", build));
    return () => {
      scroll.destroy();
      queries.forEach((query) => query.removeEventListener("change", build));
    };
  }, []);

  return (
    <div ref={rootRef} className="hb-root" aria-hidden="true">
      <svg ref={svgRef} className="hb-svg" viewBox="0 0 2000 900" preserveAspectRatio="xMaxYMax slice"
        fill="none" strokeWidth={1} shapeRendering="geometricPrecision" focusable="false" />
      <div className="hb-vig" />
    </div>
  );
}
