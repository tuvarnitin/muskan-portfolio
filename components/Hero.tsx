"use client";

import { useEffect, useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { ensureGsap } from "@/lib/gsap";
import { site } from "@/lib/site";
import { useIntroDone } from "@/hooks/useIntroDone";
import { PortraitSVG } from "./PortraitSVG";
import { Signature } from "./Signature";
import { Tools } from "./Tools";

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const introDone = useIntroDone();

  // Parallax: pointer position -> spring -> transforms (Framer owns these transforms only)
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 });
  const sy = useSpring(my, { stiffness: 60, damping: 18 });
  const portraitX = useTransform(sx, (v) => v * -10);
  const portraitY = useTransform(sy, (v) => v * -8);
  const toolsX = useTransform(sx, (v) => v * 18);
  const toolsY = useTransform(sy, (v) => v * 12);

  useEffect(() => {
    if (reduce) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) return;
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth - 0.5) * 2);
      my.set((e.clientY / window.innerHeight - 0.5) * 2);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, mx, my]);

  // Drawing choreography (GSAP owns stroke-dashoffset / opacity only)
  useEffect(() => {
    const el = root.current;
    if (!el || !introDone || reduce) return;
    const gsap = ensureGsap();
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(el);
      const d = (s: string) => q(`${s} .draw`);
      gsap.set(q(".portrait .draw, .hero-arrow .draw"), { strokeDashoffset: 1 });
      gsap.set(q(".sig-reveal"), { strokeDashoffset: 1 });
      gsap.set(q(".hero-copy > *"), { opacity: 0, y: 14 });
      gsap
        .timeline({ defaults: { ease: "power1.inOut" } })
        .to(d(".layer-construction"), { strokeDashoffset: 0, duration: 0.8, stagger: 0.08 })
        .to(d(".layer-outline"), { strokeDashoffset: 0, duration: 1.1, stagger: 0.12 }, "-=0.3")
        .to(d(".layer-details"), { strokeDashoffset: 0, duration: 0.7, stagger: 0.06 }, "-=0.3")
        .to(d(".layer-shade1"), { strokeDashoffset: 0, duration: 0.8 }, "-=0.2")
        .to(d(".layer-shade2"), { strokeDashoffset: 0, duration: 0.8 }, "-=0.5")
        .to(d(".layer-shade3"), { strokeDashoffset: 0, duration: 0.8 }, "-=0.5")
        .to(q(".hero-copy > *"), { opacity: 1, y: 0, duration: 0.6, stagger: 0.12, ease: "power2.out" }, 0.4)
        .to(q(".sig-reveal"), { strokeDashoffset: 0, duration: 0.9 }, "-=0.4")
        .to(d(".hero-arrow"), { strokeDashoffset: 0, duration: 0.7 }, "-=0.2");
    }, el);
    return () => ctx.revert();
  }, [introDone, reduce]);

  return (
    <section
      id="home"
      ref={root}
      className="paper-grain relative flex min-h-[100svh] items-center overflow-hidden px-5 pb-16 pt-24 md:px-10"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 md:grid-cols-[1.05fr_1fr]">
        <div className="hero-copy order-2 md:order-1">
          <p className="hand text-2xl text-brown">a sketchbook, open</p>
          <h1 className="mt-2 font-serif text-5xl leading-[1.02] text-charcoal sm:text-6xl lg:text-7xl">
            {site.hero.heading}
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-pencil">{site.hero.sub}</p>
          <Signature className="mt-4 h-16 w-auto text-charcoal" />
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#sketchbook"
              className="rounded-sm bg-charcoal px-6 py-3 text-sm font-medium tracking-wide text-light transition-transform hover:-translate-y-0.5"
            >
              {site.hero.primaryCta}
            </a>
            <a
              href="#contact"
              className="rounded-sm border border-graphite px-6 py-3 text-sm font-medium tracking-wide text-charcoal transition-colors hover:bg-aged"
            >
              {site.hero.secondaryCta}
            </a>
          </div>
        </div>

        <div className="relative order-1 mx-auto w-full max-w-md md:order-2">
          <motion.div
            style={reduce ? undefined : { x: portraitX, y: portraitY }}
            className="portrait paper-sheet relative p-6"
          >
            <PortraitSVG
              className="mx-auto h-auto w-full text-graphite"
              title="Placeholder pencil portrait — replace with Muskan's artwork"
            />
            <span className="hand absolute -bottom-3 left-6 rotate-[-3deg] text-lg text-pencil">
              placeholder portrait ↑ swap me
            </span>
          </motion.div>
          <motion.div
            style={reduce ? undefined : { x: toolsX, y: toolsY }}
            className="pointer-events-none absolute -bottom-6 -right-4 w-40 sm:w-52"
            aria-hidden
          >
            <Tools compact />
          </motion.div>
        </div>
      </div>

      <a
        href="#about"
        aria-label="Scroll to the next section"
        className="hero-arrow absolute bottom-5 left-1/2 hidden -translate-x-1/2 text-graphite md:block"
      >
        <svg viewBox="0 0 40 70" className="h-14 w-8" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
          <path className="draw" pathLength={1} d="M20 4 C 12 22, 28 36, 20 62" />
          <path className="draw" pathLength={1} d="M10 52 L20 64 L30 52" />
        </svg>
      </a>
    </section>
  );
}
