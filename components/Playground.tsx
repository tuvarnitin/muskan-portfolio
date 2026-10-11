"use client";

import { useId, useState } from "react";
import { Download, Eraser, PenLine, Redo2, Sparkles, Trash2, Undo2, Wind } from "lucide-react";
import { useSketchCanvas, type BrushSettings } from "@/hooks/useSketchCanvas";
import { useDrawOnView } from "@/hooks/useDrawOnView";
import type { ToolKind } from "@/lib/sketch";

const SHADES = [
  { name: "2H graphite", color: "#6b665c" },
  { name: "HB graphite", color: "#4a463f" },
  { name: "4B graphite", color: "#2b2924" },
  { name: "Charcoal black", color: "#191815" },
  { name: "Sepia", color: "#7a5c3e" },
] as const;

const TOOLS: { id: ToolKind; label: string; Icon: typeof PenLine }[] = [
  { id: "pencil", label: "Pencil", Icon: PenLine },
  { id: "charcoal", label: "Charcoal", Icon: Wind },
  { id: "eraser", label: "Eraser", Icon: Eraser },
];

const DEFAULT_WIDTH: Record<ToolKind, number> = { pencil: 3, charcoal: 22, eraser: 28 };

export function Playground() {
  const [tool, setTool] = useState<ToolKind>("pencil");
  const [color, setColor] = useState<string>(SHADES[1].color);
  const [widths, setWidths] = useState<Record<ToolKind, number>>(DEFAULT_WIDTH);
  const [opacity, setOpacity] = useState(0.8);
  const [confirmClear, setConfirmClear] = useState(false);
  const sizeId = useId();
  const opacityId = useId();

  const width = widths[tool];
  const brush: BrushSettings = { tool, color, width, opacity };
  const api = useSketchCanvas(brush);
  const borderRef = useDrawOnView<SVGSVGElement>({ duration: 1.6, stagger: 0.2 });

  const sizeRange = tool === "pencil" ? { min: 1, max: 14 } : tool === "charcoal" ? { min: 8, max: 60 } : { min: 8, max: 80 };

  return (
    <section id="playground" aria-labelledby="play-title" className="paper-grain px-5 py-24 md:px-10">
      <div className="mx-auto max-w-5xl">
        <h2 id="play-title" className="font-serif text-4xl text-charcoal md:text-5xl">
          Your Turn to Make a Mark.
        </h2>
        <p className="hand mt-2 text-2xl text-pencil">A little paper, a little graphite, and your imagination.</p>

        <div
          role="toolbar"
          aria-label="Drawing tools"
          className="mt-8 flex flex-wrap items-end gap-x-6 gap-y-4 border-b border-graphite/25 pb-4"
        >
          <div role="radiogroup" aria-label="Tool" className="flex gap-1">
            {TOOLS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={tool === id}
                onClick={() => setTool(id)}
                className={`flex min-h-11 items-center gap-2 rounded-sm border px-3 text-sm transition-colors ${
                  tool === id ? "border-charcoal bg-charcoal text-light" : "border-graphite/40 bg-light/60 hover:bg-light"
                }`}
              >
                <Icon size={16} aria-hidden /> {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={sizeId} className="text-xs uppercase tracking-widest text-pencil">
              {tool === "eraser" ? "Eraser size" : "Stroke size"} · {width}
            </label>
            <input
              id={sizeId}
              type="range"
              min={sizeRange.min}
              max={sizeRange.max}
              value={width}
              onChange={(e) => setWidths((w) => ({ ...w, [tool]: Number(e.target.value) }))}
              className="h-11 w-40 accent-charcoal"
            />
          </div>

          {tool === "charcoal" && (
            <div className="flex flex-col gap-1">
              <label htmlFor={opacityId} className="text-xs uppercase tracking-widest text-pencil">
                Opacity · {Math.round(opacity * 100)}%
              </label>
              <input
                id={opacityId}
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="h-11 w-36 accent-charcoal"
              />
            </div>
          )}

          {tool !== "eraser" && (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-xs uppercase tracking-widest text-pencil">Graphite shade</legend>
              <div className="flex gap-1">
                {SHADES.map((s) => (
                  <button
                    key={s.color}
                    type="button"
                    aria-label={s.name}
                    aria-pressed={color === s.color}
                    title={s.name}
                    onClick={() => setColor(s.color)}
                    className="grid h-11 w-11 place-items-center"
                  >
                    <span
                      className={`block h-7 w-7 rounded-full border-2 ${color === s.color ? "border-gold ring-2 ring-charcoal" : "border-light"}`}
                      style={{ backgroundColor: s.color }}
                    />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Canvas actions">
          <ActionButton onClick={api.undo} disabled={!api.canUndo} label="Undo" Icon={Undo2} />
          <ActionButton onClick={api.redo} disabled={!api.canRedo} label="Redo" Icon={Redo2} />
          <ActionButton onClick={api.addDoodle} label="Add a doodle" Icon={Sparkles} />
          <ActionButton onClick={() => void api.exportPng()} disabled={api.isEmpty} label="Download PNG" Icon={Download} />
          {confirmClear ? (
            <span role="alertdialog" aria-label="Confirm clear" className="flex items-center gap-2 rounded-sm border border-graphite/50 bg-light px-3 py-1 text-sm">
              Clear the whole page?
              <button
                type="button"
                onClick={() => {
                  api.clear();
                  setConfirmClear(false);
                }}
                className="min-h-11 px-3 font-medium underline"
              >
                Yes, clear
              </button>
              <button type="button" onClick={() => setConfirmClear(false)} className="min-h-11 px-3 underline">
                Keep it
              </button>
            </span>
          ) : (
            <ActionButton onClick={() => setConfirmClear(true)} disabled={api.isEmpty} label="Clear" Icon={Trash2} />
          )}
        </div>

        <div className="relative mt-6">
          <div ref={api.wrapRef} className="paper-sheet relative w-full p-0">
            <canvas
              ref={api.canvasRef}
              aria-label="Drawing canvas. Press and drag with a mouse, finger or stylus to draw."
              role="img"
              className="block w-full cursor-none touch-none select-none"
              style={{ touchAction: "none" }}
              {...api.handlers}
            />
            <div
              ref={api.indicatorRef}
              aria-hidden
              className="pointer-events-none absolute left-0 top-0 rounded-full border border-charcoal/70 opacity-0"
              style={{ background: tool === "eraser" ? "rgba(255,255,255,.35)" : "transparent" }}
            />
            <svg
              ref={borderRef}
              aria-hidden
              viewBox="0 0 1000 625"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full text-graphite/60"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
            >
              <path className="draw" pathLength={1} d="M14 18 C 300 10, 700 22, 988 12" />
              <path className="draw" pathLength={1} d="M988 14 C 996 200, 982 420, 990 610" />
              <path className="draw" pathLength={1} d="M988 611 C 700 618, 300 606, 12 614" />
              <path className="draw" pathLength={1} d="M12 612 C 4 420, 18 200, 10 16" />
            </svg>
          </div>
          {api.isEmpty && (
            <p className="hand pointer-events-none absolute inset-0 grid place-items-center text-center text-3xl text-pencil/70">
              Draw anywhere on this page…
            </p>
          )}
        </div>
        <p className="mt-3 text-sm text-pencil">
          Works with mouse, touch and stylus. Your drawing stays in your browser, and nothing is uploaded.
        </p>
      </div>
    </section>
  );
}

function ActionButton({
  onClick,
  disabled,
  label,
  Icon,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  Icon: typeof PenLine;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-11 items-center gap-2 rounded-sm border border-graphite/40 bg-light/60 px-3 text-sm hover:bg-light disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Icon size={16} aria-hidden /> {label}
    </button>
  );
}
