import { worksWith } from "@/lib/content";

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
