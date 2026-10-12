/**
 * The colour ink-and-wash portrait used by the intro and the hero.
 *
 * The SVG animates itself with CSS (tones bloom in, then every contour is inked), so it is
 * served as an <img>: nothing leaks into the page's CSS and the 1 MB of path data never
 * enters the JS bundle. The animation starts the moment the <img> mounts, so callers mount
 * it exactly when it should start playing.
 *
 *   intro  ~4.4 s cut   (portrait-color-intro.svg, --s:.36)
 *   hero   ~12 s cut    (portrait-color.svg, --s:1 -- change `--s` in the file to retime)
 *   still  final frame  (portrait-color-final.webp, low-power devices)
 *
 * Intro timing lives in INTRO_PORTRAIT_SECONDS (components/Intro.tsx): 12.1 s x --s.
 */
const SRC = {
	hero: "/portrait/portrait-color.svg",
	intro: "/portrait/portrait-color-intro.svg",
	still: "/portrait/portrait-color-final.webp",
} as const;

export type PortraitMode = keyof typeof SRC;

/** width / height of the artwork, for reserving space before it mounts. */
export const PORTRAIT_RATIO = "884 / 1536";

export const PORTRAIT_ALT =
	"Colour portrait of a young woman looking up, flowers in her hair, drawn in ink and wash";

/** Warm the cache for a later mode without starting any animation. */
export function prefetchPortrait(mode: PortraitMode): void {
	const img = new Image();
	img.src = SRC[mode];
}

export function ColorPortrait({
	mode,
	className,
	alt = PORTRAIT_ALT,
	eager = false,
	replayId,
}: {
	mode: PortraitMode;
	className?: string;
	alt?: string;
	eager?: boolean;
	replayId?: number;
}) {
	const src = replayId ? `${SRC[mode]}?v=${replayId}` : SRC[mode];
	return (
		// eslint-disable-next-line @next/next/no-img-element -- animated SVG: next/image would strip the animation
		<img
			src={src}
			alt={alt}
			width={884}
			height={1536}
			decoding="async"
			fetchPriority={eager ? "high" : "auto"}
			draggable={false}
			className={className}
		/>
	);
}
