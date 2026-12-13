// Scene builder copied unchanged from hero-background.html.
      /* Design tokens */
      const BG = '#0A0A0C';
      const W = '#EDEDF0';
      const MUTED = '#8A8A93';
      const RED = '#FF4233';
      const GREEN = '#7FA88C';
      const AMBER = '#C9A45C';
      const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

      /* Timing */
      const CYC = 14;
      const A = 12.5;
      const fade = (delay, duration = 1.2) => `hb-fade ${duration}s ease-out ${delay}s backwards`;
      const trace = (delay, duration = 1.4) => `hb-trace ${duration}s cubic-bezier(.4,0,.2,1) ${delay}s both`;
      const pop = (delay) => `hb-pop .9s cubic-bezier(.2,.8,.2,1) ${delay}s backwards`;
      const loop = (name, delay, timing = 'linear') => `${name} ${CYC}s ${timing} ${delay}s infinite`;

      /* Geometry */
      const SPINE_Y = 540;
      const FRAG_Y = [440, 474, 504, 540, 576, 606, 640, 672];
      const FRAG_DETAIL = new Set([1, 5, 7]);
      const FRAG_DASH = [
        '0.16 0.03 0.05 0.03 0.22 0.05',
        '0.07 0.03 0.2 0.04 0.09 0.03 0.03 0.05',
        '0.3 0.04 0.06 0.03',
        '0.12 0.04 0.12 0.04 0.18 0.03 0.04 0.04',
        '0.05 0.03 0.25 0.05 0.1 0.03',
        '0.2 0.03 0.03 0.03 0.14 0.05 0.08 0.03',
        '0.1 0.03 0.28 0.04',
        '0.14 0.04 0.06 0.03 0.2 0.04'
      ];
      const fragPath = y => `M790 ${y}C900 ${y} 920 ${SPINE_Y} 1010 ${SPINE_Y}`;
      const bez = (y, t) => {
        const u = 1 - t;
        const a = u * u * u;
        const b = 3 * u * u * t;
        const c = 3 * u * t * t;
        const d = t * t * t;
        return [790 * a + 900 * b + 920 * c + 1010 * d, y * (a + b) + SPINE_Y * (c + d)];
      };

      const SPINE1 = 'M1010 540H1230';
      const BR_A = 'M1230 540C1262 540 1262 496 1294 496H1326C1358 496 1358 540 1390 540';
      const BR_B = 'M1230 540H1390';
      const BR_C = 'M1230 540C1262 540 1262 584 1294 584H1326C1358 584 1358 540 1390 540';
      const SPINE2 = 'M1390 540H1620';
      const OUT_CONF = 'M1620 540C1650 540 1650 470 1690 470H1752';
      const OUT_UNCL = 'M1620 540H1752';
      const OUT_MISS = 'M1620 540C1650 540 1650 616 1680 616';
      const GAPS = [
        { x: 1480, y: 494, k: 'c', detail: false },
        { x: 1526, y: 486, k: 'r', detail: true },
        { x: 1540, y: 590, k: 'c', detail: false },
        { x: 1490, y: 592, k: 'r', detail: true }
      ];
      const CELL = 32;
      const CLUSTERS = [
        { c: [[48, 2], [49, 2], [49, 3], [50, 3]] },
        { c: [[38, 1], [39, 1], [39, 2]] },
        { c: [[56, 23], [57, 23], [57, 24]] },
        { c: [[44, 25], [45, 25], [46, 25]] },
        { c: [[52, 6]], red: true },
        { c: [[60, 10], [60, 11], [61, 11]] }
      ];
      const SEGS = [[1060, 1076, 0.29], [1088, 1112, 0.97], [1124, 1142, 1.84]];
      const BEAM_INTRO = 3.4;
      const BEAM_AMB = 2.0;

      const path = (d, attrs = '', style = '') => `<path d="${d}" ${attrs}${style ? ` style="${style}"` : ''}/>`;
      const circle = (x, y, r, attrs = '', style = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${attrs}${style ? ` style="${style}"` : ''}/>`;
      const rect = (x, y, width, height, attrs = '', style = '') => `<rect x="${x}" y="${y}" width="${width}" height="${height}" ${attrs}${style ? ` style="${style}"` : ''}/>`;
      const text = (x, y, value, attrs = '', style = '') => `<text x="${x}" y="${y}" ${attrs}${style ? ` style="${style}"` : ''}>${value}</text>`;

      function Wire(d, at, duration = 1.4, opacity = 0.34) {
        return [
          path(d, `fill="none" stroke="${W}" stroke-opacity="0.13"`, `animation:${fade(at - 0.4, 0.8)}`),
          path(d, `pathLength="1" fill="none" stroke="${W}" stroke-dasharray="1" opacity="${opacity}"`, `animation:${trace(at, duration)};--o:${opacity}`)
        ].join('');
      }

      function Pulse(d, at, once = false, color = W, width = 1.4) {
        const animation = once ? `hb-flow ${CYC}s linear ${at}s 1` : loop('hb-flow', A + at);
        return path(d,
          `pathLength="1" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="0.1 1.5" class="${once ? 'hb-pulse' : 'hb-pulse hb-amb'}"`,
          `animation:${animation}`);
      }

      function Reticle(x, y, at) {
        return `<g style="animation:${fade(at, 1.2)}" stroke="${W}" stroke-opacity="0.3" fill="none">
          ${circle(x, y, 4.5)}
          ${path(`M${x - 9} ${y}H${x + 9}M${x} ${y - 9}V${y + 9}`)}
        </g>`;
      }

      function Gate(x, label, at, node, flash) {
        const l = x - 52, r = x + 52, top = 478, bottom = 602;
        return `<g>
          <g style="animation:${fade(at, 1.2)}">
            ${path(`M${l + 8} ${top}H${l}V${bottom}H${l + 8}M${r - 8} ${top}H${r}V${bottom}H${r - 8}`, `fill="none" stroke="${W}" stroke-opacity="0.42"`)}
            ${text(l, 464, label, `class="hb-detail" fill="${MUTED}" fill-opacity="0.85" font-family="${MONO}" font-size="10" letter-spacing="1.8"`)}
          </g>
          ${circle(x, SPINE_Y, 3.5, `class="hb-o" fill="${BG}" stroke="${W}" stroke-opacity="0.85"`, `animation:${pop(node)}`)}
          ${circle(x, SPINE_Y, 2, `class="hb-amb hb-flash" fill="#fff"`, `animation:${loop('hb-flash', A + flash)}`)}
        </g>`;
      }

      function buildTechnicalCanvas() {
        const clusters = CLUSTERS.map((cluster, i) => {
          const cells = cluster.c.map(([col, row]) => rect(col * CELL, row * CELL, CELL, CELL,
            `stroke="${cluster.red ? RED : W}" stroke-opacity="${cluster.red ? 0.32 : 0.2}"`)).join('');
          return `<g class="hb-detail" style="animation:${fade(1 + i * 0.5, 2)}">
            <g class="hb-amb" style="animation:${loop('hb-breathe', -i * 3, 'ease-in-out')}">${cells}</g>
          </g>`;
        }).join('');

        const registrationMarks = [[1950, 36], [1950, 864], [1180, 36]].map(([x, y], i) =>
          `<g class="hb-detail" style="animation:${fade(0.6 + i * 0.3, 1.4)}" stroke="${W}" stroke-opacity="0.35">
            ${path(`M${x - 7} ${y}H${x + 7}M${x} ${y - 7}V${y + 7}`)}
            ${path(`M${x - 7} ${y + 12}H${x + 7}`, 'stroke-dasharray="2 2" stroke-opacity="0.2"')}
          </g>`).join('');

        return `<g mask="url(#hb-m2)">
          ${rect(0, 0, 2000, 900, 'fill="url(#hb-dots)"')}
          ${rect(0, 0, 2000, 900, 'fill="url(#hb-cross)"')}
          ${clusters}
          <g class="hb-detail" style="animation:${fade(2.2, 1.6)}">
            ${rect(896, 860, 1104, 12, 'fill="url(#hb-tick)"')}
            ${rect(880, 860, 1120, 14, 'fill="url(#hb-tall)"')}
            ${path('M900 886H1990', `stroke="${W}" stroke-opacity="0.12" stroke-dasharray="1 5"`)}
          </g>
          ${registrationMarks}
        </g>`;
      }

      function buildVerificationDiagram() {
        const guides = [1100, 1310, 1510].map(x => path(`M${x} 0V900`, `stroke="${W}" stroke-opacity="0.08" stroke-dasharray="2 6"`)).join('');
        const labels = [
          ['REQUEST', 1010, 'start'],
          ['VERIFICATION', 1310, 'middle'],
          ['BRIEF', 1752, 'end']
        ].map(([label, x, anchor]) => text(x, 744, label,
          `text-anchor="${anchor}" fill="${MUTED}" fill-opacity="0.55" font-family="${MONO}" font-size="9" letter-spacing="2"`)).join('');

        const fragmentLines = FRAG_Y.map((y, i) => {
          const pointsA = bez(y, 0.3);
          const pointsB = bez(y, 0.65);
          return `<g${FRAG_DETAIL.has(i) ? ' class="hb-detail"' : ''}>
            ${path(fragPath(y), `pathLength="1" stroke="${W}" stroke-opacity="0.32" stroke-dasharray="${FRAG_DASH[i]}"`, `animation:${fade(0.4 + i * 0.15, 1.6)}`)}
            <g style="animation:${fade(0.9 + i * 0.12, 1.2)}">
              ${circle(790, y, 1.4, `fill="${MUTED}" fill-opacity="0.6"`)}
              ${circle(pointsA[0], pointsA[1], 1.7, `fill="${W}" fill-opacity="0.55"`)}
              ${circle(pointsB[0], pointsB[1], 1.2, `fill="${MUTED}" fill-opacity="0.5"`)}
            </g>
          </g>`;
        }).join('');

        let mesh = `M${bez(FRAG_Y[0], 0.3)[0]} ${bez(FRAG_Y[0], 0.3)[1]}`;
        const dotsA = FRAG_Y.map(y => bez(y, 0.3));
        const dotsB = FRAG_Y.map(y => bez(y, 0.65));
        dotsA.slice(1).forEach(([x, y]) => { mesh += `L${x} ${y}`; });
        dotsA.forEach(([x, y], i) => {
          if (dotsB[i + 1]) mesh += `M${x} ${y}L${dotsB[i + 1][0]} ${dotsB[i + 1][1]}`;
        });

        const wiring = [
          Wire(SPINE1, 2.8, 1.8, 0.4),
          Wire(BR_B, 5.2, 1.4, 0.34),
          Wire(BR_A, 5.35, 1.4, 0.3),
          Wire(BR_C, 5.5, 1.4, 0.3),
          Wire(SPINE2, 6.9, 1.2, 0.4),
          Wire(OUT_CONF, 8.2, 1.4, 0.5),
          Wire(OUT_UNCL, 8.9, 1.4, 0.42),
          Wire(OUT_MISS, 9.6, 1.4, 0.36),
          path('M1680 616H1704', `stroke="${W}" stroke-opacity="0.35" stroke-dasharray="2 3"`, `animation:${fade(10.3, 0.8)}`)
        ].join('');

        const beamSegments = SEGS.map(([x1, x2, arrival]) => `<g>
          ${path(`M${x1} 540H${x2}M${x1} 536V544M${x2} 536V544`, `stroke="${W}" stroke-opacity="0.7" stroke-width="1.4"`, `animation:${fade(BEAM_INTRO + arrival + 0.1, 0.6)}`)}
          ${path(`M${x1} 540H${x2}`, `class="hb-amb hb-flash" stroke="#fff" stroke-width="2"`, `animation:${loop('hb-flash', A + BEAM_AMB + arrival)}`)}
        </g>`).join('');

        const beams = [BEAM_INTRO, A + BEAM_AMB].map((delay, i) => {
          const animation = i ? loop('hb-sweep', delay) : `hb-sweep ${CYC}s linear ${delay}s 1`;
          return `<g class="${i ? 'hb-beam hb-amb' : 'hb-beam'}" style="animation:${animation}">
            ${rect(1020, 488, 28, 104, 'fill="url(#hb-trail)"')}
            ${path('M1048 486V594', 'stroke="#fff" stroke-opacity="0.85"')}
          </g>`;
        }).join('');

        const gaps = GAPS.map((gap, i) => {
          const edge = gap.y > 540 ? gap.y - 6 : gap.y + 6;
          const marker = gap.k === 'c'
            ? circle(gap.x, gap.y, 6, `stroke="${W}" stroke-opacity="0.8" stroke-dasharray="2 2"`)
            : rect(gap.x - 12, gap.y - 6, 24, 12, `stroke="${W}" stroke-opacity="0.8" stroke-dasharray="3 2"`);
          return `<g${gap.detail ? ' class="hb-detail"' : ''}>
            ${path(`M${gap.x} 540V${edge}`, `stroke="${W}" stroke-opacity="0.28" stroke-dasharray="2 3"`, `animation:${fade(7.6 + i * 0.25, 0.8)}`)}
            <g class="hb-o" style="animation:${pop(7.4 + i * 0.25)}">
              <g class="hb-amb" opacity="0.55" style="animation:${loop('hb-blink', A + 7.2 + i * 1.7, 'ease-in-out')}">${marker}</g>
            </g>
          </g>`;
        }).join('');

        const pulses = [
          Pulse(`${OUT_CONF.replace('H1752', 'H1890')}`, 10.6, true),
          Pulse('M1620 540H1868', 10.9, true),
          Pulse('M1752 402V684', 11.4, true, W, 1.2),
          ...[2, 4, 6].map((index, k) => Pulse(fragPath(FRAG_Y[index]), k * 0.4)),
          Pulse(SPINE1, 1.6),
          Pulse(BR_B, 3.8),
          Pulse(BR_A, 4.0),
          Pulse(BR_C, 4.2, false, RED, 1.2),
          Pulse(SPINE2, 6.0),
          Pulse(OUT_CONF.replace('H1752', 'H1890'), 7.0),
          Pulse('M1620 540H1868', 7.4),
          Pulse(OUT_MISS, 7.8),
          Pulse('M1752 402V684', 9.0, false, W, 1.2)
        ].join('');

        return `<g mask="url(#hb-m1)">
          <g transform="translate(110 0)">
            <g style="animation:${fade(2, 1.6)}">
              ${guides}
              <g class="hb-detail">
                ${circle(1640, 540, 330, `stroke="${W}" stroke-opacity="0.16" stroke-linecap="round" stroke-dasharray="0.1 7"`)}
                ${circle(1640, 540, 480, `stroke="${W}" stroke-opacity="0.09" stroke-linecap="round" stroke-dasharray="0.1 9"`)}
                ${path('M1010 722H1752M1010 716V728M1100 719V725M1310 719V725M1510 719V725M1752 716V728', `stroke="${W}" stroke-opacity="0.14"`)}
                ${labels}
              </g>
            </g>
            ${[1100, 1310, 1510].map((x, i) => Reticle(x, 120, 1.6 + i * 0.3)).join('')}

            <!-- Stage 1: incoming request -->
            ${fragmentLines}
            ${path(mesh, `pathLength="1" stroke="${W}" stroke-dasharray="1" opacity="0.14"`, `animation:${trace(2, 1.8)};--o:0.14`)}
            <g class="hb-o" style="animation:${pop(2.6)}">
              ${circle(1010, 540, 3, `fill="${BG}" stroke="${W}" stroke-opacity="0.7"`)}
              ${circle(1010, 540, 8, `stroke="${W}" stroke-opacity="0.2"`)}
            </g>

            <!-- Stage 2 and 3 wiring -->
            <g class="hb-amb" style="animation:${loop('hb-breathe', 0, 'ease-in-out')}">${wiring}</g>

            <!-- Gate 01: evidence verification -->
            ${Gate(1100, '01  EVIDENCE', 3.0, 3.2, 2.3)}
            ${beamSegments}
            ${beams}
            ${rect(1187, 537, 6, 6, `class="hb-o" stroke="${GREEN}" stroke-opacity="0.85"`, `animation:${pop(5.8)}`)}

            <!-- Gate 02: interpretation check -->
            ${Gate(1310, '02  INTERPRETATION', 4.7, 5.0, 4.8)}
            <g>
              <g class="hb-o" style="animation:${pop(6.0)}">
                ${circle(1310, 584, 3, `fill="${RED}"`)}
                ${circle(1310, 584, 7, `stroke="${RED}" stroke-opacity="0.55"`)}
              </g>
              ${circle(1310, 584, 7, `class="hb-o hb-ring" stroke="${RED}"`, `animation:hb-ring ${CYC}s ease-out 6.3s 1`)}
              ${circle(1310, 584, 7, `class="hb-o hb-ring hb-amb" stroke="${RED}"`, `animation:${loop('hb-ring', A + 5.3, 'ease-out')}`)}
              ${text(1310, 603, 'REVIEW', `class="hb-detail" text-anchor="middle" fill="${RED}" fill-opacity="0.75" font-family="${MONO}" font-size="8" letter-spacing="1.6"`, `animation:${fade(6.3, 1)}`)}
            </g>

            <!-- Gate 03: gap checker -->
            ${Gate(1510, '03  GAPS', 6.8, 6.9, 7.1)}
            ${gaps}

            <!-- Stage 3: structured output -->
            <g style="animation:${fade(8.0, 1.4)}">
              ${rect(1752, 402, 190, 282, `stroke="${W}" stroke-opacity="0.18"`)}
              ${path('M1745 402H1759M1752 395V409M1745 684H1759M1752 677V691', `stroke="${W}" stroke-opacity="0.45"`)}
              ${text(1776, 392, 'PROJECT BRIEF', `class="hb-detail" fill="${MUTED}" fill-opacity="0.6" font-family="${MONO}" font-size="9" letter-spacing="2"`)}
            </g>
            <g style="animation:${fade(9.0, 1.6)}">
              ${path('M1776 426H1836', `stroke="${W}" stroke-opacity="0.5"`)}
              ${path('M1776 438H1816', `stroke="${W}" stroke-opacity="0.2"`)}
              ${path('M1752 470H1890', `stroke="${W}" stroke-opacity="0.7" stroke-width="1.5"`)}
              ${path('M1776 482H1850', `stroke="${W}" stroke-opacity="0.22"`)}
              ${path('M1752 540H1868', `stroke="${W}" stroke-opacity="0.45" stroke-width="1.5"`)}
              ${rect(1876, 537, 6, 6, `stroke="${RED}" stroke-opacity="0.75"`)}
              ${path('M1776 552H1830', `stroke="${W}" stroke-opacity="0.2"`)}
              ${rect(1776, 606, 112, 20, `stroke="${W}" stroke-opacity="0.3" stroke-dasharray="3 3"`)}
              ${path('M1776 650H1860M1776 662H1830', `stroke="${W}" stroke-opacity="0.1"`)}
            </g>

            <!-- Endpoints -->
            <g class="hb-o" style="animation:${pop(9.4)}">
              ${circle(1752, 470, 4, `fill="${BG}" stroke="${W}" stroke-opacity="0.9"`)}
              ${circle(1752, 470, 1.5, `fill="${GREEN}"`)}
            </g>
            <g class="hb-o" style="animation:${pop(9.2)}">
              ${path('M1676 534L1682 540L1676 546L1670 540Z', `fill="${BG}" stroke="${RED}" stroke-opacity="0.85"`)}
              ${path('M1676 520V528', `stroke="${RED}" stroke-opacity="0.55"`)}
              ${text(1676, 514, 'REVIEW', `class="hb-detail" text-anchor="middle" fill="${RED}" fill-opacity="0.7" font-family="${MONO}" font-size="8" letter-spacing="1.6"`)}
            </g>
            <g class="hb-o" style="animation:${pop(10.1)}">${circle(1752, 540, 4, `fill="${BG}" stroke="${W}" stroke-opacity="0.9"`)}</g>
            <g class="hb-o" style="animation:${pop(10.8)}">
              ${circle(1716, 616, 11, `fill="${BG}" stroke="${AMBER}" stroke-opacity="0.7"`)}
              ${text(1716, 620, '?', `text-anchor="middle" fill="${AMBER}" fill-opacity="0.85" font-family="${MONO}" font-size="12"`)}
            </g>

            <!-- Intro pulses and ambient signal -->
            ${pulses}
          </g>
        </g>`;
      }

export function mountHeroScene(svg) {
      svg.innerHTML = `
        <defs>
          <pattern id="hb-dots" width="32" height="32" patternUnits="userSpaceOnUse">
            ${circle(1, 1, 0.7, `fill="${W}" fill-opacity="0.08"`)}
          </pattern>
          <pattern id="hb-cross" width="160" height="160" patternUnits="userSpaceOnUse">
            ${path('M75 80H85M80 75V85', `stroke="${W}" stroke-opacity="0.1"`)}
          </pattern>
          <pattern id="hb-tick" width="8" height="12" patternUnits="userSpaceOnUse">
            ${path('M.5 0V5', `stroke="${W}" stroke-opacity="0.22"`)}
          </pattern>
          <pattern id="hb-tall" width="80" height="14" patternUnits="userSpaceOnUse">
            ${path('M.5 0V11', `stroke="${W}" stroke-opacity="0.35"`)}
          </pattern>
          <linearGradient id="hb-g1" gradientUnits="userSpaceOnUse" x1="880" y1="0" x2="1280" y2="0">
            <stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/>
          </linearGradient>
          <linearGradient id="hb-g2" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0">
            <stop offset="0" stop-color="#2a2a2a"/><stop offset="1" stop-color="#fff"/>
          </linearGradient>
          <linearGradient id="hb-trail" gradientUnits="userSpaceOnUse" x1="1020" y1="0" x2="1048" y2="0">
            <stop offset="0" stop-color="${W}" stop-opacity="0"/><stop offset="1" stop-color="${W}" stop-opacity="0.1"/>
          </linearGradient>
          <mask id="hb-m1" maskUnits="userSpaceOnUse" x="0" y="0" width="2000" height="900">
            ${rect(0, 0, 2000, 900, 'fill="url(#hb-g1)"')}
          </mask>
          <mask id="hb-m2" maskUnits="userSpaceOnUse" x="0" y="0" width="2000" height="900">
            ${rect(0, 0, 2000, 900, 'fill="url(#hb-g2)"')}
          </mask>
        </defs>
        ${buildTechnicalCanvas()}
        ${buildVerificationDiagram()}
      `;
}
