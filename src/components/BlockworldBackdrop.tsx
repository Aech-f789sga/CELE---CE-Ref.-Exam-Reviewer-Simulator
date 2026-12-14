import React, { memo } from 'react';

/**
 * Blockworld backdrop — the voxel night scene behind the "Blockworld Voxel" theme.
 *
 * Modelled on the Opera GX "Blockified" mod (blocky panels, grass/dirt blocks,
 * a neon-lit voxel horizon), with the geometry drawn rather than photographed:
 * a scanned wallpaper would have to ship at 1920×1080 and would still go soft
 * on a 4K display, while stepped rectangles stay crisp at any size and cost a
 * few kilobytes.
 *
 * Everything is flat SVG + CSS — no canvas, no three.js, no layout work. Purely
 * decorative, so it is pointer-events:none and hidden from assistive tech.
 */

const STEP = 30; // one "block" in viewBox units
const BASE = 800; // y of the ground line the blocks are stacked up from
const W = 1440;
const H = 900;

/** Column heights in blocks — a low ridge that dips and rises, never a sine wave. */
const GROUND = [
  3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6, 5,
  5, 5, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3,
];

/** The far range: taller, darker, one block coarser so it reads as distance. */
const RIDGE = [
  6, 7, 8, 9, 9, 10, 10, 9, 8, 8, 9, 11, 12, 12, 11, 10, 9, 9, 10, 11, 10, 9, 8, 8, 7, 7, 8, 9, 10, 10, 9, 8, 7,
  7, 6, 6, 5, 5, 5, 6, 6, 6, 5, 5, 5, 5, 5, 5,
];

/**
 * Turns a column-height list into a stepped top edge — horizontal run, then a
 * vertical jump at the column boundary. That single `H … V …` pair is what
 * makes a silhouette read as blocks instead of a polygon.
 */
function steppedPath(heights: number[], step: number, base: number, bottom: number): string {
  let d = `M 0 ${base - heights[0] * step}`;
  for (let i = 1; i < heights.length; i += 1) {
    d += ` H ${i * step} V ${base - heights[i] * step}`;
  }
  d += ` H ${heights.length * step} V ${bottom} H 0 Z`;
  return d;
}

/** The grass cap: one block tall, sitting on top of each column. */
function grassCaps(heights: number[], step: number, base: number): Array<{ x: number; y: number }> {
  return heights.map((h, i) => ({ x: i * step, y: base - h * step }));
}

type CubeProps = {
  x: number;
  y: number;
  s: number;
  top: string;
  left: string;
  right: string;
  opacity?: number;
  className?: string;
  style?: React.CSSProperties;
};

/** A 2:1 isometric block — three faces, three shades, no gradients. */
const Cube: React.FC<CubeProps> = ({ x, y, s, top, left, right, opacity = 1, className, style }) => {
  const w = s;
  const h = s / 2;
  return (
    <g opacity={opacity} className={className} style={style}>
      <polygon points={`${x},${y - h} ${x + w},${y} ${x},${y + h} ${x - w},${y}`} fill={top} />
      <polygon points={`${x - w},${y} ${x},${y + h} ${x},${y + h + s} ${x - w},${y + s}`} fill={left} />
      <polygon points={`${x + w},${y} ${x},${y + h} ${x},${y + h + s} ${x + w},${y + s}`} fill={right} />
    </g>
  );
};

/** Deterministic star field — a hash, not Math.random, so it never reshuffles on re-render. */
const STARS = Array.from({ length: 90 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.6789;
  const fx = a - Math.floor(a);
  const fy = b - Math.floor(b);
  return {
    x: Math.round(fx * W),
    y: Math.round(fy * 560),
    s: fx > 0.82 ? 3 : 2,
    o: 0.25 + fy * 0.6,
    delay: (fx * 7).toFixed(2),
  };
});

