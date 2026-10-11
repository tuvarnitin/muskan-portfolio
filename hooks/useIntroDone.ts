"use client";

import { useEffect, useState } from "react";
import { INTRO_DONE_EVENT } from "@/components/Intro";

/** True once the opening sequence has finished or been skipped (or never ran). */
export function useIntroDone(): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (document.documentElement.dataset.intro === "done") {
      setDone(true);
      return;
    }
    const on = () => setDone(true);
    window.addEventListener(INTRO_DONE_EVENT, on);
    return () => window.removeEventListener(INTRO_DONE_EVENT, on);
  }, []);
  return done;
}
