"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { CropFrame, CropMedia, ScreenFrame, ShotMedia, type Shot } from "./Screen";
import { cropFor, type Crop } from "@/lib/focus";

export type SwitchItem = Shot & { id: string; label: string; caption?: string };

/**
 * Real captures of the app behind a row of tabs. Advances by itself while on screen, until someone picks a tab.
 * Videos play through before it moves on.
 */
export function ScreenSwitcher({
  items,
  interval = 4200,
  priority = false,
  tabsPosition = "below",
  focus = false,
}: {
  items: SwitchItem[];
  interval?: number;
  priority?: boolean;
  tabsPosition?: "below" | "above";
  /** show only the notch, without the desktop around it (keep it off for the share light, which runs around the edges) */
  focus?: boolean;
}) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });
  const reduce = useReducedMotion();
  const item = items[i];
  const crop = focus ? cropFor(items.map((it) => it.src)) : null;

  useEffect(() => {
    if (!inView || picked || items.length < 2) return;
    const t = setTimeout(() => setI((v) => (v + 1) % items.length), item.video ? Math.max(interval, 9000) : interval);
    return () => clearTimeout(t);
  }, [i, inView, picked, items.length, item.video, interval]);

  const tabs = (
    <div role="tablist" className="flex flex-wrap justify-center gap-2">
      {items.map((it, j) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={i === j}
          onClick={() => {
            setI(j);
            setPicked(true);
          }}
          className={`relative h-9 overflow-hidden rounded-full px-4 text-[13px] font-medium ring-1 transition active:scale-95 ${i === j ? "bg-ink text-white ring-ink" : "bg-card text-ink/75 ring-line hover:text-ink hover:ring-ink/30"}`}
        >
          {it.label}
          {i === j && !picked && inView && !reduce && items.length > 1 && (
            <motion.span
              key={`${i}-bar`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: (it.video ? Math.max(interval, 9000) : interval) / 1000, ease: "linear" }}
              className="absolute inset-x-3 bottom-1 h-[2px] origin-left rounded-full bg-signal"
            />
          )}
        </button>
      ))}
    </div>
  );

  return (
    <div ref={ref} className="flex flex-col gap-5">
      {tabsPosition === "above" && tabs}
      <Frame crop={crop}>
        <AnimatePresence initial={false}>
          <motion.div
            key={item.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.5, ease: [0.32, 0.72, 0, 1] }}
            className="absolute inset-0"
          >
            {crop ? (
              <CropMedia shot={item} crop={crop} priority={priority && i === 0} playing={inView} />
            ) : (
              <ShotMedia shot={item} priority={priority && i === 0} playing={inView} />
            )}
          </motion.div>
        </AnimatePresence>
      </Frame>
      {tabsPosition === "below" && tabs}
      {item.caption && (
        <p aria-live="polite" className="mx-auto max-w-xl text-center text-[15px] leading-relaxed text-ink/60">
          {item.caption}
        </p>
      )}
    </div>
  );
}

/** A card cut to the notch when there is a crop, else the whole screen. */
function Frame({ crop, children }: { crop: Crop | null; children: React.ReactNode }) {
  return crop ? <CropFrame crop={crop} className="shadow-[0_40px_80px_-40px_rgba(20,10,40,0.55)]">{children}</CropFrame> : <ScreenFrame>{children}</ScreenFrame>;
}
