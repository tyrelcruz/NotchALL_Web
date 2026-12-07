"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ScreenSwitcher } from "./media/ScreenSwitcher";
import { CropFrame, CropMedia } from "./media/Screen";
import { useCases, closedMoments, type Moment } from "@/lib/shots";
import { cropFor } from "@/lib/focus";
const featurePath = (slug: string) => `/features/${slug}`;

/** The closed notch's small moments: one card each, all cut the same so the notches line up. */
function Moments({ items }: { items: Moment[] }) {
  const crop = cropFor(items.map((m) => m.src));
  if (!crop) return null;
  return (
    <ul className="mt-14 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((m) => (
        <li key={m.src}>
          <CropFrame crop={crop}>
            <CropMedia shot={{ src: m.src, alt: m.alt }} crop={crop} />
          </CropFrame>
          <h3 className="mt-4 text-[16px] font-semibold">{m.title}</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-ink/60">{m.body}</p>
        </li>
      ))}
    </ul>
  );
}

/** Which tab an old anchor (#share, #meetings…) opens. */
const tabForAnchor = Object.fromEntries(useCases.flatMap((u) => u.anchors.map((a) => [a, u.id])));

/** One section, one tab per kind of person: the visitor sees their own use, not all of them. */
export function Features() {
  const [active, setActive] = useState(useCases[0].id);
  const u = useCases.find((x) => x.id === active) ?? useCases[0];

  // links to the old sections (nav, feature pages, shared URLs) open the matching tab
  useEffect(() => {
    const fromHash = (hash: string) => {
      const id = tabForAnchor[hash.replace(/^.*#/, "")];
      if (id) setActive(id);
    };
    fromHash(window.location.hash);
    const onHash = () => fromHash(window.location.hash);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href*='#']");
      if (a) fromHash(a.getAttribute("href") ?? "");
    };
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return (
    <section id="features" className="relative scroll-mt-20 py-24 sm:py-32">
      {useCases.flatMap((x) => x.anchors).map((a) => (
        <span key={a} id={a} aria-hidden className="absolute top-0 scroll-mt-20" />
      ))}
      <div className="mx-auto max-w-[1120px] px-4">
        <h2 className="type-heading mx-auto max-w-2xl text-center text-[clamp(2rem,4.4vw,3.4rem)]">
          The black bar at the top of your screen can do more.
        </h2>

        <div role="tablist" aria-label="What you use your Mac for" className="mt-10 flex flex-wrap justify-center gap-2">
          {useCases.map((x) => (
            <button
              key={x.id}
              role="tab"
              id={`tab-${x.id}`}
              aria-selected={x.id === active}
              aria-controls="usecase-panel"
              onClick={() => setActive(x.id)}
              className={`h-11 rounded-full px-5 text-[15px] font-medium ring-1 transition active:scale-95 ${x.id === active ? "bg-ink text-white ring-ink" : "bg-card text-ink/75 ring-line hover:text-ink hover:ring-ink/30"}`}
            >
              {x.tab}
            </button>
          ))}
        </div>

        <div
          id="usecase-panel"
          role="tabpanel"
          aria-labelledby={`tab-${u.id}`}
          className="mt-14 grid items-start gap-12 lg:grid-cols-[5fr_7fr] lg:gap-16"
        >
          <div className="lg:sticky lg:top-28">
            <h3 className="type-heading text-[clamp(1.8rem,3vw,2.6rem)]">{u.title}</h3>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-ink/60">{u.body}</p>
            <ul className="mt-10 flex flex-col gap-6">
              {u.points.map((p) => (
                <li key={p.title} className="border-t border-line pt-5">
                  <h4 className="text-[16px] font-semibold">{p.title}</h4>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink/60">{p.body}</p>
                </li>
              ))}
            </ul>
            {u.note && <p className="mt-8 text-[13px] text-mute">{u.note}</p>}
            <div className="mt-8 flex flex-col items-start gap-3">
              {u.links.map((l) => (
                <Link
                  key={l.slug}
                  href={featurePath(l.slug)}
                  className="group inline-flex items-center gap-2 text-[15px] font-medium text-ink underline decoration-line underline-offset-4 transition hover:decoration-signal"
                >
                  {l.label}
                  <ArrowRight className="size-4 text-ink/40 transition group-hover:translate-x-0.5 group-hover:text-signal" />
                </Link>
              ))}
            </div>
          </div>
          <ScreenSwitcher key={u.id} items={u.shots} focus={!u.fullScreen} />
        </div>
      </div>
    </section>
  );
}

/** The closed notch, in one row: what it tells you without being opened. */
export function ClosedMoments() {
  return (
    <section className="bg-card py-24 sm:py-32">
      <div className="mx-auto max-w-[1120px] px-4">
        <h2 className="type-heading max-w-2xl text-[clamp(2rem,4.4vw,3.4rem)]">Closed, it still tells you things.</h2>
        <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-ink/60">
          A few seconds of news, then it gets out of the way. Every alert can be switched off.
        </p>
        <Moments items={closedMoments} />
      </div>
    </section>
  );
}
