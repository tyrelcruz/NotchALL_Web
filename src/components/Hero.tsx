"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Download, Headphones, Music2 } from "lucide-react";
import { HeroDevice } from "./HeroDevice";
import { BUY_URL, DOWNLOAD_URL } from "@/lib/content";

// The little notch inside the headline, cycling through what it can show.
const pillStates = [
  { key: "music", w: 132, node: <><Music2 className="size-[0.42em]" /><span className="flex h-[0.32em] items-end gap-[0.05em]">{[0.5, 1, 0.7, 0.9].map((h, i) => <span key={i} className="blink w-[0.05em] rounded-full bg-signal" style={{ height: `${h * 100}%`, animationDelay: `${i * 0.15}s` }} />)}</span></> },
  { key: "done", w: 150, node: <><span className="size-[0.16em] rounded-full bg-ok" /><span className="text-[0.26em] font-medium text-ok">Done</span></> },
  { key: "pods", w: 140, node: <><Headphones className="size-[0.4em]" /><span className="text-[0.26em] font-medium text-ok">82%</span></> },
];

function HeadlinePill() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setI((v) => (v + 1) % pillStates.length), 2200);
    return () => clearInterval(id);
  }, [reduce]);
  const s = pillStates[i];
  return (
    <motion.span
      aria-hidden
      animate={{ width: `${s.w / 100}em` }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className="relative mx-[0.12em] inline-flex h-[0.62em] translate-y-[-0.06em] items-center justify-center overflow-hidden rounded-full bg-ink align-middle text-white shadow-[0_10px_24px_-8px_rgba(0,0,0,0.5)]"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={s.key}
          initial={{ opacity: 0, y: "0.3em" }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "-0.3em" }}
          transition={{ duration: 0.25 }}
          className="flex items-center gap-[0.12em]"
        >
          {s.node}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden px-4 pt-32 pb-24 sm:pt-40">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,#ffffff_0%,transparent_70%)]" />
      <div className="relative mx-auto flex max-w-5xl flex-col items-center text-center">
        <a
          href="#pricing"
          className="rise mb-8 inline-flex h-8 items-center gap-2 rounded-full bg-card px-3.5 text-[13px] text-ink/75 ring-1 ring-line transition hover:ring-ink/30"
        >
          <span className="size-1.5 rounded-full bg-signal" />
          Every install starts with 14 days of Pro
        </a>

        <h1 className="rise type-display text-[clamp(2.1rem,7vw,5.6rem)] uppercase" style={{ "--d": "0.08s" } as React.CSSProperties}>
          Your notch,
          <br />
          <span className="whitespace-nowrap">
            <HeadlinePill />
            <span className="sr-only"> </span>put to work
          </span>
        </h1>

        <p className="rise mt-7 max-w-[34rem] text-[clamp(1rem,1.6vw,1.2rem)] leading-relaxed text-ink/65" style={{ "--d": "0.16s" } as React.CSSProperties}>
          Music, files, your coding agents, meetings and alerts, one glance away at the top of your screen.
        </p>

        <div className="rise mt-9 flex flex-wrap items-center justify-center gap-3" style={{ "--d": "0.24s" } as React.CSSProperties}>
          <a
            href={DOWNLOAD_URL}
            className="flex h-12 items-center gap-2.5 rounded-full bg-ink px-6 text-[15px] font-medium text-white shadow-[0_14px_30px_-10px_rgba(0,0,0,0.55)] transition hover:-translate-y-px active:scale-[0.97]"
          >
            <Download className="size-4" />
            Download for Mac
          </a>
          <a
            href={BUY_URL}
            className="flex h-12 items-center gap-3 rounded-full bg-card pr-2 pl-6 text-[15px] font-medium ring-1 ring-line transition hover:ring-ink/30 active:scale-[0.97]"
          >
            Get Pro
            <span className="rounded-full bg-signal px-3 py-1.5 text-[13px] font-semibold text-white">$29 once</span>
          </a>
        </div>
        <p className="rise mt-4 text-[13px] text-mute" style={{ "--d": "0.3s" } as React.CSSProperties}>
          macOS 13 or later on Apple Silicon. Also on Windows and Linux.
        </p>
      </div>

      <div className="rise relative mt-16 sm:mt-20" style={{ "--d": "0.4s" } as React.CSSProperties}>
        <HeroDevice />
      </div>
    </section>
  );
}
