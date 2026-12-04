"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, Check, Headphones } from "lucide-react";

/** What the closed notch shows in turn, like the app does through the day. */
const moments = [
  {
    id: "song",
    left: (
      <>
        <span className="size-4 rounded-[4px] bg-[linear-gradient(135deg,#ff9a56,#ff3d7f_50%,#6a3df0)]" />
        Golden Hour
      </>
    ),
    right: (
      <span className="flex h-3 items-end gap-[2px]" aria-hidden>
        {[0.5, 1, 0.7, 0.9].map((h, i) => (
          <span key={i} className="eq-bar w-[3px] rounded-full bg-signal" style={{ height: `${h * 100}%`, animationDelay: `${i * 0.15}s` }} />
        ))}
      </span>
    ),
  },
  {
    id: "airpods",
    left: (
      <>
        <Headphones className="size-4 text-white/80" />
        AirPods
      </>
    ),
    right: <span className="text-ok">82%</span>,
  },
  {
    id: "agent",
    left: (
      <>
        <span className="text-[15px] leading-none text-signal">✳</span>
        notchall-web
      </>
    ),
    right: (
      <span className="flex items-center gap-1 text-ok">
        <Check className="size-3.5" strokeWidth={3} /> Done
      </span>
    ),
  },
];

/**
 * A closed notch hanging from the top edge of the dark ending (FinalCta). It plays a few of the app's moments; pointed at, it offers the
 * way back to the top.
 */
export function FooterNotch() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (reduce || hover) return;
    const t = setInterval(() => setI((v) => (v + 1) % moments.length), 3200);
    return () => clearInterval(t);
  }, [reduce, hover]);

  const m = moments[i];
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      aria-label="Back to top"
      className="absolute top-0 left-1/2 z-10 flex h-9 w-[300px] -translate-x-1/2 items-center justify-between overflow-hidden rounded-b-[18px] bg-black px-4 text-[13px] font-medium text-white shadow-[0_10px_40px_-8px_rgba(255,79,18,0.45)] ring-1 ring-white/10 transition-[width] duration-500 ease-[cubic-bezier(.32,.72,0,1)] hover:w-[320px] sm:w-[340px] sm:hover:w-[360px]"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={hover ? "top" : m.id}
          initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
          transition={{ duration: reduce ? 0 : 0.35, ease: [0.32, 0.72, 0, 1] }}
          className="flex w-full items-center justify-between"
        >
          {hover ? (
            <>
              <span>Back to top</span>
              <ArrowUp className="size-4 text-signal" />
            </>
          ) : (
            <>
              <span className="flex items-center gap-2">{m.left}</span>
              {m.right}
            </>
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
