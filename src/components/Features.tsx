import { ScreenSwitcher } from "./media/ScreenSwitcher";
import { features, type Feature } from "@/lib/shots";

function FeatureSection({ f, tinted }: { f: Feature; tinted: boolean }) {
  return (
    <section id={f.id} className={`scroll-mt-20 py-24 sm:py-32 ${tinted ? "bg-card" : ""}`}>
      <div className="mx-auto max-w-[1120px] px-4">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[15px] font-medium text-signal">{f.name}</p>
          <h2 className="type-heading mt-3 text-[clamp(2rem,4.4vw,3.4rem)]">{f.title}</h2>
          <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-ink/60">{f.body}</p>
        </div>
        <div className="mt-12 sm:mt-14">
          <ScreenSwitcher items={f.shots} focus={!f.fullScreen} />
        </div>
        <ul className="mx-auto mt-14 grid max-w-4xl gap-8 sm:grid-cols-3">
          {f.points.map((p) => (
            <li key={p.title} className="border-t border-line pt-5">
              <h3 className="text-[16px] font-semibold">{p.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink/60">{p.body}</p>
            </li>
          ))}
        </ul>
        {f.note && <p className="mt-8 text-center text-[13px] text-mute">{f.note}</p>}
      </div>
    </section>
  );
}

export function Features() {
  return (
    <>
      {features.map((f, i) => (
        <FeatureSection key={f.id} f={f} tinted={i % 2 === 0} />
      ))}
    </>
  );
}
