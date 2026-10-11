"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import "lenis/dist/lenis.css";

export default function SmoothScroll({
	children,
}: {
	children: React.ReactNode;
}) {
	useEffect(() => {
		const lenis = new Lenis({
			autoRaf: true,
			duration: 1.5,
			smoothWheel: true,
		});

		return () => {
			lenis.destroy();
		};
	}, []);

	return <>{children}</>;
}
