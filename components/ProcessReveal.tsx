"use client";

import { useEffect, useRef } from "react";
import { ensureGsap } from "@/lib/gsap";
import data from "@/lib/process-stages.json";

export const STAGES = [
  { n: 1, title: "Rough construction", text: "Light circles and guidelines find the proportions before any line commits." },
  { n: 2, title: "Placing the features", text: "Eyes, nose and mouth are mapped onto the guidelines, still soft and searching." },
  { n: 3, title: "Refined outlines", text: "The true contours replace the rough sketch, one considered line at a time." },
  { n: 4, title: "Graphite shading & texture", text: "Layers of hatching and soft blending carry the light across the face and hair." },
  { n: 5, title: "Finished artwork", text: "Every detail settles into place. The portrait, complete." },
] as const;

/**
 * One drawing stage as a responsive image: AVIF where supported, WebP otherwise, intrinsic size
 * reserved (no layout shift). All five share identical dimensions so they overlay exactly.
 * Replace the artwork by dropping new stage-1..5.png into /public-src/process and running `npm run process-images`.
 */
export function StageImage({ index, className = "", eager = false, alt = "" }: { index: number; className?: string; eager?: boolean; alt?: string }) {
  const st = data.stages[index];
  if (!st) return null;
  const base = `/process/stage-${index + 1}.${st.hash}`;
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={`${base}.avif`} />
      <img
        src={`${base}.webp`}
        alt={alt}
        width={data.w}
        height={data.h}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        className="block h-full w-full object-cover"
        style={{ backgroundColor: st.color }}
      />
    </picture>
  );
}

export function Wash({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 mix-blend-multiply ${className}`}
      style={{
        background:
          "radial-gradient(ellipse 30% 30% at 50% 46%, rgba(161,138,108,.22), transparent 72%), radial-gradient(ellipse 36% 24% at 50% 22%, rgba(56,53,47,.22), transparent 70%)",
      }}
    />
  );
}

export function ProcessReveal() {
  const pinRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = pinRef.current;
    if (!el) return;
    const gsap = ensureGsap();
    const mm = gsap.matchMedia();

    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const q = gsap.utils.selector(el);
      const labels = q(".stage-label");
      const imgs = q(".stage-img"); // stacked, same size; imgs[0] is the base

      // stage 1 is visible from the start; each later stage fades over the previous one
      gsap.set(imgs.slice(1), { opacity: 0, scale: 1.025 });
      gsap.set(labels, { opacity: 0, y: 12 });
      gsap.set(labels[0] ?? [], { opacity: 1, y: 0 });

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: "+=300%",
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });
      const show = (i: number, at: number) => {
        labels.forEach((l, k) => {
          if (k === i) tl.to(l, { opacity: 1, y: 0, duration: 0.3 }, at);
          else tl.to(l, { opacity: 0, y: -12, duration: 0.3 }, at);
        });
        tl.to(q(".stage-dot"), { opacity: 0.25, duration: 0.01 }, at).to(q(`.stage-dot-${i}`), { opacity: 1, duration: 0.01 }, at);
      };

      // hold stage 1 briefly, then morph 1 -> 2 -> 3 -> 4 -> 5 (opacity + a slight settle, transforms only)
      const STEP = 1.3;
      const MORPH = 1.0;
      for (let i = 1; i < imgs.length; i++) {
        const at = 0.5 + (i - 1) * STEP;
        show(i, at + MORPH * 0.4);
        tl.to(imgs[i] as Element, { opacity: 1, scale: 1, duration: MORPH, ease: "power1.inOut" }, at);
      }
      tl.to({}, { duration: 0.8 }); // hold on the finished artwork

      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
      };
    });

    return () => mm.revert();
  }, []);

  return (
    <section id="process" aria-labelledby="process-title" className="paper-grain">
      {/* Desktop: pinned, scrubbed drawing sequence */}
      <div ref={pinRef} className="relative hidden h-screen items-center px-10 md:flex motion-reduce:hidden">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 md:grid-cols-[1fr_1fr]">
          <div>
            <p className="hand text-2xl text-brown">watch it happen</p>
            <h2 id="process-title" className="font-serif text-4xl leading-tight text-charcoal lg:text-6xl">
              From the First Line to the Final Stroke
            </h2>
            <div className="relative mt-8 h-32">
              {STAGES.map((s, i) => (
                <div key={s.n} className="stage-label absolute inset-0">
                  <p className="font-serif text-2xl text-graphite">
                    {s.n}. {s.title}
                  </p>
                  <p className="mt-2 max-w-md text-pencil">{s.text}</p>
                  <span className="sr-only">{i === 0 ? "" : ""}</span>
                </div>
              ))}
            </div>
            <ol className="mt-2 flex gap-2" aria-hidden>
              {STAGES.map((s) => (
                <li key={s.n} className={`stage-dot stage-dot-${s.n - 1} h-2 w-10 bg-graphite opacity-25`} />
              ))}
            </ol>
          </div>
          <div className="paper-sheet relative mx-auto p-3">
            <div className="relative" style={{ height: "min(74vh, 700px)", aspectRatio: `${data.w} / ${data.h}` }}>
              {STAGES.map((st, i) => (
                <StageImage
                  key={st.n}
                  index={i}
                  eager={i === 0}
                  alt={i === 0 ? "A portrait drawing taking shape in five stages, from rough construction to finished artwork" : ""}
                  className="stage-img absolute inset-0 block will-change-[opacity,transform]"
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile / reduced-motion: stacked stages, no pinning, nothing to get trapped in */}
      <div className="block px-5 py-20 md:hidden motion-reduce:block motion-reduce:px-10">
        <div className="mx-auto max-w-5xl">
          <p className="hand text-2xl text-brown">watch it happen</p>
          <h2 className="font-serif text-4xl text-charcoal">From the First Line to the Final Stroke</h2>
          <ol className="mt-10 grid gap-10 motion-reduce:md:grid-cols-2 lg:motion-reduce:grid-cols-3">
            {STAGES.map((s) => (
              <li key={s.n}>
                <div className="paper-sheet relative mx-auto max-w-[17rem] p-3" style={{ aspectRatio: `${data.w} / ${data.h}` }}>
                  <StageImage index={s.n - 1} alt={`Stage ${s.n}: ${s.title}`} className="block h-full w-full" />
                </div>
                <p className="mt-3 font-serif text-xl text-graphite">
                  {s.n}. {s.title}
                </p>
                <p className="text-pencil">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
