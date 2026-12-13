// src/components/HeroBackground.tsx
import { useEffect, useId, useMemo, useRef } from "react";
import type { CSSProperties } from "react";

/* ---------- design tokens ---------- */
const BG = "#0A0A0C";
const W = "#EDEDF0";
const MUTED = "#8A8A93";
const RED = "#FF4233";
const GREEN = "#7FA88C"; // desaturated status green
const AMBER = "#C9A45C"; // desaturated status amber
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/* ---------- timing (seconds) ---------- */
const CYC = 14; // ambient cycle length
const A = 12.5; // ambient loop starts after the intro sequence

const fade = (d: number, dur = 1.2) => `hb-fade ${dur}s ease-out ${d}s backwards`;
const trace = (d: number, dur = 1.4) => `hb-trace ${dur}s cubic-bezier(.4,0,.2,1) ${d}s both`;
const pop = (d: number) => `hb-pop .9s cubic-bezier(.2,.8,.2,1) ${d}s backwards`;
const loop = (name: string, d: number, timing = "linear") =>
  `${name} ${CYC}s ${timing} ${d}s infinite`;

/* ---------- geometry (local coordinates, viewBox 2000 x 900) ---------- */
const SPINE_Y = 540;
const FRAG_Y = [440, 474, 504, 540, 576, 606, 640, 672];
const FRAG_DETAIL = new Set([1, 5, 7]); // hidden on small screens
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
const bez = (y: number, t: number): [number, number] => {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [790 * a + 900 * b + 920 * c + 1010 * d, y * (a + b) + SPINE_Y * (c + d)];
};

const SPINE1 = "M1010 540H1230";
const BR_A = "M1230 540C1262 540 1262 496 1294 496H1326C1358 496 1358 540 1390 540";
const BR_B = "M1230 540H1390";
const BR_C = "M1230 540C1262 540 1262 584 1294 584H1326C1358 584 1358 540 1390 540";
const SPINE2 = "M1390 540H1620";
const OUT_CONF = "M1620 540C1650 540 1650 470 1690 470H1752";
const OUT_UNCL = "M1620 540H1752";
const OUT_MISS = "M1620 540C1650 540 1650 616 1680 616";

const GAPS = [
  { x: 1480, y: 494, k: "c", detail: false },
  { x: 1526, y: 486, k: "r", detail: true },
  { x: 1540, y: 590, k: "c", detail: false },
  { x: 1490, y: 592, k: "r", detail: true },
];

const CELL = 32;
const CLUSTERS: { c: [number, number][]; red?: boolean }[] = [
  { c: [[48, 2], [49, 2], [49, 3], [50, 3]] },
  { c: [[38, 1], [39, 1], [39, 2]] },
  { c: [[56, 23], [57, 23], [57, 24]] },
  { c: [[44, 25], [45, 25], [46, 25]] },
  { c: [[52, 6]], red: true },
  { c: [[60, 10], [60, 11], [61, 11]] },
];

const css = (o: Record<string, string | number>) => o as unknown as CSSProperties;

/* ---------- small building blocks ---------- */
function Wire({ d, at, dur = 1.4, o = 0.34 }: { d: string; at: number; dur?: number; o?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={W} strokeOpacity={0.13} style={{ animation: fade(at - 0.4, 0.8) }} />
      <path
        d={d}
        pathLength={1}
        fill="none"
        stroke={W}
        strokeDasharray="1"
        opacity={o}
        style={css({ animation: trace(at, dur), "--o": o })}
      />
    </>
  );
}

function Pulse({
  d, at, once, color = W, w = 1.4,
}: { d: string; at: number; once?: boolean; color?: string; w?: number }) {
  return (
    <path
      d={d}
      pathLength={1}
      fill="none"
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
      strokeDasharray="0.1 1.5"
      className={once ? "hb-pulse" : "hb-pulse hb-amb"}
      style={{ animation: once ? `hb-flow ${CYC}s linear ${at}s 1` : loop("hb-flow", A + at) }}
    />
  );
}

