"use client";

import { useCallback, useRef, useState } from "react";
import data from "@/lib/process-stages.json";

const DEFAULT = 50;
const clamp = (n: number) => Math.min(100, Math.max(0, n));

export function StageImage({
  src,
  className = "",
  eager = false,
  alt = "",
}: {
  src:string;
  className?: string;
  eager?: boolean;
  alt?: string;
}) {
  return (
    <picture className={className}>
      <source
        type="image/avif"
        srcSet={`${src}.avif`}
      />
      <img
        src={`${src}.webp`}
        alt={alt}
        // width={data.w}
        // height={data.h}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        className="block h-full w-full object-cover"
      />
    </picture>
  );
}

export function Compare() {
  const [pos, setPos] = useState(DEFAULT);
  const boxRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setFromClientX = useCallback((x: number) => {
    const r = boxRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    setPos(clamp(((x - r.left) / r.width) * 100));
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 3;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") setPos((p) => clamp(p - step));
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") setPos((p) => clamp(p + step));
    else if (e.key === "Home") setPos(0);
    else if (e.key === "End") setPos(100);
    else return;
    e.preventDefault();
  };

  // Rough sketch is on the left (revealed), finished on the right. The soft, ragged mask
  // edge reads like an eraser pass rather than a hard CSS wipe.
  const edge = `linear-gradient(to right, #000 calc(${pos}% - 1.5%), transparent calc(${pos}% + 1.5%))`;

  return (
    <section aria-labelledby="compare-title" className="paper-grain px-5 py-24 md:px-10">
      <div className="mx-auto max-w-4xl text-center">
        <p className="hand text-2xl text-brown">side by side</p>
        <h2 id="compare-title" className="font-serif text-4xl text-charcoal md:text-5xl">
          Pencil versus finished
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-pencil">Drag the eraser edge, tap anywhere, or use the arrow keys on the handle.</p>

        <div
          ref={boxRef}
          className="paper-sheet relative mx-auto mt-10 w-full max-w-[21rem] touch-none select-none overflow-hidden p-3"
          style={{ aspectRatio: `${data.w + 24} / ${data.h + 24}` }}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            setFromClientX(e.clientX);
          }}
          onPointerMove={(e) => dragging.current && setFromClientX(e.clientX)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* both layers are the same size, so every line sits exactly on top of its twin */}
          <div className="absolute inset-3 overflow-hidden">
            {/* finished artwork (base layer): stage 5 */}
            <StageImage src={"/before.jpg"} alt="Finished pencil portrait" className="absolute inset-0 block" />
            {/* rough sketch (top layer, masked): stage 1 */}
            <div className="absolute inset-0" style={{ WebkitMaskImage: edge, maskImage: edge }}>
              <StageImage src={"/after.webp"} alt="Rough construction sketch of the same portrait" className="absolute inset-0 block" />
            </div>
          </div>

          <span className="hand absolute left-4 top-3 rounded-sm bg-light/80 px-2 text-lg text-graphite">rough sketch</span>
          <span className="hand absolute right-4 top-3 rounded-sm bg-light/80 px-2 text-lg text-graphite">finished</span>

          <div
            role="slider"
            tabIndex={0}
            aria-label="Comparison position: rough sketch to finished artwork"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pos)}
            aria-valuetext={`${Math.round(pos)}% rough sketch`}
            onKeyDown={onKey}
            className="absolute inset-y-0 z-10 flex w-10 -translate-x-1/2 cursor-ew-resize items-center justify-center"
            style={{ left: `${pos}%` }}
          >
            <span aria-hidden className="absolute inset-y-0 w-px bg-charcoal/60" />
            <span aria-hidden className="relative grid h-14 w-8 rotate-[-6deg] place-items-center rounded-[3px] border border-charcoal/70 bg-[#d9a7a0] shadow-md">
              <span className="h-8 w-px bg-charcoal/40" />
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPos(DEFAULT)}
          className="mt-6 border border-graphite/50 px-4 py-2 text-sm hover:bg-aged"
        >
          Reset position
        </button>
      </div>
    </section>
  );
}
