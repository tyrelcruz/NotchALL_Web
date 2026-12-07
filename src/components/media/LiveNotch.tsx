"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Download,
  FileImage,
  Headphones,
  MousePointerClick,
  Smartphone,
  Mic,
} from "lucide-react";
import { HERO_FRAME, ScreenFrame, sizesFor } from "./Screen";
import { Tilt } from "./Tilt";

/**
 * The real NotchAll notch, running in the page (public/live, built by tools/live/sync.mjs): visitors click it, switch
 * tabs, press Allow, play music. The buttons below play short scenes that need a phone, a call or AirPods.
 */
const scenes = [
  { name: "files", label: "Drop and convert a file", icon: FileImage },
  { name: "iphone", label: "Tap an iPhone", icon: Smartphone },
  { name: "approval", label: "Claude asks to run a command", icon: Bot },
  { name: "interview", label: "An interview question", icon: Mic },
  { name: "airpods", label: "AirPods connect", icon: Headphones },
  { name: "download", label: "A download finishes", icon: Download },
] as const;

const W = 1080;

export function LiveNotch() {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [hint, setHint] = useState("");

  // the 1080 × 560 screen, scaled to the frame
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // load it once the page itself has painted, so it never holds up the headline; and only on screens wide enough to
  // show it (phones get the captures instead: HeroDevice)
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)");
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
    };
    const go = () => {
      if (!wide.matches) return;
      wide.removeEventListener("change", go);
      if (w.requestIdleCallback)
        w.requestIdleCallback(() => setLoad(true), { timeout: 1500 });
      else setTimeout(() => setLoad(true), 600);
    };
    go();
    wide.addEventListener("change", go);
    return () => wide.removeEventListener("change", go);
  }, []);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const m = e.data || {};
      if (m.t === "live-ready") setReady(true);
      else if (m.t === "touched") setTouched(true);
      else if (m.t === "scene") setRunning(m.running ? m.name : null);
      else if (m.t === "hint") setHint(m.text || "");
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);

  // a file let go next to the screen instead of on it: keep the browser from opening it in place of the page
  useEffect(() => {
    const stop = (e: DragEvent) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files"))
        e.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);

  const play = (name: string) => {
    setTouched(true);
    frame.current?.contentWindow?.postMessage(
      { t: "scene", name },
      window.location.origin,
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <Tilt>
        <ScreenFrame>
          <div ref={box} className="absolute inset-0">
            {/* until the live notch is up: a capture of the same closed notch. Lazy with high priority rather than
                preloaded, so phones (where this block is hidden) never fetch it */}
            <Image
              src="/shots/day-songpop.webp"
              alt=""
              fill
              fetchPriority="high"
              sizes={sizesFor(HERO_FRAME)}
              className={`object-cover transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
            />
            {load && (
              <iframe
                ref={frame}
                src="/live/index.html"
                title="NotchAll, running live: click the notch to open it"
                className={`absolute top-0 left-0 origin-top-left border-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}
                style={{ width: W, height: 560, transform: `scale(${scale})` }}
              />
            )}
            {ready && !touched && (
              <div className="pointer-events-none absolute top-[15%] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-[13px] font-medium text-ink shadow-lg">
                <MousePointerClick className="size-4 text-signal" />
                Click the notch
              </div>
            )}
          </div>
        </ScreenFrame>
      </Tilt>

      <div className="flex flex-col items-center gap-3">
        <p className="text-center text-[14px] text-ink/60">
          This is the real app, running in your browser. Open the notch, drag a
          file onto it, or try:
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {scenes.map(({ name, label, icon: Icon }) => (
            <button
              key={name}
              type="button"
              disabled={!ready || (running !== null && running !== name)}
              onClick={() => play(name)}
              className={`flex h-9 items-center gap-2 rounded-full px-4 text-[13px] font-medium ring-1 transition active:scale-95 disabled:opacity-40 ${running === name ? "bg-ink text-white ring-ink" : "bg-card text-ink/80 ring-line hover:text-ink hover:ring-ink/30"}`}
            >
              <Icon
                className={`size-3.5 ${running === name ? "text-signal" : "text-ink/50"}`}
              />
              {label}
            </button>
          ))}
        </div>
        <p
          aria-live="polite"
          className="min-h-5 text-center text-[13px] font-medium text-signal"
        >
          {hint}
        </p>
      </div>
    </div>
  );
}
