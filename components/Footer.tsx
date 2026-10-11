"use client";

import { navItems, site } from "@/lib/site";
import { useDrawOnView } from "@/hooks/useDrawOnView";
import { REPLAY_EVENT } from "./Intro";
import { Signature } from "./Signature";

export function Footer() {
	const ref = useDrawOnView<HTMLElement>({
		duration: 1.4,
		stagger: 0.15,
		start: "top 90%",
	});
	const socials = site.socials.filter((s) => s.href);
	const links = navItems.filter((n) => n.id !== "process");

	return (
		<footer
			ref={ref}
			className="paper-grain relative px-5 pb-10 pt-16 md:px-10"
		>
			<svg
				aria-hidden
				viewBox="0 0 1000 12"
				preserveAspectRatio="none"
				className="absolute inset-x-0 top-0 h-3 w-full text-graphite/60"
				fill="none"
				stroke="currentColor"
				strokeWidth={1.5}
				strokeLinecap="round"
			>
				<path
					className="draw"
					pathLength={1}
					d="M0 6 C 200 1, 400 10, 600 5 S 900 8, 1000 4"
				/>
			</svg>
			<div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[1.2fr_1fr]">
				<div>
					<p className="font-serif text-2xl italic text-graphite">
						{site.tagline}
					</p>
					<Signature className="mt-2 h-20 w-auto text-charcoal" />
					<p className="hand mt-4 text-2xl text-pencil">
						Have a face in mind? Let&apos;s turn it into a sketch.
					</p>
					<a
						href="#contact"
						className="link-underline mt-2 inline-block min-h-11 py-2 font-medium text-charcoal"
					>
						Commission a sketch →
					</a>
				</div>
				<nav
					aria-label="Footer"
					className="flex flex-col gap-6 text-sm"
				>
					<ul className="flex flex-wrap gap-x-6 gap-y-1">
						{links.map((n) => (
							<li key={n.id}>
								<a
									href={`#${n.id}`}
									className="link-underline inline-block min-h-11 py-3"
								>
									{n.label}
								</a>
							</li>
						))}
					</ul>
					{socials.length > 0 && (
						<ul className="flex flex-wrap gap-x-6">
							{socials.map((s) => (
								<li key={s.label}>
									<a
										href={s.href}
										rel="noopener noreferrer"
										className="link-underline inline-block min-h-11 py-3"
									>
										{s.label}
									</a>
								</li>
							))}
						</ul>
					)}
					<button
						type="button"
						onClick={() => window.dispatchEvent(new Event(REPLAY_EVENT))}
						className="min-h-11 self-start underline"
					>
						Replay the intro
					</button>
				</nav>
			</div>
			<p className="mx-auto mt-10 max-w-5xl text-xs text-pencil">
				© {new Date().getFullYear()} {site.name}. All artwork belongs to the
				artist.
			</p>
		</footer>
	);
}
