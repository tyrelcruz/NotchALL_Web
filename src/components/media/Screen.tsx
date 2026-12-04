"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

export type Shot = {
  /** file stem in /public/shots: name.webp, plus name.mp4 when video is true */
  src: string;
  alt: string;
  video?: boolean;
};

/** One real capture of the app (1080×560 screen, @2x), as an image or a looping video. */
export function ShotMedia({
  shot,
  priority = false,
  playing = true,
  sizes = "(min-width: 1120px) 1080px, 100vw",
}: {
  shot: Shot;
  priority?: boolean;
  playing?: boolean;
  sizes?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (playing) {
      v.currentTime = 0;
      v.play().catch(() => {});
    } else v.pause();
  }, [playing]);

  if (shot.video) {
    return (
      <video
        ref={ref}
        className="absolute inset-0 h-full w-full object-cover object-top"
        src={`/shots/${shot.src}.mp4`}
        poster={`/shots/${shot.src}.webp`}
        muted
        loop
        playsInline
        autoPlay={playing}
        preload="metadata"
        aria-label={shot.alt}
      />
    );
  }
  return (
    <Image
      src={`/shots/${shot.src}.webp`}
      alt={shot.alt}
      fill
      priority={priority}
      sizes={sizes}
      className="object-cover object-top"
    />
  );
}

/**
 * The screen frame a whole capture sits in: the same proportions as the captures.
 */
export function ScreenFrame({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`relative aspect-[27/14] w-full overflow-hidden rounded-[18px] bg-[#0e0c1c] ring-1 ring-black/10 shadow-[0_50px_100px_-40px_rgba(20,10,40,0.55)] sm:rounded-[28px] ${className}`}
    >
      {children}
    </div>
  );
}

/** Width ÷ height of the stage that shows only the notch. */
export const STAGE = 2;
/** The plain captures' background (tools/capture/harness.mjs › STAGE_BG): the stage is the same colour, so they meet without an edge. */
const STAGE_BG = "#08070f";
const PAD_X = 40, PAD_Y = 36, MAX_ZOOM = 1.6;
const SCREEN_W = 1080, SCREEN_H = 560;
export type Box = [number, number, number, number];

/** The stage for a capture shown without the desktop: dark, with the notch hanging from its top edge. */
export function StageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative w-full overflow-hidden rounded-[18px] ring-1 ring-black/10 shadow-[0_50px_100px_-40px_rgba(20,10,40,0.55)] sm:rounded-[28px]"
      style={{ aspectRatio: STAGE, background: STAGE_BG }}
    >
      {children}
    </div>
  );
}

/**
 * A plain capture (public/shots/notch: the notch alone, no wallpaper) zoomed onto the notch. box says where it is,
 * from src/lib/focus.json.
 */
export function FocusedMedia({ shot, box, priority, playing }: { shot: Shot; box: Box; priority?: boolean; playing?: boolean }) {
  const [x0, , x1, y1] = box;
  // the notch always starts at the top edge, so only its width and how far down it reaches matter
  const zoom = Math.min(SCREEN_W / (x1 - x0 + 2 * PAD_X), SCREEN_W / (STAGE * (y1 + PAD_Y)), MAX_ZOOM);
  const left = 50 - (((x0 + x1) / 2) * zoom * 100) / SCREEN_W;
  return (
    <div className="absolute top-0" style={{ width: `${zoom * 100}%`, aspectRatio: `${SCREEN_W} / ${SCREEN_H}`, left: `${left}%` }}>
      <ShotMedia shot={{ ...shot, src: `notch/${shot.src}` }} priority={priority} playing={playing} sizes="(min-width: 1120px) 1740px, 160vw" />
    </div>
  );
}

export function Screen({ shot, priority }: { shot: Shot; priority?: boolean }) {
  return (
    <ScreenFrame>
      <ShotMedia shot={shot} priority={priority} />
    </ScreenFrame>
  );
}