function Reticle({ x, y, at }: { x: number; y: number; at: number }) {
  return (
    <g style={{ animation: fade(at, 1.2) }} stroke={W} strokeOpacity={0.3} fill="none">
      <circle cx={x} cy={y} r={4.5} />
      <path d={`M${x - 9} ${y}H${x + 9}M${x} ${y - 9}V${y + 9}`} />
    </g>
  );
}

function Gate({
  x, label, at, node, flash,
}: { x: number; label: string; at: number; node: number; flash: number }) {
  const l = x - 52, r = x + 52, t = 478, b = 602;
  return (
    <g>
      <g style={{ animation: fade(at, 1.2) }}>
        <path
          d={`M${l + 8} ${t}H${l}V${b}H${l + 8}M${r - 8} ${t}H${r}V${b}H${r - 8}`}
          fill="none" stroke={W} strokeOpacity={0.42}
        />
        <text className="hb-detail" x={l} y={464} fill={MUTED} fillOpacity={0.85}
          fontFamily={MONO} fontSize={10} letterSpacing={1.8}>{label}</text>
      </g>
      <circle className="hb-o" cx={x} cy={SPINE_Y} r={3.5} fill={BG} stroke={W} strokeOpacity={0.85}
        style={{ animation: pop(node) }} />
      <circle className="hb-amb hb-flash" cx={x} cy={SPINE_Y} r={2} fill="#fff"
        style={{ animation: loop("hb-flash", A + flash) }} />
    </g>
  );
}

