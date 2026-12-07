"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { SCREEN_H, SCREEN_W, type Crop } from "@/lib/focus";

export type Shot = {
  /** file stem in /public/shots: name.webp, plus name.mp4 when video is true */
  src: string;
  alt: string;
  video?: boolean;
  /** a scene of the real app to show instead, where the notch is cropped (CropMedia › LiveScene) */
  live?: string;
};

/**
 * How wide a frame is drawn, as `sizes` rules (min-width in px → CSS width), widest first; the last rule has no min.
 * Plain data so server components can pass it.
 */
export type FrameWidth = { min?: number; w: string }[];

/** The hero screen: the page's 1080 column, inside 16px of padding. */
export const HERO_FRAME: FrameWidth = [{ min: 1112, w: "1080px" }, { w: "calc(100vw - 32px)" }];
/** A feature section's media column (Features: 7 parts of 12 from lg, beside the words, inside a 1120 column). */
export const FEATURE_FRAME: FrameWidth = [
  { min: 1120, w: "600px" },
  { min: 1024, w: "calc((100vw - 96px) * 0.584)" },
  { w: "calc(100vw - 32px)" },
];
/** The small moments under a feature: two cards a row from sm. */
export const MOMENT_FRAME: FrameWidth = [
  { min: 1120, w: "532px" },
  { min: 640, w: "calc((100vw - 56px) / 2)" },
  { w: "calc(100vw - 32px)" },
];

/** `sizes` for media drawn `scale` times as wide as its frame (a crop shows only part of the capture). */
export function sizesFor(frame: FrameWidth, scale = 1): string {
  const k = Math.round(scale * 1000) / 1000;
  return frame
    .map(({ min, w }) => {
      const px = /^(\d+(?:\.\d+)?)px$/.exec(w);
      const len = k === 1 ? w : px ? `${Math.round(Number(px[1]) * k)}px` : `calc(${w} * ${k})`;
      return min ? `(min-width: ${min}px) ${len}` : len;
    })
    .join(", ");
}

/**
 * True once the element is within `margin` of the viewport, so off-screen videos never start downloading.
 * Starts false on the server and on the first client render.
 */
function useNear<T extends Element>(margin = "300px") {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, near] as const;
}

/**
 * One real capture of the app (1080×560 screen, @2x), as an image or a looping video.
 * A video shows its poster through next/image (resized, lazy), and the video itself only loads once it is near the
 * viewport and asked to play; it fades in over the poster when its first frame is playing.
 */
