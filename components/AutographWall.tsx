"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
	AUTOGRAPH_ADDED_EVENT,
	autographImageUrl,
	type AutographItem,
	type AutographListResponse,
} from "@/lib/autographs";
import { apiClient } from "@/lib/api-client";

const PAGE_SIZE = 12;

/** Merge lists, drop duplicates, keep newest first (ids sort chronologically). */
function merge(
	a: readonly AutographItem[],
	b: readonly AutographItem[],
): AutographItem[] {
	const byId = new Map<string, AutographItem>();
	for (const it of [...a, ...b]) byId.set(it.id, it);
	return [...byId.values()].sort((x, y) => (x.id < y.id ? 1 : -1));
}

/** Stable little tilt per sheet (-2.2deg to 2.2deg) so the wall looks hand-pinned, not gridded. */
function tiltFor(id: string): number {
	let n = 0;
	for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 97;
	return ((n % 9) - 4) * 0.55;
}

const fmtDate = (iso: string): string => {
	const d = new Date(iso);
	return Number.isNaN(d.getTime())
		? ""
		: new Intl.DateTimeFormat(undefined, {
				day: "numeric",
				month: "short",
				year: "numeric",
			}).format(d);
};

type LoadState = "idle" | "loading" | "ready" | "error";

export function AutographWall() {
	const sectionRef = useRef<HTMLElement>(null);
	const started = useRef(false);
	const [items, setItems] = useState<AutographItem[]>([]);
	const [cursor, setCursor] = useState<string | null>(null);
	const [state, setState] = useState<LoadState>("idle");
	const [loadingMore, setLoadingMore] = useState(false);
	const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
	const [open, setOpen] = useState<AutographItem | null>(null);

	const load = useCallback(async (before?: string) => {
		if (before) setLoadingMore(true);
		else setState("loading");
		try {
			const res = await apiClient.get<AutographListResponse>("/api/autographs", {
				params: {
					limit: PAGE_SIZE,
					...(before ? { before } : {}),
				},
			});
			const data = res.data;
			setItems((prev) => merge(prev, data.items));
			setCursor(data.nextCursor);
			setState("ready");
		} catch {
			setState("error");
		} finally {
			setLoadingMore(false);
		}
	}, []);

	// Fetch only when the section is near the viewport, so the wall never costs anything on first load.
	useEffect(() => {
		const el = sectionRef.current;
		if (!el) return;
		const start = () => {
			if (started.current) return;
			started.current = true;
			void load();
		};
		if (typeof IntersectionObserver === "undefined") {
			start();
			return;
		}
		const io = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					start();
					io.disconnect();
				}
			},
			{ rootMargin: "700px 0px" },
		);
		io.observe(el);
		return () => io.disconnect();
	}, [load]);

	// A signature just sent from the sign-here section appears immediately, without a reload.
	useEffect(() => {
		const onAdded = (e: Event) => {
			const item = (e as CustomEvent<AutographItem>).detail;
			if (!item?.id) return;

			// If the wall hasn't loaded other items yet, kick off loading in the background
			if (!started.current) {
				started.current = true;
				void load();
			}
			setState("ready");

			setItems((prev) => {
				// If server item arrived, replace matching temporary optimistic item
				const filtered = item.id.startsWith("temp-")
					? prev
					: prev.filter(
							(x) =>
								!x.id.startsWith("temp-") ||
								(x.name !== item.name && x.id !== item.id),
						);
				return merge(filtered, [item]);
			});
			setFresh((prev) => new Set(prev).add(item.id));

			// Instantly scroll smoothly to the newly pinned autograph so the user sees it immediately
			setTimeout(() => {
				const card = document.getElementById(`autograph-${item.id}`);
				if (card) {
					card.scrollIntoView({ behavior: "smooth", block: "center" });
				} else {
					const wall = document.getElementById("autographs");
					wall?.scrollIntoView({ behavior: "smooth", block: "start" });
				}
			}, 80);
		};
		window.addEventListener(AUTOGRAPH_ADDED_EVENT, onAdded);
		return () => window.removeEventListener(AUTOGRAPH_ADDED_EVENT, onAdded);
	}, [load]);

	return (
		<section
			ref={sectionRef}
			id="autographs"
			aria-labelledby="wall-title"
			className="paper-grain px-5 py-24 md:px-10"
		>
			<div className="mx-auto max-w-6xl">
				<p className="hand text-2xl text-brown">pinned by visitors</p>
				<h2
					id="wall-title"
					className="font-serif text-4xl text-charcoal md:text-5xl"
				>
					The Autograph Wall
				</h2>
				<p className="mt-3 max-w-xl text-graphite">
					Every signature left in the sketchbook, newest first.{" "}
					<a
						href="#playground"
						className="link-underline font-medium text-charcoal"
					>
						Add yours
					</a>
					.
				</p>

				<div
					aria-live="polite"
					className="mt-10"
				>
					{(state === "idle" || state === "loading") && items.length === 0 && (
						<ul
							aria-busy="true"
							aria-label="Loading autographs"
							className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3"
						>
							{Array.from({ length: 6 }, (_, i) => (
								<li
									key={i}
									className="paper-sheet p-4 motion-safe:animate-pulse"
								>
									<div className="aspect-8/5 bg-aged/60" />
									<div className="mt-4 h-5 w-1/3 bg-aged/60" />
								</li>
							))}
						</ul>
					)}

					{state === "error" && items.length === 0 && (
						<div
							role="alert"
							className="border-l-4 border-[#8a2f1d] pl-4"
						>
							<p>The wall couldn&apos;t be loaded right now.</p>
							<button
								type="button"
								onClick={() => void load()}
								className="mt-2 min-h-11 underline"
							>
								Try again
							</button>
						</div>
					)}

					{state === "ready" && items.length === 0 && (
						<p className="border-l-4 border-gold pl-4">
							The wall is empty so far.{" "}
							<a
								href="#playground"
								className="link-underline font-medium"
							>
								Be the first to sign
							</a>
							.
						</p>
					)}

					{items.length > 0 && (
						<>
							<p className="sr-only">
								Showing {items.length} autograph{items.length === 1 ? "" : "s"}
							</p>
							<ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
								{items.map((it) => (
									<li
										key={it.id}
										id={`autograph-${it.id}`}
										className={`autograph-in transition-all duration-500 ${
											fresh.has(it.id)
												? "ring-2 ring-gold/90 ring-offset-4 ring-offset-[#FAF7F0] rounded-sm"
												: ""
										}`}
										style={{ transform: `rotate(${tiltFor(it.id)}deg)` }}
									>
										<button
											type="button"
											onClick={() => setOpen(it)}
											className="paper-sheet group relative block w-full p-4 pb-3 text-left transition-transform duration-300 hover:-translate-y-1 motion-reduce:transition-none"
										>
											<span
												aria-hidden
												className="absolute left-1/2 top-1.5 h-3 w-3 -translate-x-1/2 rounded-full bg-gold shadow-[0_1px_2px_rgba(25,24,21,.45)]"
											/>
											{fresh.has(it.id) && (
												<span className="hand absolute right-3 top-2 rotate-6 text-lg text-brown font-medium animate-pulse">
													just signed
												</span>
											)}
											<img
												src={autographImageUrl(it.id, "thumb", it)}
												alt={`Autograph by ${it.name}`}
												width={480}
												height={Math.round((480 * it.h) / it.w)}
												loading="lazy"
												decoding="async"
												draggable={false}
												className="mt-3 block h-auto w-full bg-light"
												style={{ aspectRatio: `${it.w} / ${it.h}` }}
											/>
											<span className="mt-3 flex items-baseline justify-between gap-3">
												<span className="hand truncate text-2xl text-charcoal">
													{it.name}
												</span>
												<span className="shrink-0 text-xs text-pencil">
													{fmtDate(it.createdAt)}
												</span>
											</span>
										</button>
									</li>
								))}
							</ul>

							{cursor && (
								<div className="mt-12 text-center">
									<button
										type="button"
										disabled={loadingMore}
										onClick={() => void load(cursor)}
										className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-graphite/50 bg-light/60 px-6 hover:bg-light disabled:opacity-60"
									>
										{loadingMore && (
											<Loader2
												size={16}
												className="animate-spin"
												aria-hidden
											/>
										)}
										{loadingMore ? "Turning the page…" : "Show more autographs"}
									</button>
									{state === "error" && (
										<p
											role="alert"
											className="mt-3 text-sm text-[#8a2f1d]"
										>
											Couldn&apos;t load more. Please try again.
										</p>
									)}
								</div>
							)}
						</>
					)}
				</div>
			</div>

			{open && (
				<Viewer
					item={open}
					onClose={() => setOpen(null)}
				/>
			)}
		</section>
	);
}

