import Image from "next/image";
import { ArrowUp, Check, Minus, Plus, Download, HardDrive, Globe } from "lucide-react";
import { FooterNotch } from "./FooterNotch";
import { BUY_URL, DOWNLOAD_URL, PRO_PRICE_USD, VERSION, homePageFaqs, plans, privacy } from "@/lib/content";

export function Privacy() {
  return (
    <section id="privacy" className="scroll-mt-20 px-4 py-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-ink px-6 py-16 text-white sm:px-14 sm:py-20">
        <div className="pointer-events-none absolute -right-40 -bottom-56 size-[560px] rounded-full bg-[radial-gradient(circle,#ff4f12_0%,transparent_65%)] opacity-60" />
        <div className="relative grid gap-12 lg:grid-cols-2 lg:items-end">
          <h2 className="type-heading text-[clamp(2rem,4.4vw,3.4rem)]">
            No account to create. Your files, recordings and transcripts stay on your computer.
          </h2>
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <HardDrive className="size-5 text-signal" />
              <h3 className="mt-3 text-[15px] font-semibold">Stays on your Mac</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-white/60">
                {privacy.stays} Passwords marked secret are never shown or kept.
              </p>
            </div>
            <div>
              <Globe className="size-5 text-signal" />
              <h3 className="mt-3 text-[15px] font-semibold">Goes online when a feature needs it</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-white/60">
                {privacy.online} {privacy.coach} {privacy.background}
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
            <span className="type-display text-[64px]">${PRO_PRICE_USD}</span>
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
            The interview coach can use NotchAll AI, your Claude Code login or your own API key.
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
          {homePageFaqs.map((f) => (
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

/** The page's ending, the call to download and the footer, is one dark sheet: same colour, no seam between them. */
const SHEET = "bg-[#0d0c12] text-white";

export function FinalCta() {
  return (
    <section id="download" className={`relative mt-8 overflow-hidden rounded-t-[36px] px-4 pt-36 pb-4 text-center sm:rounded-t-[56px] sm:pt-44 ${SHEET}`}>
      {/* light from the notch, falling on the words */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(45%_60%_at_50%_0%,rgba(255,79,18,0.28)_0%,rgba(255,79,18,0.06)_50%,transparent_80%)]" />
      <FooterNotch />
      <div className="relative">
        <Image src="/notchall-icon.png" alt="NotchAll app icon" width={96} height={96} className="mx-auto" />
        <h2 className="type-display mt-6 text-[clamp(2.4rem,6vw,4.6rem)] uppercase">Put it to work</h2>
        <p className="mx-auto mt-4 max-w-md text-[16px] text-white/60">
          Version {VERSION} for macOS 13 and later. Also on Windows 10 or later and Linux.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href={DOWNLOAD_URL} className="flex h-12 items-center gap-2.5 rounded-full bg-white px-6 text-[15px] font-semibold text-ink transition hover:bg-white/90 active:scale-[0.97]">
            <Download className="size-4" /> Download for Mac
          </a>
          <a href={DOWNLOAD_URL} className="flex h-12 items-center rounded-full px-6 text-[15px] font-medium text-white/85 ring-1 ring-white/20 transition hover:text-white hover:ring-white/40 active:scale-[0.97]">
            Windows and Linux
          </a>
        </div>
      </div>
    </section>
  );
}

const footer = [
  {
    title: "Features",
    links: [
      ["iPhone sharing", "/features/share"],
      ["Interview coach", "/features/interview-coach"],
      ["Meetings", "/features/meetings"],
      ["Developer tools", "/features/developer-tools"],
      ["Music and lyrics", "/features/music"],
    ],
  },
  { title: "Get NotchAll", links: [["Download for Mac", DOWNLOAD_URL], ["Windows and Linux", DOWNLOAD_URL], ["Requirements", "/download"], ["Buy Pro", BUY_URL], ["Pricing", "/#pricing"]] },
  { title: "Help", links: [["Set up in a minute", "/#setup"], ["Privacy", "/#privacy"], ["Questions", "/#faq"]] },
];

export function Footer() {
  return (
    <footer className={`relative -mt-px overflow-hidden ${SHEET}`}>
      {/* the glow the notch gives off, rising from under the name */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-[radial-gradient(60%_80%_at_50%_100%,rgba(255,79,18,0.35)_0%,rgba(255,79,18,0.08)_45%,transparent_75%)]" />
      <div className="relative mx-auto max-w-6xl px-4 pt-24 sm:pt-32">
        <div className="mb-16 border-t border-white/10 sm:mb-20" />
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <Image src="/notchall-icon.png" alt="" width={32} height={32} className="rounded-[8px]" />
              <span className="type-wide text-[17px] font-semibold">NotchAll</span>
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] text-white/60">v{VERSION}</span>
            </div>
            <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-white/55">
              Your MacBook&apos;s notch, put to work. Music, files, coding agents and calls, one glance away.
            </p>
          </div>
          {footer.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="text-[13px] text-white/40">{c.title}</p>
              <ul className="mt-4 flex flex-col gap-3 text-[15px]">
                {c.links.map(([l, h]) => (
                  <li key={l}>
                    <a href={h} className="text-white/75 transition-colors hover:text-white">{l}</a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-20 flex flex-col gap-3 border-t border-white/10 pt-6 text-[13px] text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 MEC. All rights reserved.</p>
          <a href="#top" className="flex items-center gap-1.5 transition-colors hover:text-white">
            Back to top <ArrowUp className="size-3.5" />
          </a>
        </div>
      </div>

      {/* the name, too big for the page, sinking into the glow */}
      <p
        aria-hidden
        className="type-display relative mt-10 -mb-[0.22em] text-center text-[clamp(4rem,18.5vw,17rem)] leading-none whitespace-nowrap text-transparent select-none bg-linear-to-b from-white/[0.16] to-white/0 bg-clip-text"
      >
        NotchAll
      </p>
    </footer>
  );
}
