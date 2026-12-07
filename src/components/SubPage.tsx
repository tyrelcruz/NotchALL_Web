import Link from "next/link";
import { ArrowRight, Check, ChevronRight, Download, Minus, Plus } from "lucide-react";
import { ScreenSwitcher, type SwitchItem } from "@/components/media/ScreenSwitcher";
import { CropFrame, CropMedia, type FrameWidth } from "@/components/media/Screen";
import { cropFor } from "@/lib/focus";
import { DOWNLOAD_URL } from "@/lib/content";
import { featurePages, featurePath, type Faq, type FeaturePage, type PlanRow } from "@/lib/pages";
import type { Moment } from "@/lib/shots";
import { InterviewCoachSections } from "@/components/InterviewCoach";

// Building blocks for the pages under /features and /download, in the home page's design system.

/** The hero capture on a subpage: the 960 column, inside 16px of padding. */
export const PAGE_FRAME: FrameWidth = [{ min: 992, w: "960px" }, { w: "calc(100vw - 32px)" }];
/** The small moments: two cards a row from sm, in the 1120 column. */
const MOMENT_FRAME: FrameWidth = [
  { min: 1120, w: "532px" },
  { min: 640, w: "calc((100vw - 56px) / 2)" },
  { w: "calc(100vw - 32px)" },
];

