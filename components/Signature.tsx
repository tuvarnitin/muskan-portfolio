import { useId } from "react";

/**
 * Handwritten signature. The word is revealed by a scribbled pen stroke that draws
 * itself across a mask (stroke-dashoffset), so it reads as being written left to right.
 * Animate `.sig-reveal` (pathLength=1) from offset 1 -> 0.
 */
export function Signature({
	text = "Muskan",
	className,
	fontSize = 84,
	initialDrawn = true,
}: {
	text?: string;
	className?: string;
	fontSize?: number;
	initialDrawn?: boolean;
}) {
	const id = useId().replace(/:/g, "");
	const width = Math.round(text.length * fontSize * 0.5 + 30);
	const h = Math.round(fontSize * 1.5);
	return (
		<svg
			viewBox={`0 0 ${width} ${h}`}
			className={className}
			role="img"
			aria-label={text}
			fill="currentColor"
		>
			<defs>
				<mask
					id={`m-${id}`}
					maskUnits="userSpaceOnUse"
					x="0"
					y="0"
					width={width}
					height={h}
				>
					<path
						className="sig-reveal"
						pathLength={1}
						d={`M6 ${h * 0.62} C ${width * 0.15} ${h * 0.1}, ${width * 0.2} ${h * 0.95}, ${width * 0.32} ${h * 0.4} S ${width * 0.5} ${h * 0.9}, ${width * 0.62} ${h * 0.45} S ${width * 0.82} ${h * 0.85}, ${width - 6} ${h * 0.5}`}
						fill="none"
						stroke="#fff"
						strokeWidth={fontSize * 0.95}
						strokeLinecap="round"
						strokeDasharray={1}
						strokeDashoffset={initialDrawn ? 0 : 1}
						style={{ strokeDashoffset: initialDrawn ? 0 : 1 }}
					/>
				</mask>
			</defs>
			<text
				x="8"
				y={h * 0.72}
				fontFamily="var(--font-hand)"
				fontSize={fontSize}
				mask={`url(#m-${id})`}
			>
				{text}
			</text>
			{/* flourish underline */}
			<path
				className={`sig-flourish ${initialDrawn ? "draw" : ""}`}
				pathLength={1}
				d={`M10 ${h * 0.86} C ${width * 0.3} ${h * 0.78}, ${width * 0.6} ${h * 0.95}, ${width - 10} ${h * 0.8}`}
				fill="none"
				stroke="currentColor"
				strokeWidth={2}
				strokeLinecap="round"
				style={{
					strokeDasharray: 1,
					strokeDashoffset: initialDrawn ? 0 : 1,
				}}
			/>
		</svg>
	);
}
