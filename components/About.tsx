"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ensureGsap } from "@/lib/gsap";
import { site } from "@/lib/site";
import { useDrawOnView } from "@/hooks/useDrawOnView";
import { PortraitSVG } from "./PortraitSVG";
import { ColorPortrait } from "./ColorPortrait";
import { useIntroDone } from "@/hooks/useIntroDone";
import { shouldUseLite } from "@/lib/device";

export function About() {
  const reduce = useReducedMotion();
  const portraitRef = useRef<HTMLDivElement>(null);
  const notesRef = useDrawOnView<HTMLDivElement>({ stagger: 0.2 });
  const introDone = useIntroDone()
    const [still, setStill] = useState(false);
    useEffect(() => setStill(shouldUseLite()), []);

  // Portrait reveals through a growing circular mask (transform-free clip-path via GSAP)
  useEffect(() => {
    const el = portraitRef.current;
    if (!el || reduce) return;
    const gsap = ensureGsap();
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { clipPath: "circle(0% at 50% 45%)" },
        {
          clipPath: "circle(160% at 50% 45%)",
          duration: 2.4,
          ease: "power2.out",
          scrollTrigger: { trigger: el, start: "top 80%", once: true },
        },
      );
    }, el);
    return () => ctx.revert();
  }, [reduce]);

  const fade = reduce
    ? {}
    : { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-80px" }, transition: { duration: 0.7 } };

  return (
    <section id="about" aria-labelledby="about-title" className="paper-grain px-5 py-24 md:px-10">
      <motion.div
        {...(reduce ? {} : { initial: { opacity: 0, y: 30, rotate: -0.6 }, whileInView: { opacity: 1, y: 0, rotate: 0 }, viewport: { once: true, margin: "-100px" }, transition: { duration: 0.9 } })}
        className="paper-sheet mx-auto grid max-w-6xl gap-10 p-8 md:grid-cols-2 md:p-14"
      >
        <div className="relative">
          <div 
			  ref={portraitRef}
			  className="relative mx-auto aspect-[884/1536] w-full max-w-[320px] md:static md:aspect-auto md:max-w-none"
			  >
           {introDone && (
								<ColorPortrait
									mode={still ? "still" : "hero"}
									className="absolute inset-0 h-full w-full object-contain"
								/>
							)}
          </div>
          <p className="hand mt-2 text-center text-lg text-pencil">self-portrait (placeholder)</p>
        </div>

        <div ref={notesRef}>
          <p className="hand text-2xl text-brown">page one</p>
          <h2 id="about-title" className="font-serif text-4xl text-charcoal md:text-5xl">
            {site.about.title}
          </h2>
          <svg viewBox="0 0 300 12" className="mt-1 h-3 w-56 text-graphite" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" aria-hidden>
            <path className="draw" pathLength={1} d="M2 7 C60 1 110 11 170 5 S260 8 298 4" />
          </svg>

          {site.about.bio.map((p, i) => (
            <motion.p key={i} {...fade} className="mt-5 leading-relaxed text-graphite">
              {p}
            </motion.p>
          ))}

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-serif text-lg text-charcoal">Mediums</h3>
              <ul className="mt-2 space-y-1 text-pencil">
                {site.about.mediums.map((m) => (
                  <li key={m}>— {m}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-serif text-lg text-charcoal">Interests</h3>
              <ul className="mt-2 space-y-1 text-pencil">
                {site.about.interests.map((m) => (
                  <li key={m}>— {m}</li>
                ))}
              </ul>
            </div>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
            {site.about.notes.map((n, i) => (
              <li key={n} className="hand text-xl text-brown" style={{ transform: `rotate(${(i - 1) * 1.8}deg)` }}>
                “{n}”
              </li>
            ))}
          </ul>
        </div>
      </motion.div>
    </section>
  );
}