export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-mute">
        {items.map((c, i) => (
          <li key={c.path} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 text-ink/30" aria-hidden />}
            {i < items.length - 1 ? (
              <Link href={c.path} className="transition-colors hover:text-ink">
                {c.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink/75">
                {c.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function DownloadButtons({ secondary }: { secondary: { href: string; label: string } }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <a
        href={DOWNLOAD_URL}
        className="flex h-12 items-center gap-2.5 rounded-full bg-ink px-6 text-[15px] font-medium text-white shadow-[0_14px_30px_-10px_rgba(0,0,0,0.55)] transition hover:-translate-y-px active:scale-[0.97]"
      >
        <Download className="size-4" />
        Download for Mac
      </a>
      <Link
        href={secondary.href}
        className="flex h-12 items-center gap-2 rounded-full bg-card px-6 text-[15px] font-medium ring-1 ring-line transition hover:ring-ink/30 active:scale-[0.97]"
      >
        {secondary.label}
        <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

/** One capture, cut to the notch, with no tabs. */
export function SingleShot({ item, priority }: { item: SwitchItem; priority?: boolean }) {
  const crop = cropFor([item.src]);
  if (!crop) return null;
  return (
    <figure className="flex flex-col gap-5">
      <CropFrame crop={crop} className="shadow-[0_40px_80px_-40px_rgba(20,10,40,0.55)]">
        <CropMedia shot={item} crop={crop} frame={PAGE_FRAME} fetchPriority={priority ? "high" : undefined} />
      </CropFrame>
      {item.caption && (
        <figcaption className="mx-auto max-w-xl text-center text-[15px] leading-relaxed text-ink/60">{item.caption}</figcaption>
      )}
    </figure>
  );
}

function Moments({ heading, items }: { heading: string; items: Moment[] }) {
  const crop = cropFor(items.map((m) => m.src));
  if (!crop) return null;
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-[1120px] px-4">
        <h2 className="type-heading text-[clamp(1.8rem,3.2vw,2.6rem)]">{heading}</h2>
        <ul className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2">
          {items.map((m) => (
            <li key={m.src}>
              <CropFrame crop={crop}>
                <CropMedia shot={{ src: m.src, alt: m.alt }} crop={crop} frame={MOMENT_FRAME} />
              </CropFrame>
              <h3 className="mt-4 text-[16px] font-semibold">{m.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-ink/60">{m.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function PlanValue({ v }: { v: string | boolean }) {
  if (v === true) return <Check className="mx-auto size-5 text-signal" strokeWidth={2.5} aria-label="Included" />;
  if (v === false) return <Minus className="mx-auto size-4 text-ink/25" aria-label="Not included" />;
  return <span className="text-[14px] text-ink/70">{v}</span>;
}

export function PlanTable({ rows }: { rows: PlanRow[] }) {
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="text-[13px] text-mute">
          <th className="py-3 pr-4 font-normal">What you get</th>
          <th className="w-24 px-2 py-3 text-center font-normal">Free</th>
          <th className="w-24 px-2 py-3 text-center font-semibold text-ink">Pro</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.feature} className="border-t border-line">
            <td className="py-3.5 pr-4 text-[15px]">{p.feature}</td>
            <td className="px-2 py-3.5 text-center"><PlanValue v={p.free} /></td>
            <td className="bg-signal-soft/40 px-2 py-3.5 text-center"><PlanValue v={p.pro} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FaqList({ heading = "Questions people ask", faqs }: { heading?: string; faqs: Faq[] }) {
  return (
    <section id="faq" className="mx-auto max-w-[1120px] scroll-mt-20 px-4 py-24 sm:py-28">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <h2 className="type-heading text-[clamp(1.8rem,3.2vw,2.6rem)]">{heading}</h2>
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

/** Cards to the other feature pages, plus home and download. */
export function MorePages({ current }: { current?: string }) {
  const others = featurePages.filter((p) => p.slug !== current);
  return (
    <section aria-labelledby="more-heading" className="mx-auto max-w-[1120px] px-4 pb-24 sm:pb-28">
      <h2 id="more-heading" className="type-heading text-[clamp(1.8rem,3.2vw,2.6rem)]">
        More of what the notch can do
      </h2>
      <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {others.map((p) => (
          <li key={p.slug}>
            <Link
              href={featurePath(p.slug)}
              className="group flex h-full flex-col rounded-[24px] bg-card p-6 ring-1 ring-line transition hover:ring-ink/30"
            >
              <span className="flex items-center justify-between gap-3 text-[16px] font-semibold">
                {p.name}
                <ArrowRight className="size-4 text-ink/40 transition group-hover:translate-x-0.5 group-hover:text-signal" />
              </span>
              <span className="mt-2 text-[15px] leading-relaxed text-ink/60">{p.blurb}</span>
            </Link>
          </li>
        ))}
        <li className={(others.length + 1) % 3 === 2 ? "lg:col-span-2" : ""}>
          <Link
            href="/"
            className="group flex h-full flex-col rounded-[24px] bg-ink p-6 text-white transition hover:bg-ink/90"
          >
            <span className="flex items-center justify-between gap-3 text-[16px] font-semibold">
              Everything in NotchAll
              <ArrowRight className="size-4 text-white/50 transition group-hover:translate-x-0.5 group-hover:text-signal" />
            </span>
            <span className="mt-2 text-[15px] leading-relaxed text-white/60">
              Every tab, the alerts on the closed notch, privacy and pricing, on the home page.
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}

/** A whole feature page's body, between the nav and the closing download section. */
export function FeaturePageBody({ page }: { page: FeaturePage }) {
  const crumbs = [
    { name: "Home", path: "/" },
    { name: page.name, path: featurePath(page.slug) },
  ];
  const cross = page.crossLink ? featurePages.find((p) => p.slug === page.crossLink!.slug) : undefined;

  return (
    <>
      <section id="top" className="relative overflow-hidden px-4 pt-28 pb-20 sm:pt-36">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,#ffffff_0%,transparent_70%)]" />
        <div className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
          <Breadcrumbs items={crumbs} />
          <p className="mt-8 text-[15px] font-medium text-signal">{page.name}</p>
          <h1 className="type-heading mt-3 text-[clamp(2.2rem,5.4vw,4.2rem)]">{page.h1}</h1>
          <p className="mt-6 max-w-[38rem] text-[clamp(1rem,1.6vw,1.15rem)] leading-relaxed text-ink/65">{page.lede}</p>
          <div className="mt-9">
            <DownloadButtons secondary={{ href: "/download", label: "Requirements and install" }} />
          </div>
        </div>
        <div className="relative mx-auto mt-14 max-w-[960px] sm:mt-16">
          {page.shots.length > 1 ? (
            <ScreenSwitcher items={page.shots} focus={page.focus} frame={PAGE_FRAME} fetchPriority="high" />
          ) : (
            <SingleShot item={page.shots[0]} priority />
          )}
        </div>
      </section>

      {page.slug === "interview-coach" ? <InterviewCoachSections /> : page.sections.map((s, i) => (
        <section key={s.heading} className={`py-20 sm:py-28 ${i % 2 === 0 ? "bg-card" : ""}`}>
          <div className="mx-auto grid max-w-[1120px] gap-10 px-4 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              <h2 className="type-heading text-[clamp(1.8rem,3.2vw,2.6rem)]">{s.heading}</h2>
              {s.intro && <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink/60">{s.intro}</p>}
            </div>
            <ul className="flex flex-col gap-6">
              {s.blocks.map((b) => (
                <li key={b.title} className="border-t border-line pt-5">
                  <h3 className="text-[17px] font-semibold">{b.title}</h3>
                  <p className="mt-1.5 max-w-xl text-[16px] leading-relaxed text-ink/60">{b.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}

      {page.moments && <Moments heading={page.moments.heading} items={page.moments.items} />}

      <section className="px-4 py-8">
        <div className="mx-auto grid max-w-[1120px] gap-3 lg:grid-cols-2">
          <div className="rounded-[28px] bg-card p-7 ring-1 ring-line sm:p-9">
            <h2 className="type-heading text-[clamp(1.5rem,2.4vw,2rem)]">What you need</h2>
            <ul className="mt-6 flex flex-col gap-3">
              {page.needs.map((n) => (
                <li key={n} className="flex gap-3 text-[15px] leading-relaxed text-ink/70">
                  <Check className="mt-1 size-4 shrink-0 text-signal" strokeWidth={2.5} aria-hidden />
                  {n}
                </li>
              ))}
            </ul>
            {page.setup && (
              <>
                <h3 className="mt-8 text-[16px] font-semibold">{page.setup.heading}</h3>
                <ol className="mt-3 flex flex-col gap-2 text-[15px] leading-relaxed text-ink/70">
                  {page.setup.steps.map((st, i) => (
                    <li key={st} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-white">
                        {i + 1}
                      </span>
                      {st}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
          <div className="flex flex-col rounded-[28px] bg-card p-7 ring-1 ring-line sm:p-9">
            <h2 className="type-heading text-[clamp(1.5rem,2.4vw,2rem)]">Free and Pro</h2>
            <div className="mt-4">
              <PlanTable rows={page.plan} />
            </div>
            <p className="mt-5 text-[14px] leading-relaxed text-ink/60">
              Every install starts with 14 days of Pro, then continues on Free.{" "}
              <Link href="/#pricing" className="font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                See all plans
              </Link>
            </p>
            <div className="mt-auto pt-8">
              <h3 className="text-[16px] font-semibold">Privacy</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink/60">{page.privacy}</p>
            </div>
          </div>
        </div>
        {page.crossLink && cross && (
          <p className="mx-auto mt-8 max-w-[1120px] text-center text-[16px] text-ink/70">
            {page.crossLink.text}{" "}
            <Link
              href={featurePath(cross.slug)}
              className="font-medium text-ink underline decoration-signal underline-offset-4 hover:text-signal"
            >
              {page.crossLink.label}
            </Link>
          </p>
        )}
      </section>

      <FaqList faqs={page.faqs} />
      <MorePages current={page.slug} />
    </>
  );
}
