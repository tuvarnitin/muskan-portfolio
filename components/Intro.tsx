"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ensureGsap } from "@/lib/gsap";
import { site } from "@/lib/site";
import { shouldUseLite } from "@/lib/device";
import {
	ColorPortrait,
	PORTRAIT_RATIO,
	prefetchPortrait,
} from "./ColorPortrait";
import { Signature } from "./Signature";

const SEEN_KEY = "muskan:intro-seen";
export const REPLAY_EVENT = "muskan:replay-intro";
export const INTRO_DONE_EVENT = "muskan:intro-done";

function markDone(): void {
	document.documentElement.dataset.intro = "done";
	window.dispatchEvent(new Event(INTRO_DONE_EVENT));
}

type Phase = "covering" | "playing" | "done";

/**
 * How long the colour portrait takes to draw itself in the intro (seconds). It is the
 * 12.1 s animation in public/portrait/portrait-color-intro.svg scaled by its `--s:.36`;
 * change both together to retime the intro.
 */
const INTRO_PORTRAIT_SECONDS = 4.4;

/**
 * Opening sequence (~5.3s, skippable). Server markup covers the page so first-time visitors never
 * see a flash of the site; returning visitors (same session) and reduced-motion users
 * have it removed immediately on mount. <noscript> in layout hides it without JS.
 */
export function Intro() {
	const [phase, setPhase] = useState<Phase>("covering");
	// The portrait <img> is mounted only when the sequence starts, because its CSS
	// animation begins the moment it loads.
	const [portrait, setPortrait] = useState<"off" | "anim" | "still">("off");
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
		setPortrait("off");
		setPhase("done");
	}, []);

	const play = useCallback(() => {
		const root = rootRef.current;
		if (!root) return;
		const gsap = ensureGsap();
		const lite = shouldUseLite();
		setPhase("playing");
		setPortrait(lite ? "still" : "anim");

		ctxRef.current?.revert();
		const ctx = gsap.context(() => {
			const q = gsap.utils.selector(root);
			gsap.set(q(".sig-reveal, .sig-flourish"), { strokeDashoffset: 1 });
			gsap.set(q(".intro-tag"), { opacity: 0, y: 8 });
			gsap.set(q(".intro-label"), { opacity: 0 });

			const tl = gsap.timeline({ onComplete: finish });
			tlRef.current = tl;
			tl.fromTo(
				q(".intro-paper"),
				{ opacity: 0, scale: 1.04 },
				{ opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" },
			).to(q(".intro-label"), { opacity: 1, duration: 0.3 }, 0.1);

			if (lite) {
				// Still portrait: no drawing, just the signature and tagline.
				tl.to(q(".sig-reveal, .sig-flourish"), { strokeDashoffset: 0, duration: 0.5 }, 0.4)
					.to(q(".intro-tag"), { opacity: 1, y: 0, duration: 0.3 }, 0.6)
					.to({}, { duration: 0.4 });
			} else {
				// The portrait draws itself (CSS animation inside the SVG). The signature
				// and tagline follow as it finishes.
				tl.to(
					q(".sig-reveal, .sig-flourish"),
					{ strokeDashoffset: 0, duration: 0.7, ease: "power1.inOut" },
					INTRO_PORTRAIT_SECONDS - 0.9,
				).to(
					q(".intro-tag"),
					{ opacity: 1, y: 0, duration: 0.4 },
					INTRO_PORTRAIT_SECONDS - 0.4,
				);
				// Warm the cache for the hero's longer version without competing with
				// the intro download.
				tl.call(() => prefetchPortrait("hero"), [], 1.5);
			}
			// Stage 6: the sheet turns away to reveal the site.
			tl.to(
				q(".intro-paper"),
				{
					yPercent: -105,
					rotate: -2.5,
					transformOrigin: "50% 100%",
					duration: 0.55,
					ease: "power3.in",
				},
				"+=0.25",
			);
		}, root);

		ctxRef.current = ctx;
	}, [finish]);

	// First mount: decide whether to play
	useEffect(() => {
		const reduced = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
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
			setPortrait("off");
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
				<p className="intro-label hand absolute top-8 text-xl text-pencil">
					Sharpening the pencil…
				</p>
				<div
					className="intro-portrait relative h-[54vh] max-h-[500px] shadow-[0_14px_34px_-14px_rgba(25,24,21,0.5)]"
					style={{ aspectRatio: PORTRAIT_RATIO }}
				>
					{portrait !== "off" && (
						<ColorPortrait
							mode={portrait === "still" ? "still" : "intro"}
							className="absolute inset-0 h-full w-full object-contain"
							eager
						/>
					)}
				</div>
				<Signature className="mt-1 h-20 w-auto text-charcoal" />
				<p className="intro-tag font-serif text-lg italic text-pencil">
					{site.tagline}
				</p>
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
