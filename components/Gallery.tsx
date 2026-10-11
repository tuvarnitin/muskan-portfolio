"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { artworks, categories, type Artwork } from "@/data/artworks";
import { Lightbox } from "./Lightbox";

const aspectClass: Record<Artwork["aspect"], string> = {
  portrait: "aspect-[4/5]",
  landscape: "aspect-[4/3]",
  square: "aspect-square",
};

export function Gallery() {
  const reduce = useReducedMotion();
  const [filter, setFilter] = useState<(typeof categories)[number]>("All Artwork");
  const [openId, setOpenId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const items = useMemo(
    () => (filter === "All Artwork" ? artworks : artworks.filter((a) => a.category === filter)),
    [filter],
  );
  const index = items.findIndex((a) => a.id === openId);

  const open = useCallback((id: string, el: HTMLElement) => {
    triggerRef.current = el;
    setOpenId(id);
  }, []);
  const close = useCallback(() => {
    setOpenId(null);
    // restore focus to the element that opened the lightbox
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);
  const step = useCallback(
    (dir: 1 | -1) => {
      if (!items.length) return;
      const next = (index + dir + items.length) % items.length;
      const item = items[next];
      if (item) setOpenId(item.id);
    },
    [index, items],
  );

  return (
    <section id="sketchbook" aria-labelledby="gallery-title" className="paper-grain px-5 py-24 md:px-10">
      <div className="mx-auto max-w-6xl">
        <p className="hand text-2xl text-brown">pinned pages</p>
        <h2 id="gallery-title" className="font-serif text-4xl text-charcoal md:text-5xl">
          The Sketchbook
        </h2>
        <p className="mt-3 max-w-xl text-pencil">
          The pieces below are clearly marked placeholders. Replace entries in <code>data/artworks.ts</code> with real scans.
        </p>

        <div role="group" aria-label="Filter artwork by category" className="mt-8 flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilter(c)}
              aria-pressed={filter === c}
              className={`rounded-sm border px-3 py-2 text-sm transition-colors ${
                filter === c ? "border-charcoal bg-charcoal text-light" : "border-graphite/40 text-graphite hover:bg-aged"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <LayoutGroup>
          <motion.ul layout={!reduce} className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
            <AnimatePresence mode="popLayout">
              {items.map((a, i) => (
                <motion.li
                  key={a.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.4 }}
                  className={i % 3 === 1 ? "lg:mt-10" : ""}
                >
                  <button
                    type="button"
                    onClick={(e) => open(a.id, e.currentTarget)}
                    aria-haspopup="dialog"
                    aria-label={`Open ${a.title}`}
                    className="group block w-full text-left"
                    style={{ transform: `rotate(${a.tilt}deg)` }}
                  >
                    <motion.div
                      whileHover={reduce ? undefined : { y: -6, rotate: 0 }}
                      className="paper-sheet relative p-3 pb-10 transition-shadow duration-300 group-hover:shadow-[0_24px_40px_-12px_rgba(25,24,21,.45)]"
                    >
                      <div className={`relative overflow-hidden bg-aged ${aspectClass[a.aspect]}`}>
                        <Image
                          src={a.image}
                          alt={`${a.title}${a.placeholder ? " (placeholder image)" : ""} — ${a.medium}`}
                          fill
                          sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 90vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                          unoptimized={a.image.endsWith(".svg")}
                        />
                        {a.placeholder && (
                          <span className="absolute left-2 top-2 rounded-sm bg-charcoal/80 px-2 py-0.5 text-[11px] uppercase tracking-widest text-light">
                            Placeholder
                          </span>
                        )}
                      </div>
                      <span className="hand absolute inset-x-4 bottom-2 truncate text-xl text-graphite">{a.title}</span>
                      <span aria-hidden className="absolute -right-2 -top-2 h-6 w-6 rotate-12 rounded-full bg-gold/70 shadow" />
                    </motion.div>
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        </LayoutGroup>
        {items.length === 0 && <p className="mt-10 text-pencil">Nothing filed under this page yet.</p>}
      </div>

      <AnimatePresence>
        {openId !== null && index >= 0 && items[index] && (
          <Lightbox key="lb" artwork={items[index]} onClose={close} onPrev={() => step(-1)} onNext={() => step(1)} />
        )}
      </AnimatePresence>
    </section>
  );
}
