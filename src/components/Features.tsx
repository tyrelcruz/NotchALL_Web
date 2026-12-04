import { ScreenSwitcher } from "./media/ScreenSwitcher";
import { CropFrame, CropMedia } from "./media/Screen";
import { features, type Feature, type Moment } from "@/lib/shots";
import { cropFor } from "@/lib/focus";

/** The closed notch's small moments: one card each, all cut the same so the notches line up. */
function Moments({ items }: { items: Moment[] }) {
  const crop = cropFor(items.map((m) => m.src));
  if (!crop) return null;
  return (
    <ul className="mt-16 grid gap-x-6 gap-y-10 sm:mt-20 sm:grid-cols-2">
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

/** One feature: the words on one side and the open notch on the other (sides alternate), then its small moments. */
function FeatureSection({ f, flip, tinted }: { f: Feature; flip: boolean; tinted: boolean }) {
  return (
    <section id={f.id} className={`scroll-mt-20 py-24 sm:py-32 ${tinted ? "bg-card" : ""}`}>
      <div className="mx-auto max-w-[1120px] px-4">
        <div className={`grid items-start gap-12 lg:gap-16 ${flip ? "lg:grid-cols-[7fr_5fr]" : "lg:grid-cols-[5fr_7fr]"}`}>
          <div className={`lg:sticky lg:top-28 ${flip ? "lg:order-2" : ""}`}>
            <p className="text-[15px] font-medium text-signal">{f.name}</p>
            <h2 className="type-heading mt-3 text-[clamp(2rem,3.6vw,3rem)]">{f.title}</h2>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-ink/60">{f.body}</p>
            <ul className="mt-10 flex flex-col gap-6">
              {f.points.map((p) => (
                <li key={p.title} className="border-t border-line pt-5">
                  <h3 className="text-[16px] font-semibold">{p.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink/60">{p.body}</p>
                </li>
              ))}
            </ul>
            {f.note && <p className="mt-8 text-[13px] text-mute">{f.note}</p>}
          </div>
          <div className={flip ? "lg:order-1" : ""}>
            <ScreenSwitcher items={f.shots} focus={!f.fullScreen} />
          </div>
        </div>
        {f.moments && <Moments items={f.moments} />}
      </div>
    </section>
  );
}

export function Features() {
  return (
    <>
      {features.map((f, i) => (
        <FeatureSection key={f.id} f={f} flip={i % 2 === 1} tinted={i % 2 === 0} />
      ))}
    </>
  );
}
