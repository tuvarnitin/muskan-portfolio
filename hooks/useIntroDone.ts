"use client";

import { useEffect, useState } from "react";
import { INTRO_DONE_EVENT, REPLAY_EVENT } from "@/components/Intro";

/** True once the opening sequence has finished or been skipped (or never ran). */
export function useIntroDone(): boolean {
	const [done, setDone] = useState(false);
	useEffect(() => {
		if (document.documentElement.dataset.intro === "done") {
			setDone(true);
		}
		const onDone = () => setDone(true);
		const onReplay = () => setDone(false);
		window.addEventListener(INTRO_DONE_EVENT, onDone);
		window.addEventListener(REPLAY_EVENT, onReplay);
		return () => {
			window.removeEventListener(INTRO_DONE_EVENT, onDone);
			window.removeEventListener(REPLAY_EVENT, onReplay);
		};
	}, []);
	return done;
}
