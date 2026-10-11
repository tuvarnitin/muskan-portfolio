import type { SVGProps } from "react";

/**
 * Placeholder line-art portrait, built entirely from stroked paths so it can be
 * drawn progressively. Layer classes (animated by GSAP elsewhere):
 *   .layer-construction  rough circles / guidelines
 *   .layer-outline       refined contours
 *   .layer-details       eyes, nose, lips
 *   .layer-shade1..3     graphite hatching, light -> deep
 * Every stroke has pathLength="1" so dash animation works at any scale.
 * Replace with the artist's real layered scans when available.
 */
const P = (d: string, extra: SVGProps<SVGPathElement> = {}) => (
  <path d={d} pathLength={1} className="draw" fill="none" strokeLinecap="round" strokeLinejoin="round" {...extra} />
);

function hatch(x0: number, x1: number, y0: number, step: number, count: number, slant: number): string {
  let d = "";
  for (let i = 0; i < count; i++) {
    const y = y0 + i * step;
    d += `M${x0 + (i % 2) * 2} ${y} L${x1 - (i % 3)} ${y + slant} `;
  }
  return d;
}

export function PortraitSVG({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 400 500"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      stroke="currentColor"
    >
      <defs>
        <clipPath id="face-clip">
          <path d="M200 92 C262 92 300 148 296 218 C292 290 258 352 200 360 C142 352 108 290 104 218 C100 148 138 92 200 92Z" />
        </clipPath>
        <clipPath id="hair-clip">
          <path d="M96 232 C76 130 130 62 206 66 C282 62 330 130 306 240 C300 190 286 150 262 126 C230 140 170 138 140 118 C116 150 102 190 96 232Z" />
        </clipPath>
      </defs>

      <g className="layer-construction" strokeWidth={0.9} opacity={0.35}>
        {P("M200 40 A150 150 0 1 1 199.9 40")}
        {P("M200 70 L200 460")}
        {P("M90 214 L310 214")}
        {P("M110 150 L290 150")}
        {P("M130 300 L270 300")}
        {P("M200 92 C130 92 100 150 104 218 C108 290 142 352 200 360")}
      </g>

      <g className="layer-outline" strokeWidth={2} color="#38352f">
        {P("M200 92 C262 92 300 148 296 218 C292 290 258 352 200 362 C142 352 108 290 104 218 C100 148 138 92 200 92Z")}
        {P("M96 232 C76 130 130 62 206 66 C282 62 330 130 306 240")}
        {P("M140 118 C170 138 230 140 262 126")}
        {P("M174 352 C172 392 160 410 100 440 C60 460 44 480 40 500")}
        {P("M226 352 C228 392 240 410 300 440 C340 460 356 480 360 500")}
      </g>

      <g className="layer-details" strokeWidth={1.7} color="#191815">
        {P("M140 202 C152 190 176 190 186 204 C172 210 152 212 140 202Z")}
        {P("M214 204 C224 190 248 190 260 202 C248 212 228 210 214 204Z")}
        {P("M163 198 a8 8 0 1 0 0.1 0")}
        {P("M237 198 a8 8 0 1 0 0.1 0")}
        {P("M136 184 C150 170 176 170 188 182")}
        {P("M212 182 C224 170 250 170 264 184")}
        {P("M200 212 C196 250 190 262 184 276 C194 282 206 282 216 276")}
        {P("M172 316 C186 310 194 312 200 314 C206 312 214 310 228 316 C214 330 186 330 172 316Z")}
        {P("M174 316 C190 318 210 318 226 316")}
      </g>

      <g className="layer-shade1" strokeWidth={0.8} opacity={0.5} color="#38352f" clipPath="url(#face-clip)">
        {P(hatch(104, 150, 150, 7, 22, 10))}
        {P(hatch(250, 298, 160, 7, 20, 10))}
      </g>
      <g className="layer-shade2" strokeWidth={0.9} opacity={0.6} color="#38352f" clipPath="url(#hair-clip)">
        {P(hatch(80, 330, 66, 6, 30, 14))}
      </g>
      <g className="layer-shade3" strokeWidth={1.1} opacity={0.75} color="#191815">
        {P(hatch(120, 160, 360, 5, 14, 8))}
        {P(hatch(240, 280, 360, 5, 14, 8))}
        <g clipPath="url(#face-clip)">{P(hatch(262, 296, 220, 4, 24, 12))}</g>
      </g>
    </svg>
  );
}
