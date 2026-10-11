"use client";

import { useEffect, useRef, type RefObject } from "react";
import { ensureGsap } from "@/lib/gsap";
import { useReducedMotionPref } from "./useReducedMotionPref";

interface Options {
  /** Selector of paths inside the container that have pathLength="1". */
  selector?: string;
  duration?: number;
  stagger?: number;
  delay?: number;
  start?: string;
}

/**
 * Draws every `.draw` path inside the container when it scrolls into view.
 * Uses a gsap.context so everything (tweens + ScrollTriggers) is reverted on unmount.
 */
export function useDrawOnView<T extends HTMLElement | SVGElement>(
  { selector = ".draw", duration = 1.1, stagger = 0.12, delay = 0, start = "top 80%" }: Options = {},
): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const reduced = useReducedMotionPref();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    const gsap = ensureGsap();
    const ctx = gsap.context(() => {
      const paths = el.querySelectorAll<SVGGeometryElement>(selector);
      if (!paths.length) return;
      gsap.set(paths, { strokeDashoffset: 1 });
      gsap.to(paths, {
        strokeDashoffset: 0,
        duration,
        stagger,
        delay,
        ease: "power1.inOut",
        scrollTrigger: { trigger: el, start, once: true },
      });
    }, el);
    return () => ctx.revert();
  }, [reduced, selector, duration, stagger, delay, start]);

  return ref;
}
