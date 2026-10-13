"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
	Download,
	Eraser,
	Loader2,
	PenLine,
	Redo2,
	Trash2,
	Undo2,
	Wind,
} from "lucide-react";
import { useSketchCanvas, type BrushSettings } from "@/hooks/useSketchCanvas";
import { useDrawOnView } from "@/hooks/useDrawOnView";
import {
	AUTOGRAPH_ADDED_EVENT,
	FALLBACK_NAME,
	NAME_MAX,
	type AutographCreateResponse,
	type AutographItem,
} from "@/lib/autographs";
import { apiClient } from "@/lib/api-client";
import type { ToolKind } from "@/lib/sketch";

const SHADES = [
	{ name: "2H graphite", color: "#6b665c" },
	{ name: "HB graphite", color: "#4a463f" },
	{ name: "4B graphite", color: "#2b2924" },
	{ name: "Charcoal black", color: "#191815" },
	{ name: "Sepia", color: "#7a5c3e" },
] as const;

const TOOLS: { id: ToolKind; label: string; Icon: typeof PenLine }[] = [
	{ id: "pencil", label: "Pencil", Icon: PenLine },
	{ id: "charcoal", label: "Charcoal", Icon: Wind },
	{ id: "eraser", label: "Eraser", Icon: Eraser },
];

const DEFAULT_WIDTH: Record<ToolKind, number> = {
	pencil: 3,
	charcoal: 16,
	eraser: 28,
};

type Status =
	| { kind: "idle" }
	| { kind: "sending" }
	| { kind: "empty" }
	| { kind: "done"; pending: boolean }
	| { kind: "error"; message: string };

