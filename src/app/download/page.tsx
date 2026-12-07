import type { Metadata } from "next";
import Link from "next/link";
import { Check, Download } from "lucide-react";
import { Nav } from "@/components/Nav";
import { FinalCta, Footer } from "@/components/Closing";
import { Breadcrumbs, FaqList, MorePages, PlanTable, SingleShot } from "@/components/SubPage";
import { PageStructuredData } from "@/components/PageStructuredData";
import { BUY_URL, DOWNLOAD_URL, VERSION, plans } from "@/lib/content";
import { heroShots } from "@/lib/shots";
import { downloadPage as d } from "@/lib/pages";
import { HOME_DESCRIPTION, PRO_PRICE_USD, pageMetadata } from "@/lib/seo";

const PATH = "/download";

export const metadata: Metadata = pageMetadata({ title: d.title, description: d.description, path: PATH });

const nowPlaying = heroShots.find((s) => s.src === "day-nowplaying")!;

export default function DownloadRoute() {
  return (
    <>
      <PageStructuredData
        path={PATH}
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Download", path: PATH },
        ]}
        faqs={d.faqs}
        app={{ description: HOME_DESCRIPTION, screenshots: heroShots.map((s) => s.src) }}
      />
      <Nav />
      <main>
        <section id="top" className="relative overflow-hidden px-4 pt-28 pb-20 sm:pt-36">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,#ffffff_0%,transparent_70%)]" />
          <div className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
            <Breadcrumbs
              items={[
                { name: "Home", path: "/" },
                { name: "Download", path: PATH },
              ]}
            />
            <h1 className="type-heading mt-8 text-[clamp(2.4rem,6vw,4.6rem)]">{d.h1}</h1>
            <p className="mt-6 max-w-[36rem] text-[clamp(1rem,1.6vw,1.15rem)] leading-relaxed text-ink/65">{d.lede}</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <a
                href={DOWNLOAD_URL}
                className="flex h-12 items-center gap-2.5 rounded-full bg-ink px-6 text-[15px] font-medium text-white shadow-[0_14px_30px_-10px_rgba(0,0,0,0.55)] transition hover:-translate-y-px active:scale-[0.97]"
              >
                <Download className="size-4" />
                Download for Mac
              </a>
              <a
                href={DOWNLOAD_URL}
                className="flex h-12 items-center gap-2.5 rounded-full bg-card px-6 text-[15px] font-medium ring-1 ring-line transition hover:ring-ink/30 active:scale-[0.97]"
              >
                <Download className="size-4" />
                Windows and Linux
              </a>
            </div>
            <p className="mt-4 text-[13px] text-mute">Version {VERSION}</p>
          </div>
          <div className="relative mx-auto mt-14 max-w-[960px] sm:mt-16">
            <SingleShot item={nowPlaying} priority />
          </div>
        </section>

        <section className="bg-card py-20 sm:py-28">
          <div className="mx-auto grid max-w-[1120px] gap-10 px-4 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              <h2 className="type-heading text-[clamp(1.8rem,3.2vw,2.6rem)]">System requirements</h2>
              <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink/60">{d.noNotch}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-3">
              {d.requirements.map((r) => (
                <li key={r.title} className="rounded-[24px] bg-paper p-6">
                  <h3 className="text-[17px] font-semibold">{r.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink/65">{r.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="py-20 sm:py-28">
          <div className="mx-auto grid max-w-[1120px] gap-10 px-4 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              <h2 className="type-heading text-[clamp(1.8rem,3.2vw,2.6rem)]">Install on your Mac</h2>
              <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink/60">
                There&apos;s no account to create. Your files, recordings and transcripts stay on your computer.
              </p>
            </div>
            <ol className="flex flex-col gap-6">
              {d.install.map((step, i) => (
                <li key={step} className="flex gap-4 border-t border-line pt-5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[14px] font-semibold text-white">
                    {i + 1}
                  </span>
                  <p className="pt-1 text-[16px] leading-relaxed text-ink/75">{step}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-card py-20 sm:py-28">
          <div className="mx-auto grid max-w-[1120px] gap-10 px-4 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              <h2 className="type-heading text-[clamp(1.8rem,3.2vw,2.6rem)]">Permissions</h2>
              <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink/60">
                macOS asks for each one only when you first use a feature that needs it.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left">
                <thead>
                  <tr className="text-[13px] text-mute">
                    <th className="py-3 pr-4 font-normal">Permission</th>
                    <th className="py-3 font-normal">Needed for</th>
                  </tr>
                </thead>
                <tbody>
                  {d.permissions.map((p) => (
                    <tr key={p.name} className="border-t border-line">
                      <td className="py-3.5 pr-4 text-[15px] font-medium">{p.name}</td>
                      <td className="py-3.5 text-[15px] text-ink/65">{p.for}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="px-4 py-20 sm:py-28">
          <div className="mx-auto max-w-[1120px]">
            <h2 className="type-heading max-w-2xl text-[clamp(1.8rem,3.2vw,2.6rem)]">Free, the trial and Pro</h2>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-ink/60">
              Every install starts with 14 days of Pro, then continues on Free. Your data and settings stay, and the Free limits below apply again.
            </p>
            <div className="mt-10 grid gap-3 lg:grid-cols-[1fr_340px]">
              <div className="overflow-x-auto rounded-[28px] bg-card p-4 ring-1 ring-line sm:p-6">
                <div className="min-w-[420px]">
                  <PlanTable rows={plans} />
                </div>
              </div>
              <div className="flex flex-col rounded-[28px] bg-ink p-7 text-white">
                <p className="text-[15px] text-white/60">NotchAll Pro</p>
                <p className="mt-2 flex items-baseline gap-2">
                  <span className="type-display text-[64px]">${PRO_PRICE_USD}</span>
                  <span className="text-[15px] text-white/60">one time</span>
                </p>
                <ul className="mt-6 flex flex-col gap-3 text-[14px] text-white/80">
                  {["Up to 2 computers", "A year of updates included", "Your version keeps working after that", "Activate with a license key in Settings, License"].map((t) => (
                    <li key={t} className="flex gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-signal" strokeWidth={2.5} aria-hidden />
                      {t}
                    </li>
                  ))}
                </ul>
                <a
                  href={BUY_URL}
                  className="mt-8 flex h-12 items-center justify-center rounded-full bg-signal text-[15px] font-semibold text-white transition hover:brightness-110 active:scale-[0.98]"
                >
                  Buy Pro
                </a>
                <p className="mt-5 text-[12px] leading-relaxed text-white/45">
                  Updates: NotchAll checks every 6 hours and installs the update when you quit it.
                </p>
              </div>
            </div>
            <p className="mt-8 text-[15px] text-ink/60">
              Want to know what each feature does first?{" "}
              <Link href="/" className="font-medium text-ink underline decoration-signal underline-offset-4 hover:text-signal">
                See everything on the home page
              </Link>
            </p>
          </div>
        </section>

        <FaqList faqs={d.faqs} />
        <MorePages />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
