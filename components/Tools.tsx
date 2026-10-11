"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useDrawOnView } from "@/hooks/useDrawOnView";

interface Tool {
  id: string;
  label: string;
  x: number;
  y: number;
  rot: number;
  body: React.ReactNode;
}

const stroke = { stroke: "#38352f", strokeWidth: 1.4, strokeLinejoin: "round" as const };

const TOOLS: Tool[] = [
  {
    id: "graphite-pencil",
    label: "graphite — 2B",
    x: 40,
    y: 40,
    rot: -18,
    body: (
      <g {...stroke}>
        <rect x="0" y="0" width="150" height="14" fill="#BF9961" />
        <path d="M150 0 L186 7 L150 14Z" fill="#E7DDC9" />
        <path d="M176 5 L186 7 L176 9Z" fill="#38352f" />
        <rect x="-10" y="0" width="10" height="14" fill="#A18A6C" />
      </g>
    ),
  },
  {
    id: "charcoal",
    label: "willow charcoal",
    x: 60,
    y: 120,
    rot: 8,
    body: (
      <g {...stroke}>
        <rect x="0" y="0" width="120" height="12" rx="5" fill="#191815" />
      </g>
    ),
  },
  {
    id: "stump",
    label: "blending stump",
    x: 30,
    y: 190,
    rot: -6,
    body: (
      <g {...stroke}>
        <path d="M0 0 H110 L150 5 L110 10 H0Z" fill="#cfc3aa" />
        <path d="M118 2 L150 5 L118 8Z" fill="#8d8474" stroke="none" />
      </g>
    ),
  },
  {
    id: "eraser",
    label: "kneaded eraser",
    x: 200,
    y: 150,
    rot: 14,
    body: (
      <g {...stroke}>
        <path d="M0 8 C0 -4 40 -6 46 6 C52 20 14 26 2 18Z" fill="#9a9a96" />
      </g>
    ),
  },
  {
    id: "smudger",
    label: "graphite smudger",
    x: 190,
    y: 80,
    rot: -30,
    body: (
      <g {...stroke}>
        <rect x="0" y="0" width="90" height="9" rx="4" fill="#8f8a7e" />
        <path d="M90 0 L112 4.5 L90 9Z" fill="#4d4a42" />
      </g>
    ),
  },
];

export function Tools({ compact = false }: { compact?: boolean }) {
  const reduce = useReducedMotion();
  const [focus, setFocus] = useState<string | null>(null);
  const ref = useDrawOnView<SVGSVGElement>({ stagger: 0.18 });

  return (
    <svg
      ref={ref}
      viewBox="0 0 330 260"
      className="h-auto w-full overflow-visible"
      role={compact ? undefined : "img"}
      aria-label={compact ? undefined : "Still life of drawing tools: pencil, charcoal, blending stump, kneaded eraser and smudger"}
    >
      <defs>
        <filter id="tool-shadow" x="-20%" y="-20%" width="150%" height="170%">
          <feDropShadow dx="3" dy="5" stdDeviation="3" floodColor="#191815" floodOpacity="0.28" />
        </filter>
      </defs>
      {/* a few self-drawing pencil strokes on the paper */}
      <g fill="none" stroke="#777064" strokeWidth={1.2} strokeLinecap="round">
        <path className="draw" pathLength={1} d="M8 236 C70 216 140 246 210 222 S300 232 322 214" />
        <path className="draw" pathLength={1} d="M20 250 C90 238 160 256 250 244" />
      </g>
      {TOOLS.map((t, i) => (
        <motion.g
          key={t.id}
          tabIndex={compact ? -1 : 0}
          role={compact ? undefined : "img"}
          aria-label={compact ? undefined : t.label}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          initial={{ x: t.x, y: t.y, rotate: t.rot }}
          animate={{ x: t.x, y: t.y, rotate: t.rot }}
          whileHover={reduce ? undefined : { rotate: t.rot + 4, y: t.y - 3 }}
          transition={{ type: "spring", stiffness: 140, damping: 14, delay: reduce ? 0 : i * 0.04 }}
          onHoverStart={() => setFocus(t.id)}
          onHoverEnd={() => setFocus(null)}
          onFocus={() => setFocus(t.id)}
          onBlur={() => setFocus(null)}
          filter="url(#tool-shadow)"
        >
          {t.body}
        </motion.g>
      ))}
      {!compact &&
        TOOLS.map((t) => (
          <text
            key={`l-${t.id}`}
            x={t.x + 10}
            y={t.y - 14}
            fontFamily="var(--font-hand)"
            fontSize={20}
            fill="#38352f"
            opacity={focus === t.id ? 1 : 0}
            style={{ transition: "opacity .25s" }}
            aria-hidden
          >
            {t.label}
          </text>
        ))}
    </svg>
  );
}

/** Full section: still life + a plain-text legend so labels never depend on hover. */
export function ToolsSection() {
  return (
    <section aria-labelledby="studio-title" className="paper-grain px-5 py-20 md:px-10">
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
        <div>
          <p className="hand text-2xl text-brown">on the desk</p>
          <h2 id="studio-title" className="font-serif text-4xl text-charcoal md:text-5xl">
            The tools of a quiet craft
          </h2>
          <ul className="mt-6 space-y-1 text-pencil">
            {["Graphite pencils", "Charcoal sticks", "Blending stump", "Kneaded eraser", "Graphite smudger"].map((t) => (
              <li key={t} className="border-b border-dashed border-pencil/30 py-1.5">
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="paper-sheet p-6">
          <Tools />
        </div>
      </div>
    </section>
  );
}
