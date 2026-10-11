"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ensureGsap } from "@/lib/gsap";
import { site } from "@/lib/site";
import { PortraitSVG } from "./PortraitSVG";
import { Signature } from "./Signature";

const SEEN_KEY = "muskan:intro-seen";
export const REPLAY_EVENT = "muskan:replay-intro";
export const INTRO_DONE_EVENT = "muskan:intro-done";

function markDone(): void {
  document.documentElement.dataset.intro = "done";
  window.dispatchEvent(new Event(INTRO_DONE_EVENT));
}

type Phase = "covering" | "playing" | "done";

interface NavigatorHints extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

function shouldUseLite(): boolean {
  const n = navigator as NavigatorHints;
  return (
    (n.deviceMemory !== undefined && n.deviceMemory <= 2) ||
    (n.hardwareConcurrency !== undefined && n.hardwareConcurrency <= 2) ||
    n.connection?.saveData === true
  );
}

/**
 * Opening sequence (~2.8s). Server markup covers the page so first-time visitors never
 * see a flash of the site; returning visitors (same session) and reduced-motion users
 * have it removed immediately on mount. <noscript> in layout hides it without JS.
 */
export function Intro() {
  const [phase, setPhase] = useState<Phase>("covering");
  const rootRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const ctxRef = useRef<gsap.Context | null>(null);

  const finish = useCallback(() => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* storage may be unavailable; intro simply may replay */
    }
    tlRef.current?.kill();
    ctxRef.current?.revert();
    ctxRef.current = null;
    markDone();
    setPhase("done");
  }, []);

  const play = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const gsap = ensureGsap();
    const lite = shouldUseLite();
    setPhase("playing");

    ctxRef.current?.revert();
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);
      const paths = (sel: string) => q(`${sel} .draw`);
      gsap.set(q(".draw"), { strokeDashoffset: 1 });
      gsap.set(q(".sig-reveal"), { strokeDashoffset: 1 });
      gsap.set(q(".intro-tag"), { opacity: 0, y: 8 });
      gsap.set(q(".intro-label"), { opacity: 0 });

      const tl = gsap.timeline({ onComplete: finish });
      tlRef.current = tl;
      tl.fromTo(q(".intro-paper"), { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" })
        .to(q(".intro-label"), { opacity: 1, duration: 0.3 }, 0.1);

      if (lite) {
        tl.set(q(".draw"), { strokeDashoffset: 0 })
          .to(q(".sig-reveal"), { strokeDashoffset: 0, duration: 0.5 }, "<")
          .to(q(".intro-tag"), { opacity: 1, y: 0, duration: 0.3 }, "<")
          .to({}, { duration: 0.4 });
      } else {
        tl.to(paths(".layer-construction"), { strokeDashoffset: 0, duration: 0.5, stagger: 0.05, ease: "power1.inOut" }, 0.3)
          .to(paths(".layer-outline"), { strokeDashoffset: 0, duration: 0.6, stagger: 0.08, ease: "power1.inOut" }, 0.6)
          .to(paths(".layer-details"), { strokeDashoffset: 0, duration: 0.4, stagger: 0.04 }, 1.0)
          .to(paths(".layer-shade1"), { strokeDashoffset: 0, duration: 0.5 }, 1.2)
          .to(paths(".layer-shade2"), { strokeDashoffset: 0, duration: 0.5 }, 1.4)
          .to(paths(".layer-shade3"), { strokeDashoffset: 0, duration: 0.5 }, 1.6)
          .to(q(".sig-reveal"), { strokeDashoffset: 0, duration: 0.6, ease: "power1.inOut" }, 1.8)
          .to(q(".intro-tag"), { opacity: 1, y: 0, duration: 0.4 }, 2.1);
      }
      // Stage 6: the sheet turns away to reveal the site.
      tl.to(q(".intro-paper"), {
        yPercent: -105,
        rotate: -2.5,
        transformOrigin: "50% 100%",
        duration: 0.55,
        ease: "power3.in",
      }, "+=0.25");
    }, root);

    ctxRef.current = ctx;
  }, [finish]);

  // First mount: decide whether to play
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      seen = false;
    }
    if (reduced || seen) {
      markDone();
      setPhase("done");
      return;
    }
    play();
    return () => {
      tlRef.current?.kill();
      ctxRef.current?.revert();
    };
  }, [play]);

  // Replay support (footer button)
  useEffect(() => {
    const onReplay = () => {
      try {
        sessionStorage.removeItem(SEEN_KEY);
      } catch {
        /* ignore */
      }
      delete document.documentElement.dataset.intro;
      setPhase("covering");
      requestAnimationFrame(() => play());
    };
    window.addEventListener(REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_EVENT, onReplay);
  }, [play]);

  if (phase === "done") return null;

  return (
    <div
      ref={rootRef}
      className="intro-overlay fixed inset-0 z-[100] overflow-hidden"
      role="dialog"
      aria-label="Introduction"
      aria-live="polite"
    >
      <div className="intro-paper paper-grain absolute inset-0 flex flex-col items-center justify-center px-6 text-graphite">
        <p className="intro-label hand absolute top-8 text-xl text-pencil">Sharpening the pencil…</p>
        <PortraitSVG className="h-[52vh] max-h-[460px] w-auto text-graphite" />
        <Signature className="-mt-4 h-20 w-auto text-charcoal" />
        <p className="intro-tag font-serif text-lg italic text-pencil">{site.tagline}</p>
        <button
          type="button"
          onClick={finish}
          className="absolute bottom-6 right-6 rounded-sm border border-graphite/60 bg-light/70 px-4 py-2 text-sm tracking-wide text-graphite hover:bg-light"
        >
          Skip intro
        </button>
      </div>
    </div>
  );
}
