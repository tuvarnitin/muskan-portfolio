"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Artwork } from "@/data/artworks";

interface Props {
  artwork: Artwork;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

const FOCUSABLE = 'button, [href], [tabindex]:not([tabindex="-1"])';

export function Lightbox({ artwork, onClose, onPrev, onNext }: Props) {
  const reduce = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Lock background scroll; compensate for the scrollbar to avoid layout shift
  useEffect(() => {
    const { overflow, paddingRight } = document.body.style;
    const sb = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (sb > 0) document.body.style.paddingRight = `${sb}px`;
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
    };
  }, []);

  // Keyboard: Escape, arrows, focus trap
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key === "ArrowLeft") return onPrev();
      if (e.key === "ArrowRight") return onNext();
      if (e.key === "Tab" && dialogRef.current) {
        const nodes = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext]);

  return (
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lb-title"
      aria-describedby="lb-desc"
      className="fixed inset-0 z-[90] grid place-items-center bg-charcoal/85 p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.25 }}
      onClick={onClose}
    >
      <motion.div
        initial={reduce ? false : { scale: 0.94, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={reduce ? undefined : { scale: 0.96, y: 10 }}
        transition={{ type: "spring", stiffness: 220, damping: 24 }}
        className="paper-sheet grid max-h-[92svh] w-full max-w-4xl gap-5 overflow-auto p-5 md:grid-cols-[1.4fr_1fr]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[4/5] w-full bg-aged md:aspect-auto md:min-h-[420px]">
          <Image
            src={artwork.image}
            alt={`${artwork.title}${artwork.placeholder ? " (placeholder image)" : ""} — ${artwork.medium}`}
            fill
            sizes="(min-width:768px) 55vw, 90vw"
            className="object-contain"
            unoptimized={artwork.image.endsWith(".svg")}
            priority
          />
        </div>
        <div className="flex flex-col justify-between">
          <div>
            <p className="hand text-xl text-brown">{artwork.category}</p>
            <h3 id="lb-title" className="font-serif text-3xl text-charcoal">
              {artwork.title}
            </h3>
            <p className="mt-1 text-sm uppercase tracking-widest text-pencil">{artwork.medium}</p>
            {artwork.createdAt && <p className="text-sm text-pencil">{artwork.createdAt}</p>}
            <p id="lb-desc" className="mt-4 leading-relaxed text-graphite">
              {artwork.description}
            </p>
          </div>
          <div className="mt-6 flex items-center gap-2">
            <button type="button" onClick={onPrev} aria-label="Previous artwork" className="grid h-11 w-11 place-items-center border border-graphite/50 hover:bg-aged">
              <ChevronLeft size={20} />
            </button>
            <button type="button" onClick={onNext} aria-label="Next artwork" className="grid h-11 w-11 place-items-center border border-graphite/50 hover:bg-aged">
              <ChevronRight size={20} />
            </button>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="ml-auto grid h-11 w-11 place-items-center bg-charcoal text-light">
              <X size={20} />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