export function Playground() {
	const [tool, setTool] = useState<ToolKind>("pencil");
	const [color, setColor] = useState<string>(SHADES[1].color);
	const [widths, setWidths] = useState<Record<ToolKind, number>>(DEFAULT_WIDTH);
	const [opacity, setOpacity] = useState(0.8);
	const [confirmClear, setConfirmClear] = useState(false);
	const [name, setName] = useState("");
	const [status, setStatus] = useState<Status>({ kind: "idle" });
	const honeypot = useRef<HTMLInputElement>(null);
	const sizeId = useId();
	const opacityId = useId();
	const nameId = useId();

	const width = widths[tool];
	const brush: BrushSettings = { tool, color, width, opacity };
	const api = useSketchCanvas(brush);
	const borderRef = useDrawOnView<SVGSVGElement>({
		duration: 1.6,
		stagger: 0.2,
	});

	// Starting a (new) signature clears the stale "still blank" / "thank you" notes.
	const isEmpty = api.isEmpty;
	useEffect(() => {
		if (!isEmpty)
			setStatus((s) =>
				s.kind === "empty" || s.kind === "done" ? { kind: "idle" } : s,
			);
	}, [isEmpty]);

	const sizeRange =
		tool === "pencil"
			? { min: 1, max: 14 }
			: tool === "charcoal"
				? { min: 8, max: 50 }
				: { min: 8, max: 80 };
	const sending = status.kind === "sending";

	async function onSubmit(ev: FormEvent<HTMLFormElement>) {
		ev.preventDefault();
		if (sending) return;
		if (api.isEmpty) {
			setStatus({ kind: "empty" });
			return;
		}
		setStatus({ kind: "sending" });
		try {
			const blob = await api.getPngBlob(1.5);
			if (!blob) throw new Error("render");

			// Instantly create an optimistic preview so user sees their autograph immediately
			const previewUrl = URL.createObjectURL(blob);
			const authorName = name.trim() || FALLBACK_NAME;
			const tempId = `temp-${Date.now()}`;
			const optimisticItem: AutographItem = {
				id: tempId,
				name: authorName,
				createdAt: new Date().toISOString(),
				w: 1200,
				h: Math.round(1200 / 1.6),
				thumbUrl: previewUrl,
				imageUrl: previewUrl,
			};

			// Immediately dispatch event to pin it to the wall
			window.dispatchEvent(
				new CustomEvent<AutographItem>(AUTOGRAPH_ADDED_EVENT, {
					detail: optimisticItem,
				}),
			);

			// Smoothly scroll down so user immediately sees their pinned autograph on the wall
			setTimeout(() => {
				const wallEl = document.getElementById("autographs");
				wallEl?.scrollIntoView({ behavior: "smooth", block: "start" });
			}, 60);

			const form = new FormData();
			form.set("image", blob, "autograph.png");
			form.set("name", name);
			form.set("website", honeypot.current?.value ?? "");

			// Send API call using axios apiClient
			const res = await apiClient.post<AutographCreateResponse>(
				"/api/autographs",
				form,
			);
			const data = res.data;
			const item: AutographItem | undefined = data?.item;
			const pending = data?.status === "pending";

			if (item && !pending) {
				// Update with real server item (includes ImageKit CDN URLs)
				window.dispatchEvent(
					new CustomEvent<AutographItem>(AUTOGRAPH_ADDED_EVENT, {
						detail: item,
					}),
				);
			}
			api.clear();
			setName("");
			setStatus({ kind: "done", pending });
		} catch (err: unknown) {
			const errorResponse = err as { response?: { data?: { message?: string } } };
			setStatus({
				kind: "error",
				message:
					errorResponse?.response?.data?.message ??
					"Couldn't reach the server. Your autograph is still here, so you can try again.",
			});
		}
	}

	return (
		<section
			id="playground"
			aria-labelledby="play-title"
			className="paper-grain px-5 py-24 md:px-10"
		>
			<div className="mx-auto max-w-5xl">
				<h2
					id="play-title"
					className="font-serif text-4xl text-charcoal md:text-5xl"
				>
					Sign the sketchbook.
				</h2>
				<p className="hand mt-2 text-2xl text-pencil">
				Your Turn to Make a Mark. Your autograph joins the wall below.
				</p>
				<p className="mt-3 max-w-2xl text-graphite">
					Draw your signature with a mouse, finger or stylus, add your name if
					you like, and send it. It is saved as an image and pinned to the
					Autograph Wall for everyone to see.
				</p>

				<div
					role="toolbar"
					aria-label="Drawing tools"
					className="mt-8 flex flex-wrap items-end gap-x-6 gap-y-4 border-b border-graphite/25 pb-4"
				>
					<div
						role="radiogroup"
						aria-label="Tool"
						className="flex gap-1"
					>
						{TOOLS.map(({ id, label, Icon }) => (
							<button
								key={id}
								type="button"
								role="radio"
								aria-checked={tool === id}
								onClick={() => setTool(id)}
								className={`flex min-h-11 items-center gap-2 rounded-sm border px-3 text-sm transition-colors ${
									tool === id
										? "border-charcoal bg-charcoal text-light"
										: "border-graphite/40 bg-light/60 hover:bg-light"
								}`}
							>
								<Icon
									size={16}
									aria-hidden
								/>{" "}
								{label}
							</button>
						))}
					</div>

					<div className="flex flex-col gap-1">
						<label
							htmlFor={sizeId}
							className="text-xs uppercase tracking-widest text-pencil"
						>
							{tool === "eraser" ? "Eraser size" : "Stroke size"} · {width}
						</label>
						<input
							id={sizeId}
							type="range"
							min={sizeRange.min}
							max={sizeRange.max}
							value={width}
							onChange={(e) =>
								setWidths((w) => ({ ...w, [tool]: Number(e.target.value) }))
							}
							className="h-11 w-40 accent-charcoal"
						/>
					</div>

					{tool === "charcoal" && (
						<div className="flex flex-col gap-1">
							<label
								htmlFor={opacityId}
								className="text-xs uppercase tracking-widest text-pencil"
							>
								Opacity · {Math.round(opacity * 100)}%
							</label>
							<input
								id={opacityId}
								type="range"
								min={0.2}
								max={1}
								step={0.05}
								value={opacity}
								onChange={(e) => setOpacity(Number(e.target.value))}
								className="h-11 w-36 accent-charcoal"
							/>
						</div>
					)}

					{tool !== "eraser" && (
						<fieldset className="flex flex-col gap-1">
							<legend className="mb-1 text-xs uppercase tracking-widest text-pencil">
								Graphite shade
							</legend>
							<div className="flex gap-1">
								{SHADES.map((s) => (
									<button
										key={s.color}
										type="button"
										aria-label={s.name}
										aria-pressed={color === s.color}
										title={s.name}
										onClick={() => setColor(s.color)}
										className="grid h-11 w-11 place-items-center"
									>
										<span
											className={`block h-7 w-7 rounded-full border-2 ${color === s.color ? "border-gold ring-2 ring-charcoal" : "border-light"}`}
											style={{ backgroundColor: s.color }}
										/>
									</button>
								))}
							</div>
						</fieldset>
					)}
				</div>

				<div
					className="mt-4 flex flex-wrap items-center gap-2"
					role="group"
					aria-label="Canvas actions"
				>
					<ActionButton
						onClick={api.undo}
						disabled={!api.canUndo}
						label="Undo"
						Icon={Undo2}
					/>
					<ActionButton
						onClick={api.redo}
						disabled={!api.canRedo}
						label="Redo"
						Icon={Redo2}
					/>
					<ActionButton
						onClick={() => void api.exportPng()}
						disabled={api.isEmpty}
						label="Save a copy"
						Icon={Download}
					/>
					{confirmClear ? (
						<span
							role="alertdialog"
							aria-label="Confirm clear"
							className="flex items-center gap-2 rounded-sm border border-graphite/50 bg-light px-3 py-1 text-sm"
						>
							Start over?
							<button
								type="button"
								onClick={() => {
									api.clear();
									setConfirmClear(false);
									setStatus({ kind: "idle" });
								}}
								className="min-h-11 px-3 font-medium underline"
							>
								Yes, clear
							</button>
							<button
								type="button"
								onClick={() => setConfirmClear(false)}
								className="min-h-11 px-3 underline"
							>
								Keep it
							</button>
						</span>
					) : (
						<ActionButton
							onClick={() => setConfirmClear(true)}
							disabled={api.isEmpty}
							label="Clear"
							Icon={Trash2}
						/>
					)}
				</div>

				<div className="relative mt-6">
					<div
						ref={api.wrapRef}
						className="paper-sheet relative w-full p-0"
					>
						<canvas
							ref={api.canvasRef}
							aria-label="Autograph canvas. Press and drag with a mouse, finger or stylus to sign."
							role="img"
							className="block w-full cursor-none touch-none select-none"
							style={{ touchAction: "none" }}
							{...api.handlers}
						/>
						{/* "sign here" guide: a faint baseline and cross. Drawn in the page only, never part of the saved image. */}
						<svg
							aria-hidden
							viewBox="0 0 1000 625"
							preserveAspectRatio="none"
							className="pointer-events-none absolute inset-0 h-full w-full text-graphite/35"
							fill="none"
							stroke="currentColor"
							strokeLinecap="round"
							strokeWidth={1.4}
						>
							<path
								d="M70 470 C 300 462, 650 478, 930 466"
								strokeDasharray="2 9"
							/>
							<path d="M84 436 l22 22 M106 436 l-22 22" />
						</svg>
						<div
							ref={api.indicatorRef}
							aria-hidden
							className="pointer-events-none absolute left-0 top-0 rounded-full border border-charcoal/70 opacity-0"
							style={{
								background:
									tool === "eraser" ? "rgba(255,255,255,.35)" : "transparent",
							}}
						/>
						<svg
							ref={borderRef}
							aria-hidden
							viewBox="0 0 1000 625"
							preserveAspectRatio="none"
							className="pointer-events-none absolute inset-0 h-full w-full text-graphite/60"
							fill="none"
							stroke="currentColor"
							strokeWidth={1.6}
							strokeLinecap="round"
						>
							<path
								className="draw"
								pathLength={1}
								d="M14 18 C 300 10, 700 22, 988 12"
							/>
							<path
								className="draw"
								pathLength={1}
								d="M988 14 C 996 200, 982 420, 990 610"
							/>
							<path
								className="draw"
								pathLength={1}
								d="M988 611 C 700 618, 300 606, 12 614"
							/>
							<path
								className="draw"
								pathLength={1}
								d="M12 612 C 4 420, 18 200, 10 16"
							/>
						</svg>
					</div>
					{api.isEmpty && (
						<p className="hand pointer-events-none absolute inset-x-0 top-[26%] text-center text-3xl text-pencil/70">
							Sign here, on the line…
						</p>
					)}
				</div>

				<form
					onSubmit={onSubmit}
					noValidate
					className="mt-6 grid gap-4 md:grid-cols-[1fr_auto] md:items-end"
				>
					<div>
						<label
							htmlFor={nameId}
							className="text-xs font-medium uppercase tracking-widest text-pencil"
						>
							Your name (optional, shown under your autograph)
						</label>
						<input
							id={nameId}
							value={name}
							onChange={(e) => setName(e.target.value)}
							maxLength={NAME_MAX}
							autoComplete="name"
							placeholder="e.g. Aarav"
							className="mt-1 w-full border-b-2 border-graphite/50 bg-transparent px-1 py-2 font-hand text-2xl text-charcoal placeholder:text-pencil/60 focus:border-charcoal focus:outline-none"
						/>
					</div>
					{/* honeypot: hidden from people and screen readers; bots tend to fill it */}
					<input
						ref={honeypot}
						name="website"
						tabIndex={-1}
						autoComplete="off"
						aria-hidden="true"
						data-1p-ignore="true"
						data-lpignore="true"
						data-form-type="other"
						className="pointer-events-none absolute -left-[9999px] h-0 w-0 opacity-0"
						defaultValue=""
					/>
					<button
						type="submit"
						disabled={sending}
						className="flex min-h-12 items-center justify-center gap-2 rounded-sm bg-charcoal px-6 text-light hover:bg-graphite disabled:opacity-60"
					>
						{sending && (
							<Loader2
								size={16}
								className="animate-spin"
								aria-hidden
							/>
						)}
						{sending ? "Pinning it up…" : "Sign the wall"}
					</button>
					<p className="text-sm text-pencil md:col-span-2">
						Your autograph and name will be shown publicly on the Autograph
						Wall. Please keep it kind.
					</p>
				</form>

				<div
					aria-live="polite"
					className="mt-3 min-h-6"
				>
					{status.kind === "empty" && (
						<p
							role="status"
							className="border-l-4 border-gold pl-4 text-sm"
						>
							The page is still blank. Sign it first, then send it.
						</p>
					)}
					{status.kind === "error" && (
						<p
							role="alert"
							className="border-l-4 border-[#8a2f1d] pl-4 text-sm"
						>
							{status.message}
						</p>
					)}
					{status.kind === "done" && (
						<p
							role="status"
							className="border-l-4 border-gold pl-4 text-sm"
						>
							{status.pending ? (
								<>
									Thank you! Your autograph was saved and will appear on the
									wall once it has been approved.
								</>
							) : (
								<>
									Thank you! Your autograph is on the wall.{" "}
									<a
										href="#autographs"
										className="link-underline font-medium"
									>
										See it pinned up ↓
									</a>
								</>
							)}
						</p>
					)}
				</div>
			</div>
		</section>
	);
}

function ActionButton({
	onClick,
	disabled,
	label,
	Icon,
}: {
	onClick: () => void;
	disabled?: boolean;
	label: string;
	Icon: typeof PenLine;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			className="flex min-h-11 items-center gap-2 rounded-sm border border-graphite/40 bg-light/60 px-3 text-sm hover:bg-light disabled:cursor-not-allowed disabled:opacity-40"
		>
			<Icon
				size={16}
				aria-hidden
			/>{" "}
			{label}
		</button>
	);
}