/** Large view of one autograph. Uses the native <dialog> (focus trap, Escape, and focus restore come built in). */
function Viewer({
	item,
	onClose,
}: {
	item: AutographItem;
	onClose: () => void;
}) {
	const ref = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		const d = ref.current;
		if (d && !d.open) d.showModal();
		const root = document.documentElement;
		const prev = root.style.overflow;
		root.style.overflow = "hidden"; // no background scroll while open
		return () => {
			root.style.overflow = prev;
		};
	}, []);

	return (
		<dialog
			ref={ref}
			onClose={onClose}
			onClick={(e) => {
				if (e.target === ref.current) ref.current?.close(); // click on the dimmed backdrop
			}}
			aria-label={`Autograph by ${item.name}`}
			className="m-auto w-[min(94vw,1000px)] max-w-none overflow-visible bg-transparent p-0 backdrop:bg-charcoal/75"
		>
			<div className="paper-sheet relative p-4 md:p-7">
				<button
					type="button"
					onClick={() => ref.current?.close()}
					aria-label="Close"
					className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-sm bg-light/90 text-charcoal hover:bg-light"
				>
					<X
						size={20}
						aria-hidden
					/>
				</button>
				<img
					src={autographImageUrl(item.id, "full", item)}
					alt={`Autograph by ${item.name}`}
					width={item.w}
					height={item.h}
					decoding="async"
					className="mx-auto block h-auto max-h-[72vh] w-auto max-w-full bg-light"
				/>
				<p className="mt-4 flex items-baseline justify-between gap-4">
					<span className="hand text-3xl text-charcoal">{item.name}</span>
					<span className="text-sm text-pencil">{fmtDate(item.createdAt)}</span>
				</p>
			</div>
		</dialog>
	);
}
