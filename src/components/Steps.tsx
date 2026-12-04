import { UserX, RefreshCw, ShieldCheck } from "lucide-react";

const steps = [
  {
    title: "Download and drag to Applications",
    body: "One .dmg, one drag. Updates install by themselves after that.",
    visual: (
      <div className="flex items-center gap-3">
        <div className="grid size-14 place-items-center rounded-2xl bg-ink">
          <span className="h-2.5 w-7 rounded-full bg-white/90" />
        </div>
        <span className="h-px w-8 border-t border-dashed border-ink/30" />
        <div className="grid h-14 w-16 place-items-center rounded-xl bg-paper text-[11px] text-mute ring-1 ring-line">Apps</div>
      </div>
    ),
  },
  {
    title: "Find it in the menu bar",
    body: "NotchAll lives up top, not in the Dock. Nothing else to manage.",
    visual: (
      <div className="flex h-8 w-52 items-center justify-end gap-3 rounded-lg bg-paper px-3 text-[11px] text-mute ring-1 ring-line">
        <span className="h-1.5 w-5 rounded-full bg-ink" />
        <span>Wi-Fi</span>
        <span>9:41</span>
      </div>
    ),
  },
  {
    title: "Pick what you use",
    body: "A short setup asks what you use the Mac for and turns on the matching tabs.",
    visual: (
      <div className="flex flex-wrap justify-center gap-1.5">
        {["Coding", "Music", "Meetings", "Design"].map((t, i) => (
          <span key={t} className={`rounded-full px-3 py-1 text-[12px] ${i < 2 ? "bg-ink text-white" : "bg-paper text-ink/60 ring-1 ring-line"}`}>
            {t}
          </span>
        ))}
      </div>
    ),
  },
  {
    title: "Glance up",
    body: "Hover the notch to open it. Alerts come and go on their own.",
    visual: (
      <div className="flex h-9 w-56 items-center justify-between rounded-b-[18px] bg-ink px-4 text-[12px] text-white">
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-ok" />Build</span>
        <span className="text-ok">Passed</span>
      </div>
    ),
  },
];

const promises = [
  { icon: UserX, title: "No account", body: "Everything runs on your computer." },
  { icon: RefreshCw, title: "Updates itself", body: "Checks every 6 hours, installs when you quit." },
  { icon: ShieldCheck, title: "Nothing breaks", body: "After the trial, the free version keeps working." },
];

export function Steps() {
  return (
    <section id="setup" className="mx-auto scroll-mt-20 max-w-6xl px-4 py-24 sm:py-32">
      <h2 className="type-heading text-center text-[clamp(2rem,4.4vw,3.4rem)]">Set up in a minute</h2>
      <ol className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex flex-col rounded-[24px] bg-card p-5 ring-1 ring-line">
            <div className="grid h-36 place-items-center">{s.visual}</div>
            <span className="mt-4 text-[13px] text-signal tabular-nums">Step {i + 1}</span>
            <h3 className="mt-1 text-[16px] font-semibold">{s.title}</h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink/60">{s.body}</p>
          </li>
        ))}
      </ol>
      <ul className="mt-12 grid gap-6 text-center sm:grid-cols-3">
        {promises.map((p) => (
          <li key={p.title} className="flex flex-col items-center">
            <p.icon className="size-5 text-ink/50" />
            <span className="mt-2 text-[14px] font-semibold">{p.title}</span>
            <span className="mt-0.5 text-[14px] text-ink/55">{p.body}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