export function ShotMedia({
  shot,
  fetchPriority,
  playing = true,
  sizes = sizesFor(HERO_FRAME),
  quality,
}: {
  shot: Shot;
  /** 90 for the notch crops, which the site zooms into (next.config.ts › images.qualities) */
  quality?: number;
  /** "high" for the image most likely to be the largest paint; it stays lazy, so a hidden breakpoint never loads it */
  fetchPriority?: "high" | "low" | "auto";
  playing?: boolean;
  sizes?: string;
}) {
  const [box, near] = useNear<HTMLDivElement>();
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const active = playing && near;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (active) {
      v.currentTime = 0;
      v.play().catch(() => {});
    } else v.pause();
  }, [active]);

  const image = (
    <Image
      src={`/shots/${shot.src}.webp`}
      alt={shot.alt}
      fill
      fetchPriority={fetchPriority}
      sizes={sizes}
      quality={quality}
      className="object-cover object-top"
    />
  );
  if (!shot.video) return image;

  return (
    <div ref={box} className="absolute inset-0">
      {image}
      {(active || started) && (
        <video
          ref={video}
          className={`absolute inset-0 h-full w-full object-cover object-top ${started ? "opacity-100" : "opacity-0"}`}
          src={`/shots/${shot.src}.mp4`}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden
          onPlaying={() => setStarted(true)}
        />
      )}
    </div>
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

/** The plain captures' background (tools/capture/harness.mjs › STAGE_BG): cards are the same colour, so they meet without an edge. */
const STAGE_BG = "#08070f";
/** A dark card cut to the notch: no desktop, just the notch hanging from its top edge. */
export function CropFrame({ crop, children, className = "" }: { crop: Crop; children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-[16px] ring-1 ring-black/10 sm:rounded-[22px] ${className}`}
      style={{ aspectRatio: `${2 * crop.half} / ${crop.bottom}`, background: STAGE_BG }}
    >
      {children}
    </div>
  );
}

/** A plain capture (public/shots/notch: the notch alone, no wallpaper) placed so the crop fills its card. */
export function CropMedia({
  shot,
  crop,
  fetchPriority,
  playing,
  frame = MOMENT_FRAME,
  live,
}: {
  shot: Shot;
  crop: Crop;
  /** a scene of the real app (public/live › live.js SCENES) drawn over the capture once it is on screen: real text,
   *  sharp at any size. The capture stays as its poster. */
  live?: string;
  fetchPriority?: "high" | "low" | "auto";
  playing?: boolean;
  /** how wide the card is drawn; the capture inside is wider by SCREEN_W / crop width */
  frame?: FrameWidth;
}) {
  const w = 2 * crop.half;
  const scene = live ?? shot.live;
  // the whole 1080 × 560 screen, wider than the card and shifted so the crop fills it
  const wide = { width: `${(SCREEN_W / w) * 100}%`, aspectRatio: `${SCREEN_W} / ${SCREEN_H}`, left: `${(-(SCREEN_W / 2 - crop.half) / w) * 100}%` };
  return (
    <>
    <div className="absolute top-0" style={wide}>
      <ShotMedia
        shot={{ ...shot, src: `notch/${shot.src}` }}
        fetchPriority={fetchPriority}
        playing={scene ? false : playing}
        sizes={sizesFor(frame, SCREEN_W / w)}
        quality={90}
      />
    </div>
    {scene && <LiveScene scene={scene} wide={wide} />}
    </>
  );
}

/**
 * Scenes with sound. The page plays it and the live notch follows along ({ t: 'voice' } in public/live/live.js).
 * It starts when the card scrolls into view and stops when it leaves. Browsers only allow sound after the visitor has
 * clicked or pressed a key on the page (a scroll doesn't count), so until then it plays silently, the transcript keeping
 * the same time, and the sound starts with their first click while the card is in view.
 */
const VOICES: Record<string, { src: string; dur: number; lead: number; tail: number }> = {
  // the interviewer's question as heard on the call (tools/live/README.md › Voice). dur: length; lead, tail: silence
  coach: { src: "/live/voice/interviewer-q1.mp3", dur: 4.7, lead: 0.25, tail: 0.3 },
};

// the visitor pressed Stop: no more sound by itself on this visit
let soundOff = false;

/**
 * The real notch (public/live) playing one scene, on the plain stage. The frame is made as wide as it is drawn and the
 * notch zooms to fit (?zoom), rather than a 1080-wide frame being scaled down, which would blur its text. A resize
 * after loading scales it by the change. Each frame keeps its own storage (?iso), so several can share a page.
 */
function LiveScene({ scene, wide }: { scene: string; wide: React.CSSProperties }) {
  const [box, near] = useNear<HTMLDivElement>("200px");
  const frame = useRef<HTMLIFrameElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [w0, setW0] = useState(0);
  const [w, setW] = useState(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(true);
  const [inView, setInView] = useState(false);
  const [audible, setAudible] = useState(false);
  const voice = VOICES[scene];
  // the question being asked now: its audio (none while silent) and its animation frame
  const run = useRef<{ audio?: HTMLAudioElement; raf: number } | null>(null);
  const played = useRef(false);
  const id = useId();

  const toLive = (m: object) => frame.current?.contentWindow?.postMessage(m, window.location.origin);
  // a switcher around the card holds it while the question and answer play (ScreenSwitcher listens)
  const hold = (on: boolean) => card.current?.dispatchEvent(new CustomEvent("live-sound", { bubbles: true, detail: { on } }));

  const end = (tell = true) => {
    const r = run.current;
    if (!r) return;
    cancelAnimationFrame(r.raf);
    if (r.audio) {
      r.audio.onended = null;
      r.audio.pause();
    }
    run.current = null;
    setAudible(false);
    hold(false);
    if (tell) toLive({ t: "voice", stop: true });
  };

  const begin = (sound: boolean) => {
    if (!voice) return;
    end(false);
    const r: { audio?: HTMLAudioElement; raf: number } = { raf: 0 };
    run.current = r;
    toLive({ t: "voice", start: true });
    hold(true);
    const at = (t: number) => toLive({ t: "voice", p: Math.max(0, Math.min(1, (t - voice.lead) / (voice.dur - voice.lead - voice.tail))) });
    const done = () => {
      toLive({ t: "voice", end: true });
      setAudible(false);
    };
    const silent = () => {
      const t0 = performance.now();
      const step = () => {
        if (run.current !== r) return;
        const t = (performance.now() - t0) / 1000;
        at(t);
        if (t >= voice.dur) done();
        else r.raf = requestAnimationFrame(step);
      };
      r.raf = requestAnimationFrame(step);
    };
    if (!sound || soundOff) return silent();
    const a = new Audio(voice.src);
    r.audio = a;
    const step = () => {
      if (run.current !== r) return;
      at(a.currentTime);
      if (!a.ended) r.raf = requestAnimationFrame(step);
    };
    a.onended = done;
    a.play().then(
      () => {
        if (run.current !== r) return a.pause();
        setAudible(true);
        window.dispatchEvent(new CustomEvent("live-voice-solo", { detail: id }));
        r.raf = requestAnimationFrame(step);
      },
      // not allowed yet (no click on the page so far): the same, silently
      () => {
        if (run.current !== r) return;
        r.audio = undefined;
        silent();
      },
    );
  };

  // keep the latest begin/end for the listeners below
  const api = useRef({ begin, end });
  useEffect(() => {
    api.current = { begin, end };
  });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [box]);

  // fixed once near the viewport: changing it would reload the frame (set while rendering: React's pattern for state
  // that follows other state)
  if (near && !w0 && w) setW0(w);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      if (e.data?.t === "live-ready") setReady(true);
      else if (e.data?.t === "scene") setBusy(!!e.data.running);
      else if (e.data?.t === "voice-done") {
        run.current = null;
        hold(false);
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);

  // in view: most of the card on screen; out again once most of it has left
  useEffect(() => {
    const el = card.current;
    if (!el || !voice) return;
    const io = new IntersectionObserver(
      ([e]) => setInView((v) => (v ? e.intersectionRatio > 0.25 : e.intersectionRatio >= 0.6)),
      { threshold: [0, 0.25, 0.6, 1] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [voice]);

  // play once each time the card comes into view; stop when it leaves
  useEffect(() => {
    if (!voice) return;
    if (!inView) {
      played.current = false;
      api.current.end();
    } else if (ready && !busy && !played.current) {
      played.current = true;
      api.current.begin(true);
    }
  }, [voice, inView, ready, busy]);

  // the first click or key press while it plays silently: start over with the sound
  useEffect(() => {
    if (!voice || !inView) return;
    const go = (e: Event) => {
      if (button.current?.contains(e.target as Node)) return;
      if (run.current && !run.current.audio && !soundOff) api.current.begin(true);
    };
    window.addEventListener("pointerdown", go);
    window.addEventListener("keydown", go);
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, [voice, inView]);

  // one voice at a time; and none once the card is gone
  useEffect(() => {
    const solo = (e: Event) => {
      if ((e as CustomEvent).detail !== id && run.current?.audio) api.current.end();
    };
    window.addEventListener("live-voice-solo", solo);
    return () => {
      window.removeEventListener("live-voice-solo", solo);
      api.current.end(false);
    };
  }, [id]);

  const press = () => {
    if (audible) {
      soundOff = true;
      end();
    } else {
      soundOff = false;
      begin(true);
    }
  };

  const zoom = w0 / SCREEN_W;
  return (
    <>
    <div ref={box} aria-hidden className="pointer-events-none absolute top-0 overflow-hidden" style={wide}>
      {w0 > 0 && (
        <iframe
          ref={frame}
          // a scene with sound opens on its finished state: the voice plays the question from the start
          src={`/live/index.html?plain=1&iso=1&scene=${voice ? "answer" : scene}&zoom=${zoom.toFixed(4)}`}
          title=""
          tabIndex={-1}
          className={`absolute top-0 left-0 origin-top-left border-0 transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
          style={{ width: w0, height: (w0 * SCREEN_H) / SCREEN_W, transform: w && w !== w0 ? `scale(${w / w0})` : undefined }}
        />
      )}
    </div>
    {voice && (
      // sized by the card: an icon in a small card, with its label in a wide one
      <div ref={card} className="@container pointer-events-none absolute inset-0 z-10">
        {ready && (
          <button
            ref={button}
            type="button"
            onClick={press}
            disabled={busy}
            aria-pressed={audible}
            aria-label={audible ? "Turn the sound off" : "Play with sound"}
            title={audible ? "Sound off" : "Play with sound"}
            className="pointer-events-auto absolute right-2 bottom-2 flex size-7 items-center justify-center gap-1.5 rounded-full bg-white/12 text-[13px] font-medium text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/22 active:scale-95 disabled:opacity-0 @xl:right-4 @xl:bottom-4 @xl:h-9 @xl:w-auto @xl:px-3.5"
          >
            {audible ? <VolumeX className="size-3.5 @xl:size-4" /> : <Volume2 className="size-3.5 @xl:size-4" />}
            <span className="hidden @xl:inline">{audible ? "Sound off" : "Play with sound"}</span>
          </button>
        )}
      </div>
    )}
    </>
  );
}

export function Screen({ shot, fetchPriority }: { shot: Shot; fetchPriority?: "high" | "low" | "auto" }) {
  return (
    <ScreenFrame>
      <ShotMedia shot={shot} fetchPriority={fetchPriority} />
    </ScreenFrame>
  );
}
