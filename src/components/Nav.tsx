"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { DOWNLOAD_URL, VERSION } from "@/lib/content";

const links = [
  { href: "/#developers", label: "Developers" },
  { href: "/#interview", label: "Interviews" },
  { href: "/#share", label: "iPhone" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="fixed inset-x-0 top-3 z-50 flex justify-center px-3">
      <nav
        className={`flex h-12 w-full max-w-[760px] items-center justify-between gap-4 rounded-full pr-1.5 pl-3 transition-[background,box-shadow] duration-300 ${scrolled ? "bg-card/80 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-black/5 backdrop-blur-xl" : "bg-transparent"}`}
      >
        <Link href="/" className="flex items-center gap-2">
          <Image src="/notchall-icon.png" alt="" width={26} height={26} className="rounded-[7px]" />
          <span className="type-wide text-[15px] font-semibold tracking-tight">NotchAll</span>
          <span className="rounded-md bg-ink/6 px-1.5 py-0.5 text-[11px] text-mute">v{VERSION}</span>
        </Link>
        <ul className="hidden items-center gap-6 text-[14px] text-ink/70 md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="transition-colors hover:text-ink">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <a
          href={DOWNLOAD_URL}
          className="flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-white transition active:scale-95"
        >
          <Download className="size-3.5" />
          Download
        </a>
      </nav>
    </header>
  );
}