/* ---------- component ---------- */
export default function HeroBackground({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `${uid}-${n}`;
  const ref = (n: string) => `url(#${id(n)})`;

  // Pause all animation while the hero is off-screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => {
      el.dataset.paused = e.isIntersecting ? "false" : "true";
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const frag = useMemo(() => {
    const dotsA = FRAG_Y.map((y) => bez(y, 0.3));
    const dotsB = FRAG_Y.map((y) => bez(y, 0.65));
    let mesh = `M${dotsA[0][0]} ${dotsA[0][1]}`;
    dotsA.slice(1).forEach(([x, y]) => (mesh += `L${x} ${y}`));
    dotsA.forEach(([x, y], i) => {
      if (dotsB[i + 1]) mesh += `M${x} ${y}L${dotsB[i + 1][0]} ${dotsB[i + 1][1]}`;
    });
    return { dotsA, dotsB, mesh };
  }, []);

  const SEGS: [number, number, number][] = [
    [1060, 1076, 0.29],
    [1088, 1112, 0.97],
    [1124, 1142, 1.84],
  ]; // x1, x2, beam arrival (s after sweep start)
  const BEAM_INTRO = 3.4;
  const BEAM_AMB = 2.0;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={`hb-root pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}
      style={{ background: BG }}
      data-paused="false"
    >
      <style>{`
        .hb-root{--ease:cubic-bezier(.4,0,.2,1)}
        .hb-svg{position:absolute;inset:0;width:100%;height:100%;display:block}
        .hb-o{transform-box:fill-box;transform-origin:center}
        .hb-pulse,.hb-beam,.hb-ring,.hb-flash{opacity:0}
        .hb-vig{position:absolute;inset:0;background:
          linear-gradient(90deg,#0A0A0C 0%,rgba(10,10,12,.92) 22%,rgba(10,10,12,.55) 40%,rgba(10,10,12,0) 62%),
          linear-gradient(180deg,rgba(10,10,12,.6) 0%,rgba(10,10,12,0) 18%,rgba(10,10,12,0) 80%,rgba(10,10,12,.5) 100%)}
        @keyframes hb-fade{from{opacity:0}}
        @keyframes hb-pop{from{opacity:0;transform:scale(.4)}}
        @keyframes hb-trace{0%{stroke-dashoffset:1;opacity:.95}60%{stroke-dashoffset:0;opacity:.95}100%{stroke-dashoffset:0;opacity:var(--o,.3)}}
        @keyframes hb-flow{0%{stroke-dashoffset:.1;opacity:0}3%{opacity:1}13%{opacity:1}16%,100%{stroke-dashoffset:-1;opacity:0}}
        @keyframes hb-sweep{0%{transform:translateX(0);opacity:0}3%{opacity:1}15%{opacity:1}18%,100%{transform:translateX(104px);opacity:0}}
        @keyframes hb-flash{0%{opacity:0}4%{opacity:1}12%{opacity:.8}24%,100%{opacity:0}}
        @keyframes hb-ring{0%{opacity:.9;transform:scale(1)}10%{opacity:0;transform:scale(3.2)}100%{opacity:0;transform:scale(3.2)}}
        @keyframes hb-blink{0%,100%{opacity:.55}10%,22%{opacity:1}34%{opacity:.55}}
        @keyframes hb-breathe{0%,100%{opacity:1}50%{opacity:.7}}
        @media (max-width:767px){
          .hb-svg{inset:auto;right:-40px;bottom:0;width:960px;height:auto;aspect-ratio:2000/900}
          .hb-detail{display:none}
          .hb-amb{animation:none!important}
          .hb-vig{background:linear-gradient(180deg,#0A0A0C 0%,rgba(10,10,12,.8) 42%,rgba(10,10,12,.15) 100%)}
        }
        @media (prefers-reduced-motion:reduce){
          .hb-root *{animation:none!important}
        }
        .hb-root[data-paused="true"] *{animation-play-state:paused!important}
      `}</style>

      <svg className="hb-svg" viewBox="0 0 2000 900" preserveAspectRatio="xMaxYMax slice"
        fill="none" strokeWidth={1} shapeRendering="geometricPrecision" focusable="false">
        <defs>
          <pattern id={id("dots")} width="32" height="32" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".7" fill={W} fillOpacity=".08" />
          </pattern>
          <pattern id={id("cross")} width="160" height="160" patternUnits="userSpaceOnUse">
            <path d="M75 80H85M80 75V85" stroke={W} strokeOpacity=".1" />
          </pattern>
          <pattern id={id("tick")} width="8" height="12" patternUnits="userSpaceOnUse">
            <path d="M.5 0V5" stroke={W} strokeOpacity=".22" />
          </pattern>
          <pattern id={id("tall")} width="80" height="14" patternUnits="userSpaceOnUse">
            <path d="M.5 0V11" stroke={W} strokeOpacity=".35" />
          </pattern>
          <linearGradient id={id("g1")} gradientUnits="userSpaceOnUse" x1="880" y1="0" x2="1280" y2="0">
            <stop offset="0" stopColor="#000" /><stop offset="1" stopColor="#fff" />
          </linearGradient>
          <linearGradient id={id("g2")} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0">
            <stop offset="0" stopColor="#2a2a2a" /><stop offset="1" stopColor="#fff" />
          </linearGradient>
          <linearGradient id={id("trail")} gradientUnits="userSpaceOnUse" x1="1020" y1="0" x2="1048" y2="0">
            <stop offset="0" stopColor={W} stopOpacity="0" /><stop offset="1" stopColor={W} stopOpacity=".1" />
          </linearGradient>
          <mask id={id("m1")} maskUnits="userSpaceOnUse" x="0" y="0" width="2000" height="900">
            <rect width="2000" height="900" fill={ref("g1")} />
          </mask>
          <mask id={id("m2")} maskUnits="userSpaceOnUse" x="0" y="0" width="2000" height="900">
            <rect width="2000" height="900" fill={ref("g2")} />
          </mask>
        </defs>

        {/* ===== technical canvas ===== */}
        <g mask={ref("m2")}>
          <rect width="2000" height="900" fill={ref("dots")} />
          <rect width="2000" height="900" fill={ref("cross")} />

          {CLUSTERS.map((cl, i) => (
            <g key={i} className="hb-detail" style={{ animation: fade(1 + i * 0.5, 2) }}>
              <g className="hb-amb" style={{ animation: loop("hb-breathe", -i * 3, "ease-in-out") }}>
                {cl.c.map(([c, r]) => (
                  <rect key={`${c}-${r}`} x={c * CELL} y={r * CELL} width={CELL} height={CELL}
                    stroke={cl.red ? RED : W} strokeOpacity={cl.red ? 0.32 : 0.2} />
                ))}
              </g>
            </g>
          ))}

          {/* ruler */}
          <g className="hb-detail" style={{ animation: fade(2.2, 1.6) }}>
            <rect x="896" y="860" width="1104" height="12" fill={ref("tick")} />
            <rect x="880" y="860" width="1120" height="14" fill={ref("tall")} />
            <path d="M900 886H1990" stroke={W} strokeOpacity=".12" strokeDasharray="1 5" />
          </g>

          {/* registration marks */}
          {[[1950, 36], [1950, 864], [1180, 36]].map(([x, y], i) => (
            <g key={i} className="hb-detail" style={{ animation: fade(0.6 + i * 0.3, 1.4) }}
              stroke={W} strokeOpacity=".35">
              <path d={`M${x - 7} ${y}H${x + 7}M${x} ${y - 7}V${y + 7}`} />
              <path d={`M${x - 7} ${y + 12}H${x + 7}`} strokeDasharray="2 2" strokeOpacity=".2" />
            </g>
          ))}
        </g>

        {/* ===== verification diagram ===== */}
        <g mask={ref("m1")}>
          <g transform="translate(110 0)">
            {/* guides, arcs, dimension line */}
            <g style={{ animation: fade(2, 1.6) }}>
              {[1100, 1310, 1510].map((x) => (
                <path key={x} d={`M${x} 0V900`} stroke={W} strokeOpacity=".08" strokeDasharray="2 6" />
              ))}
              <g className="hb-detail">
                <circle cx="1640" cy="540" r="330" stroke={W} strokeOpacity=".16" strokeLinecap="round" strokeDasharray="0.1 7" />
                <circle cx="1640" cy="540" r="480" stroke={W} strokeOpacity=".09" strokeLinecap="round" strokeDasharray="0.1 9" />
                <path d="M1010 722H1752M1010 716V728M1100 719V725M1310 719V725M1510 719V725M1752 716V728"
                  stroke={W} strokeOpacity=".14" />
                {[["REQUEST", 1010, "start"], ["VERIFICATION", 1310, "middle"], ["BRIEF", 1752, "end"]].map(([t, x, a]) => (
                  <text key={t as string} x={x as number} y={744} textAnchor={a as "start"} fill={MUTED}
                    fillOpacity=".55" fontFamily={MONO} fontSize="9" letterSpacing="2">{t}</text>
                ))}
              </g>
            </g>
            {[1100, 1310, 1510].map((x, i) => <Reticle key={x} x={x} y={120} at={1.6 + i * 0.3} />)}

            {/* Stage 1: incoming request */}
            {FRAG_Y.map((y, i) => (
              <g key={y} className={FRAG_DETAIL.has(i) ? "hb-detail" : undefined}>
                <path d={fragPath(y)} pathLength={1} stroke={W} strokeOpacity=".32"
                  strokeDasharray={FRAG_DASH[i]} style={{ animation: fade(0.4 + i * 0.15, 1.6) }} />
                <g style={{ animation: fade(0.9 + i * 0.12, 1.2) }}>
                  <circle cx="790" cy={y} r="1.4" fill={MUTED} fillOpacity=".6" />
                  <circle cx={frag.dotsA[i][0]} cy={frag.dotsA[i][1]} r="1.7" fill={W} fillOpacity=".55" />
                  <circle cx={frag.dotsB[i][0]} cy={frag.dotsB[i][1]} r="1.2" fill={MUTED} fillOpacity=".5" />
                </g>
              </g>
            ))}
            <path d={frag.mesh} pathLength={1} stroke={W} strokeDasharray="1" opacity=".14"
              style={css({ animation: trace(2.0, 1.8), "--o": 0.14 })} />
            <g className="hb-o" style={{ animation: pop(2.6) }}>
              <circle cx="1010" cy="540" r="3" fill={BG} stroke={W} strokeOpacity=".7" />
              <circle cx="1010" cy="540" r="8" stroke={W} strokeOpacity=".2" />
            </g>

            {/* Stage 2 and 3 wiring */}
            <g className="hb-amb" style={{ animation: loop("hb-breathe", 0, "ease-in-out") }}>
              <Wire d={SPINE1} at={2.8} dur={1.8} o={0.4} />
              <Wire d={BR_B} at={5.2} o={0.34} />
              <Wire d={BR_A} at={5.35} o={0.3} />
              <Wire d={BR_C} at={5.5} o={0.3} />
              <Wire d={SPINE2} at={6.9} dur={1.2} o={0.4} />
              <Wire d={OUT_CONF} at={8.2} o={0.5} />
              <Wire d={OUT_UNCL} at={8.9} o={0.42} />
              <Wire d={OUT_MISS} at={9.6} o={0.36} />
              <path d="M1680 616H1704" stroke={W} strokeOpacity=".35" strokeDasharray="2 3"
                style={{ animation: fade(10.3, 0.8) }} />
            </g>

            {/* Gate 01: evidence verification */}
            <Gate x={1100} label="01  EVIDENCE" at={3.0} node={3.2} flash={2.3} />
            {SEGS.map(([x1, x2, t], i) => (
              <g key={i}>
                <path d={`M${x1} 540H${x2}M${x1} 536V544M${x2} 536V544`} stroke={W} strokeOpacity=".7" strokeWidth="1.4"
                  style={{ animation: fade(BEAM_INTRO + t + 0.1, 0.6) }} />
                <path className="hb-amb hb-flash" d={`M${x1} 540H${x2}`} stroke="#fff" strokeWidth="2"
                  style={{ animation: loop("hb-flash", A + BEAM_AMB + t) }} />
              </g>
            ))}
            {[BEAM_INTRO, A + BEAM_AMB].map((d, i) => (
              <g key={i} className={i ? "hb-beam hb-amb" : "hb-beam"}
                style={{ animation: i ? loop("hb-sweep", d) : `hb-sweep ${CYC}s linear ${d}s 1` }}>
                <rect x="1020" y="488" width="28" height="104" fill={ref("trail")} />
                <path d="M1048 486V594" stroke="#fff" strokeOpacity=".85" />
              </g>
            ))}
            <rect className="hb-o" x="1187" y="537" width="6" height="6" stroke={GREEN} strokeOpacity=".85"
              style={{ animation: pop(5.8) }} />

            {/* Gate 02: interpretation check */}
            <Gate x={1310} label="02  INTERPRETATION" at={4.7} node={5.0} flash={4.8} />
            <g>
              <g className="hb-o" style={{ animation: pop(6.0) }}>
                <circle cx="1310" cy="584" r="3" fill={RED} />
                <circle cx="1310" cy="584" r="7" stroke={RED} strokeOpacity=".55" />
              </g>
              <circle className="hb-o hb-ring" cx="1310" cy="584" r="7" stroke={RED}
                style={{ animation: `hb-ring ${CYC}s ease-out 6.3s 1` }} />
              <circle className="hb-o hb-ring hb-amb" cx="1310" cy="584" r="7" stroke={RED}
                style={{ animation: loop("hb-ring", A + 5.3, "ease-out") }} />
              <text className="hb-detail" x="1310" y="603" textAnchor="middle" fill={RED} fillOpacity=".75"
                fontFamily={MONO} fontSize="8" letterSpacing="1.6" style={{ animation: fade(6.3, 1) }}>REVIEW</text>
            </g>

            {/* Gate 03: gap checker */}
            <Gate x={1510} label="03  GAPS" at={6.8} node={6.9} flash={7.1} />
            {GAPS.map((g, i) => {
              const edge = g.y > 540 ? g.y - 6 : g.y + 6;
              return (
                <g key={i} className={g.detail ? "hb-detail" : undefined}>
                  <path d={`M${g.x} 540V${edge}`} stroke={W} strokeOpacity=".28" strokeDasharray="2 3"
                    style={{ animation: fade(7.6 + i * 0.25, 0.8) }} />
                  <g className="hb-o" style={{ animation: pop(7.4 + i * 0.25) }}>
                    <g className="hb-amb" opacity=".55" style={{ animation: loop("hb-blink", A + 7.2 + i * 1.7, "ease-in-out") }}>
                      {g.k === "c" ? (
                        <circle cx={g.x} cy={g.y} r="6" stroke={W} strokeOpacity=".8" strokeDasharray="2 2" />
                      ) : (
                        <rect x={g.x - 12} y={g.y - 6} width="24" height="12" stroke={W} strokeOpacity=".8" strokeDasharray="3 2" />
                      )}
                    </g>
                  </g>
                </g>
              );
            })}

            {/* Stage 3: structured output */}
            <g style={{ animation: fade(8.0, 1.4) }}>
              <rect x="1752" y="402" width="190" height="282" stroke={W} strokeOpacity=".18" />
              <path d="M1745 402H1759M1752 395V409M1745 684H1759M1752 677V691" stroke={W} strokeOpacity=".45" />
              <text className="hb-detail" x="1776" y="392" fill={MUTED} fillOpacity=".6" fontFamily={MONO}
                fontSize="9" letterSpacing="2">PROJECT BRIEF</text>
            </g>
            <g style={{ animation: fade(9.0, 1.6) }}>
              <path d="M1776 426H1836" stroke={W} strokeOpacity=".5" />
              <path d="M1776 438H1816" stroke={W} strokeOpacity=".2" />
              <path d="M1752 470H1890" stroke={W} strokeOpacity=".7" strokeWidth="1.5" />
              <path d="M1776 482H1850" stroke={W} strokeOpacity=".22" />
              <path d="M1752 540H1868" stroke={W} strokeOpacity=".45" strokeWidth="1.5" />
              <rect x="1876" y="537" width="6" height="6" stroke={RED} strokeOpacity=".75" />
              <path d="M1776 552H1830" stroke={W} strokeOpacity=".2" />
              <rect x="1776" y="606" width="112" height="20" stroke={W} strokeOpacity=".3" strokeDasharray="3 3" />
              <path d="M1776 650H1860M1776 662H1830" stroke={W} strokeOpacity=".1" />
            </g>

            {/* endpoints */}
            <g className="hb-o" style={{ animation: pop(9.4) }}>
              <circle cx="1752" cy="470" r="4" fill={BG} stroke={W} strokeOpacity=".9" />
              <circle cx="1752" cy="470" r="1.5" fill={GREEN} />
            </g>
            <g className="hb-o" style={{ animation: pop(9.2) }}>
              <path d="M1676 534L1682 540L1676 546L1670 540Z" fill={BG} stroke={RED} strokeOpacity=".85" />
              <path d="M1676 520V528" stroke={RED} strokeOpacity=".55" />
              <text className="hb-detail" x="1676" y="514" textAnchor="middle" fill={RED} fillOpacity=".7"
                fontFamily={MONO} fontSize="8" letterSpacing="1.6">REVIEW</text>
            </g>
            <g className="hb-o" style={{ animation: pop(10.1) }}>
              <circle cx="1752" cy="540" r="4" fill={BG} stroke={W} strokeOpacity=".9" />
            </g>
            <g className="hb-o" style={{ animation: pop(10.8) }}>
              <circle cx="1716" cy="616" r="11" fill={BG} stroke={AMBER} strokeOpacity=".7" />
              <text x="1716" y="620" textAnchor="middle" fill={AMBER} fillOpacity=".85" fontFamily={MONO} fontSize="12">?</text>
            </g>

            {/* intro: restrained pulse across the final structure */}
            <Pulse once at={10.6} d={`${OUT_CONF.replace("H1752", "H1890")}`} />
            <Pulse once at={10.9} d="M1620 540H1868" />
            <Pulse once at={11.4} d="M1752 402V684" w={1.2} />

            {/* ambient loop: signal passes through the system */}
            {[2, 4, 6].map((i, k) => <Pulse key={i} d={fragPath(FRAG_Y[i])} at={k * 0.4} />)}
            <Pulse d={SPINE1} at={1.6} />
            <Pulse d={BR_B} at={3.8} />
            <Pulse d={BR_A} at={4.0} />
            <Pulse d={BR_C} at={4.2} color={RED} w={1.2} />
            <Pulse d={SPINE2} at={6.0} />
            <Pulse d={OUT_CONF.replace("H1752", "H1890")} at={7.0} />
            <Pulse d="M1620 540H1868" at={7.4} />
            <Pulse d={OUT_MISS} at={7.8} />
            <Pulse d="M1752 402V684" at={9.0} w={1.2} />
          </g>
        </g>
      </svg>

      <div className="hb-vig" />
    </div>
  );
}
