// Hero diagram: a client request is checked at three gates and comes out as a brief.
// Flat colour only, opacity/transform animation, one play-through, no loops.
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

/* Local coordinates; the viewBox crops to the part of the pipeline that carries meaning. */
const VIEW = "770 330 1190 420";
const SPINE_Y = 540;
const FRAG_Y = [440, 474, 504, 540, 576, 606, 640, 672];
const FRAG_DASH = [
  "0.16 0.03 0.05 0.03 0.22 0.05",
  "0.07 0.03 0.2 0.04 0.09 0.03 0.03 0.05",
  "0.3 0.04 0.06 0.03",
  "0.12 0.04 0.12 0.04 0.18 0.03 0.04 0.04",
  "0.05 0.03 0.25 0.05 0.1 0.03",
  "0.2 0.03 0.03 0.03 0.14 0.05 0.08 0.03",
  "0.1 0.03 0.28 0.04",
  "0.14 0.04 0.06 0.03 0.2 0.04",
];
const fragPath = (y: number) => `M790 ${y}C900 ${y} 920 ${SPINE_Y} 1010 ${SPINE_Y}`;

const GATES = [
  { x: 1100, label: "Evidence", at: 1.4 },
  { x: 1310, label: "Interpretation", at: 1.8 },
  { x: 1510, label: "Gaps", at: 2.2 },
];
const GAPS = [
  { x: 1480, y: 494, k: "c" },
  { x: 1526, y: 486, k: "r" },
  { x: 1540, y: 590, k: "c" },
  { x: 1490, y: 592, k: "r" },
];

const at = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

function Gate({ x, label, delay }: { x: number; label: string; delay: number }) {
  const l = x - 52, r = x + 52, t = 478, b = 602;
  return (
    <g>
      <g className="hb-in" style={at(delay)}>
        <path className="hb-wire" d={`M${l + 8} ${t}H${l}V${b}H${l + 8}M${r - 8} ${t}H${r}V${b}H${r - 8}`} />
        <text className="hb-label hb-detail" x={x} y={462} textAnchor="middle">{label}</text>
      </g>
      <circle className="hb-pop hb-node" cx={x} cy={SPINE_Y} r={6} style={at(delay + 0.2)} />
    </g>
  );
}

export default function HeroBackground({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);

  // Play the sequence once, when the diagram first scrolls into view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { el.dataset.play = "true"; return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.dataset.play = "true"; io.disconnect(); }
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={rootRef} aria-hidden="true" className={`hb-root ${className}`} data-play="false">
      <svg className="hb-svg" viewBox={VIEW} preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <pattern id="hb-dots" width="32" height="32" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" className="hb-dot" />
          </pattern>
        </defs>
        <rect x="770" y="330" width="1190" height="420" fill="url(#hb-dots)" />

        {/* Stage 1: the request arrives in pieces */}
        <text className="hb-label hb-detail hb-in" x="790" y="400" style={at(0)}>Client request</text>
        {FRAG_Y.map((y, i) => (
          <path key={y} className="hb-wire hb-in" d={fragPath(y)} pathLength={1}
            strokeDasharray={FRAG_DASH[i]} style={at(0.1 + i * 0.1)} />
        ))}
        <circle className="hb-pop hb-node" cx="1010" cy={SPINE_Y} r={5} style={at(1.0)} />

        {/* Stage 2: three gates on one line */}
        <path className="hb-wire hb-draw" d="M1010 540H1230" style={at(1.1)} />
        <path className="hb-wire hb-in" d="M1230 540C1262 540 1262 496 1294 496H1326C1358 496 1358 540 1390 540" style={at(2.4)} />
        <path className="hb-wire hb-draw" d="M1230 540H1390" style={at(2.4)} />
        <path className="hb-wire hb-in" d="M1230 540C1262 540 1262 584 1294 584H1326C1358 584 1358 540 1390 540" style={at(2.4)} />
        <path className="hb-wire hb-draw" d="M1390 540H1620" style={at(2.6)} />
        {GATES.map((g) => <Gate key={g.label} x={g.x} label={g.label} delay={g.at} />)}

        {/* Interpretation gate flags a point for review */}
        <g className="hb-pop" style={at(3.0)}>
          <circle cx="1310" cy="584" r="4" className="hb-red-fill" />
          <circle cx="1310" cy="584" r="10" className="hb-red" />
        </g>
        <text className="hb-label hb-label-red hb-detail hb-in" x="1310" y="640" textAnchor="middle" style={at(3.1)}>Needs review</text>

        {/* Gap gate marks what the request never decided */}
        {GAPS.map((g, i) => (
          <g key={i} className="hb-in" style={at(3.2 + i * 0.1)}>
            <path className="hb-dim" d={`M${g.x} 540V${g.y > 540 ? g.y - 6 : g.y + 6}`} strokeDasharray="2 3" />
            {g.k === "c"
              ? <circle className="hb-wire" cx={g.x} cy={g.y} r="6" strokeDasharray="2 2" />
              : <rect className="hb-wire" x={g.x - 12} y={g.y - 6} width="24" height="12" strokeDasharray="3 2" />}
          </g>
        ))}

        {/* Stage 3: structured brief */}
        <path className="hb-wire hb-in" d="M1620 540C1650 540 1650 470 1690 470H1752" style={at(3.4)} />
        <path className="hb-wire hb-draw" d="M1620 540H1752" style={at(3.5)} />
        <path className="hb-wire hb-in" d="M1620 540C1650 540 1650 616 1680 616" style={at(3.6)} />
        <g className="hb-in" style={at(3.4)}>
          <rect className="hb-wire" x="1752" y="402" width="190" height="282" />
          <text className="hb-label hb-detail" x="1752" y="388">Project brief</text>
          <path className="hb-text-line" d="M1776 426H1836" />
          <path className="hb-dim" d="M1776 438H1816" />
          <path className="hb-text-line" d="M1752 470H1890" strokeWidth="2" />
          <path className="hb-dim" d="M1776 482H1850" />
          <path className="hb-text-line" d="M1752 540H1868" strokeWidth="2" />
          <rect className="hb-red" x="1876" y="537" width="7" height="7" />
          <path className="hb-dim" d="M1776 552H1830" />
          <rect className="hb-wire" x="1776" y="606" width="112" height="20" strokeDasharray="3 3" />
          <path className="hb-dim" d="M1776 650H1860M1776 662H1830" />
        </g>
        <g className="hb-pop" style={at(3.7)}>
          <circle className="hb-node" cx="1752" cy="470" r="5" />
          <circle cx="1752" cy="470" r="2" className="hb-text-fill" />
        </g>
        <g className="hb-pop" style={at(3.8)}>
          <path className="hb-red hb-fill-surface" d="M1676 534L1682 540L1676 546L1670 540Z" />
        </g>
        <g className="hb-pop" style={at(3.9)}>
          <circle className="hb-wire hb-fill-surface" cx="1716" cy="616" r="12" strokeDasharray="3 3" />
          <text className="hb-label" x="1716" y="624" textAnchor="middle">?</text>
        </g>
      </svg>
    </div>
  );
}
