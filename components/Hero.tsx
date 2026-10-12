"use client";

import { useEffect, useRef, useState } from "react";
import {
	motion,
	useMotionValue,
	useReducedMotion,
	useSpring,
	useTransform,
} from "motion/react";
import { ensureGsap } from "@/lib/gsap";
import { site } from "@/lib/site";
import { useIntroDone } from "@/hooks/useIntroDone";
import { shouldUseLite } from "@/lib/device";
import { ColorPortrait, PORTRAIT_ALT, PORTRAIT_RATIO } from "./ColorPortrait";
import { Signature } from "./Signature";
import { Tools } from "./Tools";

export function Hero() {
	const root = useRef<HTMLElement>(null);
	const reduce = useReducedMotion();
	const introDone = useIntroDone();
	// Low-power devices get the still portrait instead of the 12 s animation.
	const [still, setStill] = useState(false);
	useEffect(() => setStill(shouldUseLite()), []);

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
		const fine = window.matchMedia(
			"(hover: hover) and (pointer: fine)",
		).matches;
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
			// The portrait animates itself (CSS inside the SVG) as soon as it mounts, i.e.
			// right after the intro. GSAP only handles the copy, signature and arrow.
			gsap.set(q(".hero-arrow .draw"), { strokeDashoffset: 1 });
			gsap.set(q(".sig-reveal"), { strokeDashoffset: 1 });
			gsap.set(q(".hero-copy > *"), { opacity: 0, y: 14 });
			gsap
				.timeline({ defaults: { ease: "power1.inOut" } })
				.to(
					q(".hero-copy > *"),
					{
						opacity: 1,
						y: 0,
						duration: 0.6,
						stagger: 0.12,
						ease: "power2.out",
					},
					0.4,
				)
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
					<p className="mt-5 max-w-md text-lg leading-relaxed text-pencil">
						{site.hero.sub}
					</p>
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
						className="portrait paper-sheet relative p-4 sm:p-5"
					>
						{/* Space is reserved up front; the <img> mounts after the intro so its
						    self-drawing animation starts when the page is actually visible. */}
						<div
							className="relative mx-auto max-w-full"
							style={{
								aspectRatio: PORTRAIT_RATIO,
								height: "min(70svh, 680px)",
							}}
						>
							{introDone && (
								<ColorPortrait
									mode={still ? "still" : "hero"}
									className="absolute inset-0 h-full w-full object-contain"
								/>
							)}
							<noscript>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src="/portrait/portrait-color-final.webp"
									alt={PORTRAIT_ALT}
									className="absolute inset-0 h-full w-full object-contain"
								/>
							</noscript>
						</div>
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
				<svg
					viewBox="0 0 40 70"
					className="h-14 w-8"
					fill="none"
					stroke="currentColor"
					strokeWidth={1.8}
					strokeLinecap="round"
				>
					<path
						className="draw"
						pathLength={1}
						d="M20 4 C 12 22, 28 36, 20 62"
					/>
					<path
						className="draw"
						pathLength={1}
						d="M10 52 L20 64 L30 52"
					/>
				</svg>
			</a>
		</section>
	);
}
