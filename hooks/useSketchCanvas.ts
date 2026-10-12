"use client";

import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
} from "react";
import {
	LOGICAL_H,
	LOGICAL_W,
	PAPER_COLOR,
	doodlePoints,
	drawStroke,
	renderAll,
	type SketchPoint,
	type Stroke,
	type ToolKind,
} from "@/lib/sketch";

export interface BrushSettings {
	tool: ToolKind;
	color: string;
	width: number; // logical units
	opacity: number;
}

export interface SketchApi {
	canvasRef: RefObject<HTMLCanvasElement | null>;
	wrapRef: RefObject<HTMLDivElement | null>;
	handlers: {
		onPointerDown: (e: ReactPointerEvent<HTMLCanvasElement>) => void;
		onPointerMove: (e: ReactPointerEvent<HTMLCanvasElement>) => void;
		onPointerUp: (e: ReactPointerEvent<HTMLCanvasElement>) => void;
		onPointerCancel: (e: ReactPointerEvent<HTMLCanvasElement>) => void;
		onPointerLeave: () => void;
		onContextMenu: (e: React.MouseEvent) => void;
	};
	indicatorRef: RefObject<HTMLDivElement | null>;
	canUndo: boolean;
	canRedo: boolean;
	isEmpty: boolean;
	undo: () => void;
	redo: () => void;
	clear: () => void;
	exportPng: () => Promise<void>;
	/** Render the drawing on the paper colour as a PNG blob (scale 1 = 1000x625). */
	getPngBlob: (scale?: number) => Promise<Blob | null>;
	addDoodle: () => void;
}

/**
 * Canvas drawing engine. The stroke history (typed `Stroke[]`) is the single source of truth:
 * the visible canvas is just a cache of replaying it, so undo/redo, resizing and PNG export
 * all re-render from data and the eraser behaves identically everywhere.
 */
