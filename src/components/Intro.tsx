import { Code2, Mic, Coffee } from "lucide-react";
import { DOWNLOAD_URL, worksWith } from "@/lib/content";

export function WorksWith() {
  const row = [...worksWith, ...worksWith];
  return (
    <section aria-label="Works with" className="py-10">
      <p className="text-center text-[13px] text-mute">Shows what&apos;s happening in</p>
      <div className="relative mt-5 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_15%,#000_85%,transparent)]">
        <ul className="marquee flex w-max gap-14 pr-14">
          {row.map((n, i) => (
            <li key={i} aria-hidden={i >= worksWith.length} className="type-wide text-[20px] font-medium whitespace-nowrap text-ink/35">
              {n}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const people = [
  {
    icon: Code2,
    title: "Developers",
    href: "#developers",
    body: "Follow Claude Code, Codex and Gemini sessions, answer approvals, and see CI pass without switching windows.",
  },
  {
    icon: Mic,
    title: "Meetings and interviews",
    href: "#interview",
    body: "A teleprompter right under your camera, a coach that suggests answers live, and transcripts made on your Mac.",
  },
  {
    icon: Coffee,
    title: "Everyone with a notch",
    href: "#everyday",
    body: "The song that's playing, files you need in a minute, AirPods battery and calls, all in the space you already have.",
  },
];

export function Audience() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 sm:py-32">
      <div className="grid gap-10 lg:grid-cols-[1fr_300px] lg:items-start">
        <div>
          <h2 className="type-heading max-w-xl text-[clamp(2rem,4.4vw,3.4rem)]">
            The black bar at the top of your screen can do more.
          </h2>
          <div className="mt-14 grid gap-10 sm:grid-cols-3">
            {people.map((p) => (
              <div key={p.title}>
                <p.icon className="size-5 text-signal" />
                <h3 className="mt-4 text-[16px] font-semibold">
                  <a href={p.href} className="underline-offset-4 hover:underline">{p.title}</a>
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink/60">{p.body}</p>
              </div>
            ))}
          </div>
        </div>

        <aside className="relative overflow-hidden rounded-[28px] bg-card p-6 ring-1 ring-line">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[linear-gradient(180deg,transparent,#ffd9c7_45%,#ff7a3d_100%)]" />
          <div className="relative flex min-h-[260px] flex-col">
            <p className="type-heading text-[26px]">14 days of Pro, on us</p>
            <p className="mt-3 text-[14px] leading-relaxed text-ink/60">
              No account, no card. When the trial ends you keep the free version, and nothing stops working.
            </p>
            <a
              href={DOWNLOAD_URL}
              className="mt-auto flex h-11 w-fit items-center rounded-full bg-ink px-5 text-[14px] font-medium text-white transition active:scale-95"
            >
              Start the trial
            </a>
          </div>
        </aside>
      </div>
    </section>
  );
}
