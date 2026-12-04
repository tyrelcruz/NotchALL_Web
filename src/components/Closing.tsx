import Image from "next/image";
import { Check, Minus, Plus, Download, HardDrive, Globe } from "lucide-react";
import { BUY_URL, DOWNLOAD_URL, VERSION, faqs, plans } from "@/lib/content";

export function Privacy() {
  return (
    <section className="px-4 py-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-ink px-6 py-16 text-white sm:px-14 sm:py-20">
        <div className="pointer-events-none absolute -right-40 -bottom-56 size-[560px] rounded-full bg-[radial-gradient(circle,#ff4f12_0%,transparent_65%)] opacity-60" />
        <div className="relative grid gap-12 lg:grid-cols-2 lg:items-end">
          <h2 className="type-heading text-[clamp(2rem,4.4vw,3.4rem)]">
            Everything runs on your computer. There&apos;s no account to create.
          </h2>
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <HardDrive className="size-5 text-signal" />
              <h3 className="mt-3 text-[15px] font-semibold">Stays on your Mac</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-white/60">
                Files, notes, recordings, clipboard and transcripts. Passwords marked secret are never shown or kept.
              </p>
            </div>
            <div>
              <Globe className="size-5 text-signal" />
              <h3 className="mt-3 text-[15px] font-semibold">Leaves only when you use it</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-white/60">
                Lyrics, stock prices, your Claude usage, the coach&apos;s question and license checks.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Cell({ v }: { v: string | boolean }) {
  if (v === true) return <Check className="mx-auto size-5 text-signal" strokeWidth={2.5} aria-label="Included" />;
  if (v === false) return <Minus className="mx-auto size-4 text-ink/25" aria-label="Not included" />;
  return <span className="text-[14px] text-ink/70">{v}</span>;
}

export function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 py-24 sm:py-32">
      <h2 className="type-heading mx-auto max-w-2xl text-center text-[clamp(2rem,4.4vw,3.4rem)]">
        Free to use. Pro when you want more.
      </h2>
      <div className="mt-14 grid gap-3 lg:grid-cols-[1fr_340px]">
        <div className="overflow-x-auto rounded-[28px] bg-card p-2 ring-1 ring-line sm:p-4">
          <table className="w-full min-w-[480px] text-left">
            <thead>
              <tr className="text-[13px] text-mute">
                <th className="px-4 py-3 font-normal">What you get</th>
                <th className="w-32 px-4 py-3 text-center font-normal">Free</th>
                <th className="w-32 px-4 py-3 text-center font-semibold text-ink">Pro</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.feature} className="border-t border-line">
                  <td className="px-4 py-3.5 text-[15px]">{p.feature}</td>
                  <td className="px-4 py-3.5 text-center"><Cell v={p.free} /></td>
                  <td className="bg-signal-soft/40 px-4 py-3.5 text-center"><Cell v={p.pro} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col rounded-[28px] bg-ink p-7 text-white">
          <p className="text-[15px] text-white/60">NotchAll Pro</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="type-display text-[64px]">$29</span>
            <span className="text-[15px] text-white/60">one time</span>
          </p>
          <ul className="mt-6 flex flex-col gap-3 text-[14px] text-white/80">
            {["Up to 2 computers", "A year of updates included", "Your version keeps working after that", "14-day trial with every install"].map((t) => (
              <li key={t} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-signal" strokeWidth={2.5} />{t}</li>
            ))}
          </ul>
          <a href={BUY_URL} className="mt-8 flex h-12 items-center justify-center rounded-full bg-signal text-[15px] font-semibold text-white transition hover:brightness-110 active:scale-[0.98]">
            Buy Pro
          </a>
          <a href={DOWNLOAD_URL} className="mt-2 flex h-12 items-center justify-center rounded-full text-[15px] font-medium text-white/80 ring-1 ring-white/20 transition hover:text-white active:scale-[0.98]">
            Try it free first
          </a>
          <p className="mt-5 text-[12px] leading-relaxed text-white/45">
            The interview coach&apos;s hosted AI is an optional subscription. You can use Claude Code or your own API key instead.
          </p>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-6xl px-4 py-24 sm:py-32">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.3fr]">
        <div className="flex flex-col gap-10">
          <h2 className="type-heading text-[clamp(2rem,4.4vw,3.4rem)]">Questions people ask</h2>
          <div className="w-full max-w-[320px] rounded-[24px] bg-card p-6 ring-1 ring-line">
            <p className="text-[15px] font-semibold">Something not working?</p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink/60">
              Most fixes are one permission away. Open the menu bar icon and choose Restart NotchAll if anything looks stuck.
            </p>
          </div>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex cursor-pointer items-center justify-between gap-6 py-5 text-[17px] font-medium transition-colors hover:text-ink/70">
                {f.q}
                <Plus className="faq-plus size-5 shrink-0 text-ink/40 transition-transform duration-300" />
              </summary>
              <p className="max-w-xl pb-6 text-[15px] leading-relaxed text-ink/60">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section id="download" className="px-4 pb-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-card px-6 pt-20 pb-0 text-center ring-1 ring-line">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-[radial-gradient(70%_100%_at_50%_100%,#ff7a3d_0%,#ffd9c7_45%,transparent_80%)]" />
        <div className="relative">
          <Image src="/notchall-icon.png" alt="NotchAll app icon" width={96} height={96} className="mx-auto" />
          <h2 className="type-display mt-6 text-[clamp(2.4rem,6vw,4.6rem)] uppercase">Put it to work</h2>
          <p className="mx-auto mt-4 max-w-md text-[16px] text-ink/65">
            Version {VERSION} for macOS 13 and later. Also on Windows 10 and Linux.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={DOWNLOAD_URL} className="flex h-12 items-center gap-2.5 rounded-full bg-ink px-6 text-[15px] font-medium text-white transition active:scale-[0.97]">
              <Download className="size-4" /> Download for Mac
            </a>
            <a href={DOWNLOAD_URL} className="flex h-12 items-center rounded-full bg-card/70 px-6 text-[15px] font-medium ring-1 ring-ink/10 backdrop-blur transition active:scale-[0.97]">
              Windows and Linux
            </a>
          </div>
          {/* A closed notch sitting on the edge, as the sign-off */}
          <div className="mx-auto mt-20 h-10 w-56 rounded-t-[20px] bg-ink" />
        </div>
      </div>
    </section>
  );
}

const footer = [
  { title: "Product", links: [["iPhone sharing", "#share"], ["Interview coach", "#interview"], ["Meetings", "#meetings"], ["Developer tools", "#developers"], ["Pricing", "#pricing"], ["FAQ", "#faq"]] },
  { title: "Get it", links: [["Download for Mac", DOWNLOAD_URL], ["Windows and Linux", DOWNLOAD_URL], ["Buy Pro", BUY_URL]] },
];

export function Footer() {
  return (
    <footer className="mx-auto max-w-6xl px-4 pt-16 pb-12">
      <div className="flex flex-col justify-between gap-10 sm:flex-row">
        <div className="max-w-xs">
          <div className="flex items-center gap-2">
            <Image src="/notchall-icon.png" alt="" width={24} height={24} />
            <span className="type-wide text-[15px] font-semibold">NotchAll</span>
          </div>
          <p className="mt-3 text-[14px] leading-relaxed text-ink/55">Your MacBook&apos;s notch, put to work.</p>
        </div>
        <div className="flex gap-16">
          {footer.map((c) => (
            <div key={c.title}>
              <p className="text-[13px] text-mute">{c.title}</p>
              <ul className="mt-3 flex flex-col gap-2 text-[14px]">
                {c.links.map(([l, h]) => (
                  <li key={l}><a href={h} className="text-ink/75 transition-colors hover:text-ink">{l}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-14 text-[12px] text-mute">© 2026 MEC. All rights reserved.</p>
    </footer>
  );
}