const FLOATING: Array<{ x: number; y: number; s: number; o: number; delay: string; palette: [string, string, string] }> = [
  { x: 250, y: 250, s: 26, o: 0.9, delay: '0s', palette: ['#9be86a', '#5aa832', '#3f7d22'] },
  { x: 420, y: 150, s: 18, o: 0.7, delay: '-2.4s', palette: ['#8f7ad6', '#5b48a8', '#3f3079'] },
  { x: 690, y: 300, s: 22, o: 0.8, delay: '-4.1s', palette: ['#f0c65a', '#b8872c', '#8a5f1b'] },
  { x: 1000, y: 210, s: 30, o: 0.85, delay: '-1.3s', palette: ['#5fe6d8', '#2fa79c', '#1c6f68'] },
  { x: 1290, y: 330, s: 20, o: 0.75, delay: '-3.2s', palette: ['#ff6fd8', '#b93a97', '#8a2470'] },
];

const TREE = { trunkW: 30, trunkH: 120, canopy: 150 };

export const BlockworldBackdrop: React.FC<{ className?: string }> = memo(({ className = '' }) => {
  const groundTop = BASE;
  const caps = grassCaps(GROUND, STEP, groundTop);

  return (
    <div className={`bw-backdrop ${className}`} aria-hidden="true">
      <div className="bw-sky" />
      <div className="bw-glow" />

      <svg
        className="bw-svg"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* stars */}
        <g className="bw-stars">
          {STARS.map((s, i) => (
            <rect
              key={`star-${i}`}
              x={s.x}
              y={s.y}
              width={s.s}
              height={s.s}
              fill="#e9e6ff"
              opacity={s.o}
              className="bw-star"
              style={{ animationDelay: `${s.delay}s` }}
            />
          ))}
        </g>

        {/* square moon, the one shape that says "this is a block world". The
            halo is a radial gradient rather than a second, larger square —
            a translucent box reads as a broken image, not as light. */}
        <g className="bw-moon">
          <circle cx="1332" cy="300" r="130" fill="url(#bw-moon-glow)" />
          <rect x="1306" y="274" width="52" height="52" fill="#efecff" opacity="0.8" />
          <rect x="1324" y="286" width="13" height="13" fill="#d3cdee" opacity="0.8" />
          <rect x="1332" y="306" width="16" height="9" fill="#d3cdee" opacity="0.65" />
        </g>

        {/* far range */}
        <path d={steppedPath(RIDGE, STEP, BASE - 90, H)} fill="#241a4d" />
        <path d={steppedPath(RIDGE, STEP, BASE - 90, H)} fill="url(#bw-ridge-fade)" opacity="0.85" />

        {/* mid band, a shade warmer so the horizon separates */}
        <path
          d={steppedPath(
            GROUND.map((h) => h + 4),
            STEP,
            BASE,
            H
          )}
          fill="#2f2263"
        />

        {/* trees, drawn before the foreground so the grass overlaps their trunks */}
        <g className="bw-trees">
          <g>
            <rect x="196" y={groundTop - 120} width="30" height="120" fill="#4a3122" />
            <rect x="181" y={groundTop - 210} width="60" height="30" fill="#2f7d3a" />
            <rect x="166" y={groundTop - 180} width="90" height="30" fill="#37913f" />
            <rect x="181" y={groundTop - 150} width="60" height="30" fill="#2f7d3a" />
            <rect x="196" y={groundTop - 180} width="30" height="30" fill="#45a84c" />
          </g>
          <g>
            <rect x="452" y={groundTop - 150} width="30" height="150" fill="#3d2819" />
            <rect x="437" y={groundTop - 270} width="60" height="30" fill="#2f7d3a" />
            <rect x="407" y={groundTop - 240} width="120" height="30" fill="#37913f" />
            <rect x="392" y={groundTop - 210} width="150" height="30" fill="#2f7d3a" />
            <rect x="407" y={groundTop - 180} width="120" height="30" fill="#37913f" />
            <rect x="437" y={groundTop - 240} width="60" height="30" fill="#45a84c" />
          </g>
          <g>
            <rect x="1216" y={groundTop - 120} width="30" height="120" fill="#4a3122" />
            <rect x="1201" y={groundTop - 210} width="60" height="30" fill="#2f7d3a" />
            <rect x="1186" y={groundTop - 180} width="90" height="30" fill="#37913f" />
            <rect x="1201" y={groundTop - 150} width="60" height="30" fill="#2f7d3a" />
            <rect x="1216" y={groundTop - 180} width="30" height="30" fill="#45a84c" />
          </g>
        </g>

        {/* foreground terrain: dirt body, grass cap, then a hard top edge highlight */}
        <path d={steppedPath(GROUND, STEP, groundTop, H)} fill="#4a3323" />
        <g className="bw-grass">
          {caps.map((c, i) => (
            <rect key={`cap-${i}`} x={c.x} y={c.y} width={STEP} height={STEP} fill={i % 3 === 0 ? '#5aa832' : '#6cbb3c'} />
          ))}
          {caps.map((c, i) => (
            <rect key={`lip-${i}`} x={c.x} y={c.y} width={STEP} height={5} fill="#9be86a" opacity="0.75" />
          ))}
        </g>

        {/* dirt speckle, so the block faces are not flat colour */}
        <g className="bw-speckle" opacity="0.35">
          {caps.map((c, i) =>
            i % 2 === 0 ? (
              <rect key={`sp-${i}`} x={c.x + 9} y={c.y + 52} width={9} height={9} fill="#6b4a30" />
            ) : (
              <rect key={`sp-${i}`} x={c.x + 18} y={c.y + 68} width={9} height={9} fill="#3a2718" />
            )
          )}
        </g>

        {/* floating blocks */}
        <g className="bw-floaters">
          {FLOATING.map((f, i) => (
            <Cube
              key={`cube-${i}`}
              x={f.x}
              y={f.y}
              s={f.s}
              top={f.palette[0]}
              left={f.palette[1]}
              right={f.palette[2]}
              opacity={f.o}
              className="bw-float"
              style={{ animationDelay: f.delay }}
            />
          ))}
        </g>

        {/* torch light: two warm pools at the tree bases */}
        <g className="bw-torches">
          <rect x="238" y={groundTop - 66} width="12" height="66" fill="#6b4a2f" />
          <rect x="235" y={groundTop - 84} width="18" height="18" fill="#ffb347" />
          <rect x="470" y={groundTop - 66} width="12" height="66" fill="#6b4a2f" />
          <rect x="467" y={groundTop - 84} width="18" height="18" fill="#ffb347" />
        </g>

        <defs>
          <radialGradient id="bw-moon-glow">
            <stop offset="0" stopColor="#cfc6ff" stopOpacity="0.30" />
            <stop offset="0.45" stopColor="#a78bfa" stopOpacity="0.12" />
            <stop offset="1" stopColor="#a78bfa" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bw-ridge-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4b2f8f" stopOpacity="0.55" />
            <stop offset="0.55" stopColor="#241a4d" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>

      {/* drifting embers — HTML rather than SVG so the animation stays on the compositor */}
      <div className="bw-embers">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <span
            key={`ember-${i}`}
            className="bw-ember"
            style={{
              left: `${8 + i * 13}%`,
              animationDelay: `${i * -1.7}s`,
              animationDuration: `${11 + i * 1.6}s`,
              backgroundColor: i % 3 === 0 ? '#ffb347' : i % 3 === 1 ? '#ff6fd8' : '#5fe6d8',
            }}
          />
        ))}
      </div>

      <div className="bw-vignette" />
    </div>
  );
});

BlockworldBackdrop.displayName = 'BlockworldBackdrop';

/** Exported for the theme preview card in the theme picker. */
export const BLOCKWORLD_SWATCHES = ['#9be86a', '#5aa832', '#4a3323', '#241a4d', '#ff6fd8', '#5fe6d8'];