export function useSketchCanvas(brush: BrushSettings): SketchApi {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const wrapRef = useRef<HTMLDivElement | null>(null);
	const indicatorRef = useRef<HTMLDivElement | null>(null);

	const brushRef = useRef(brush);
	brushRef.current = brush;

	const strokes = useRef<Stroke[]>([]);
	const redoStack = useRef<Stroke[]>([]);
	const current = useRef<Stroke | null>(null);
	const activePointer = useRef<number | null>(null);
	const nextId = useRef(1);
	const rafDoodle = useRef<number | null>(null);
	const [counts, setCounts] = useState({ undo: 0, redo: 0 });

	const sync = useCallback(
		() =>
			setCounts({
				undo: strokes.current.length,
				redo: redoStack.current.length,
			}),
		[],
	);

	/** Map logical -> device pixels using the canvas's current size. */
	const applyTransform = useCallback(
		(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
			const s = canvas.width / LOGICAL_W;
			ctx.setTransform(s, 0, 0, s, 0, 0);
		},
		[],
	);

	const redraw = useCallback(() => {
		const canvas = canvasRef.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !ctx) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		applyTransform(ctx, canvas);
		renderAll(ctx, strokes.current);
		if (current.current) drawStroke(ctx, current.current);
	}, [applyTransform]);

	// Responsive sizing + DPR; keeps the drawing because it replays from history
	useEffect(() => {
		const wrap = wrapRef.current;
		const canvas = canvasRef.current;
		if (!wrap || !canvas) return;
		const resize = () => {
			const dpr = Math.min(window.devicePixelRatio || 1, 3);
			const cssW = wrap.clientWidth;
			if (cssW === 0) return;
			const cssH = (cssW * LOGICAL_H) / LOGICAL_W;
			canvas.style.height = `${cssH}px`;
			canvas.width = Math.round(cssW * dpr);
			canvas.height = Math.round(cssH * dpr);
			redraw();
		};
		resize();
		const ro = new ResizeObserver(resize);
		ro.observe(wrap);
		return () => ro.disconnect();
	}, [redraw]);

	useEffect(
		() => () => {
			if (rafDoodle.current !== null) cancelAnimationFrame(rafDoodle.current);
		},
		[],
	);

	const toLogical = useCallback(
		(e: {
			clientX: number;
			clientY: number;
			pressure?: number;
			pointerType?: string;
		}): SketchPoint => {
			const canvas = canvasRef.current;
			const r = canvas?.getBoundingClientRect();
			if (!r || r.width === 0) return { x: 0, y: 0, p: 0.5 };
			const hasPressure =
				e.pointerType === "pen" ||
				(e.pointerType === "touch" &&
					(e.pressure ?? 0) > 0 &&
					e.pressure !== 0.5);
			return {
				x: ((e.clientX - r.left) / r.width) * LOGICAL_W,
				y: ((e.clientY - r.top) / r.height) * LOGICAL_H,
				p: hasPressure && e.pressure ? e.pressure : 0.5,
			};
		},
		[],
	);

	const moveIndicator = useCallback(
		(e: { clientX: number; clientY: number; pointerType: string }) => {
			const ind = indicatorRef.current;
			const canvas = canvasRef.current;
			if (!ind || !canvas) return;
			if (e.pointerType === "touch") {
				ind.style.opacity = "0";
				return;
			}
			const r = canvas.getBoundingClientRect();
			const size = Math.max(6, brushRef.current.width * (r.width / LOGICAL_W));
			ind.style.opacity = "1";
			ind.style.width = ind.style.height = `${size}px`;
			ind.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`;
		},
		[],
	);

	const commit = useCallback(() => {
		if (current.current) {
			strokes.current.push(current.current);
			redoStack.current = [];
			current.current = null;
			sync();
		}
		activePointer.current = null;
	}, [sync]);

	const onPointerDown = useCallback(
		(e: ReactPointerEvent<HTMLCanvasElement>) => {
			if (e.pointerType === "mouse" && e.button !== 0) return;
			if (rafDoodle.current !== null) {
				cancelAnimationFrame(rafDoodle.current);
				rafDoodle.current = null;
				commit();
			}
			const canvas = e.currentTarget;
			try {
				canvas.setPointerCapture(e.pointerId);
			} catch {
				// Some browsers / devices throw if capture is not supported or already released
			}
			activePointer.current = e.pointerId;
			const b = brushRef.current;
			const pt = toLogical(e);
			current.current = {
				id: nextId.current++,
				tool: b.tool,
				color: b.color,
				width: b.width,
				opacity: b.opacity,
				points: [pt],
			};
			const ctx = canvas.getContext("2d");
			if (ctx) {
				applyTransform(ctx, canvas);
				drawStroke(ctx, current.current, 0);
			}
			moveIndicator(e);
		},
		[applyTransform, commit, moveIndicator, toLogical],
	);

	const onPointerMove = useCallback(
		(e: ReactPointerEvent<HTMLCanvasElement>) => {
			moveIndicator(e);
			const stroke = current.current;
			if (!stroke || activePointer.current !== e.pointerId) return;
			const canvas = e.currentTarget;
			const ctx = canvas.getContext("2d");
			if (!ctx) return;
			const native = e.nativeEvent;
			const events =
				typeof native.getCoalescedEvents === "function"
					? native.getCoalescedEvents()
					: [];
			const list = events.length > 0 ? events : [native];
			const from = stroke.points.length;
			for (const ev of list) stroke.points.push(toLogical(ev));
			applyTransform(ctx, canvas);
			drawStroke(ctx, stroke, from);
		},
		[applyTransform, moveIndicator, toLogical],
	);

	const onPointerUp = useCallback(
		(e: ReactPointerEvent<HTMLCanvasElement>) => {
			if (activePointer.current !== e.pointerId) return;
			try {
				if (e.currentTarget.hasPointerCapture(e.pointerId))
					e.currentTarget.releasePointerCapture(e.pointerId);
			} catch {
				// Ignore release errors
			}
			commit();
		},
		[commit],
	);

	const onPointerCancel = onPointerUp;

	// Listen to window pointerup so releasing pointer outside the canvas boundaries still commits the stroke
	useEffect(() => {
		const handleGlobalPointerUp = (e: PointerEvent) => {
			if (activePointer.current !== null && e.pointerId === activePointer.current) {
				commit();
			}
		};
		window.addEventListener("pointerup", handleGlobalPointerUp);
		window.addEventListener("pointercancel", handleGlobalPointerUp);
		return () => {
			window.removeEventListener("pointerup", handleGlobalPointerUp);
			window.removeEventListener("pointercancel", handleGlobalPointerUp);
		};
	}, [commit]);

	const onPointerLeave = useCallback(() => {
		if (indicatorRef.current) indicatorRef.current.style.opacity = "0";
	}, []);

	const undo = useCallback(() => {
		const s = strokes.current.pop();
		if (!s) return;
		redoStack.current.push(s);
		redraw();
		sync();
	}, [redraw, sync]);

	const redo = useCallback(() => {
		const s = redoStack.current.pop();
		if (!s) return;
		strokes.current.push(s);
		redraw();
		sync();
	}, [redraw, sync]);

	const clear = useCallback(() => {
		strokes.current = [];
		redoStack.current = [];
		current.current = null;
		redraw();
		sync();
	}, [redraw, sync]);

	const getPngBlob = useCallback(async (scale = 2): Promise<Blob | null> => {
		if (current.current) {
			commit();
		}
		const W = Math.round(LOGICAL_W * scale);
		const H = Math.round(LOGICAL_H * scale);
		// Strokes go on a transparent layer first so the eraser can't punch holes in the paper colour.
		const layer = document.createElement("canvas");
		layer.width = W;
		layer.height = H;
		const lctx = layer.getContext("2d");
		const out = document.createElement("canvas");
		out.width = W;
		out.height = H;
		const octx = out.getContext("2d");
		if (!lctx || !octx) return null;
		lctx.setTransform(scale, 0, 0, scale, 0, 0);
		renderAll(lctx, strokes.current);
		octx.fillStyle = PAPER_COLOR;
		octx.fillRect(0, 0, W, H);
		octx.drawImage(layer, 0, 0);
		return new Promise<Blob | null>((res) => out.toBlob(res, "image/png"));
	}, [commit]);

	const exportPng = useCallback(async () => {
		const blob = await getPngBlob(2);
		if (!blob) return;
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = "muskan-sketch.png";
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}, [getPngBlob]);

	/** Draws a random doodle stroke progressively (animated), then commits it to history. */
	const addDoodle = useCallback(() => {
		if (rafDoodle.current !== null || current.current) return;
		const kinds = ["star", "spiral", "heart"] as const;
		const kind = kinds[Math.floor(Math.random() * kinds.length)] ?? "star";
		const size = 50 + Math.random() * 40;
		const cx = size + 40 + Math.random() * (LOGICAL_W - 2 * (size + 40));
		const cy = size + 40 + Math.random() * (LOGICAL_H - 2 * (size + 40));
		const all = doodlePoints(kind, cx, cy, size);
		const b = brushRef.current;
		const tool: ToolKind = b.tool === "eraser" ? "pencil" : b.tool;
		const stroke: Stroke = {
			id: nextId.current++,
			tool,
			color: b.color,
			width: b.width,
			opacity: b.opacity,
			points: [],
		};
		current.current = stroke;
		let i = 0;
		const step = () => {
			const canvas = canvasRef.current;
			const ctx = canvas?.getContext("2d");
			if (!canvas || !ctx) return;
			const from = stroke.points.length;
			const to = Math.min(all.length, i + 3);
			for (; i < to; i++) {
				const pt = all[i];
				if (pt) stroke.points.push(pt);
			}
			applyTransform(ctx, canvas);
			drawStroke(ctx, stroke, from);
			if (i < all.length) rafDoodle.current = requestAnimationFrame(step);
			else {
				rafDoodle.current = null;
				commit();
			}
		};
		rafDoodle.current = requestAnimationFrame(step);
	}, [applyTransform, commit]);

	return {
		canvasRef,
		wrapRef,
		indicatorRef,
		handlers: {
			onPointerDown,
			onPointerMove,
			onPointerUp,
			onPointerCancel,
			onPointerLeave,
			onContextMenu: (e) => e.preventDefault(),
		},
		canUndo: counts.undo > 0,
		canRedo: counts.redo > 0,
		isEmpty: counts.undo === 0 && !current.current,
		undo,
		redo,
		clear,
		exportPng,
		getPngBlob,
		addDoodle,
	};
}
