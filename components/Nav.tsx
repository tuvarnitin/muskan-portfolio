"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Menu, X } from "lucide-react";
import { navItems, site, type SectionId } from "@/lib/site";
import { Signature } from "./Signature";

export function Nav() {
  const [active, setActive] = useState<SectionId>("home");
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const els = navItems
      .map((n) => document.getElementById(n.id))
      .filter((e): e is HTMLElement => e !== null);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(e.target.id as SectionId);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 md:px-8"
      >
        <a href="#home" aria-label={`${site.name} — home`} className="block text-charcoal">
          <Signature className="h-10 w-auto" fontSize={56} />
        </a>

        <ul className="hidden items-center gap-7 rounded-sm bg-light/80 px-6 py-2 text-sm tracking-wide shadow-[0_2px_10px_-4px_rgba(25,24,21,.3)] backdrop-blur-[2px] md:flex">
          {navItems.map((n) => (
            <li key={n.id}>
              <a
                href={`#${n.id}`}
                aria-current={active === n.id ? "true" : undefined}
                className="link-underline py-1 text-graphite"
              >
                {active === n.id && (
                  <span aria-hidden className="hand absolute -left-3 -top-1 text-lg text-brown">
                    ✎
                  </span>
                )}
                {n.label}
              </a>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-sm bg-light/85 text-charcoal shadow md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
            animate={reduce ? { opacity: 1 } : { clipPath: "inset(0 0 0% 0)" }}
            exit={reduce ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="paper-grain absolute inset-x-3 top-16 rounded-sm p-6 shadow-xl md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {navItems.map((n) => (
                <li key={n.id}>
                  <a
                    href={`#${n.id}`}
                    onClick={() => setOpen(false)}
                    aria-current={active === n.id ? "true" : undefined}
                    className="block border-b border-dashed border-pencil/40 py-3 font-serif text-2xl text-charcoal"
                  >
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
