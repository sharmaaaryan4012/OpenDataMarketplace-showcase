"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/logo";
import { NAV, PORTFOLIO_URL, SITE_NAME } from "@/lib/site";

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95">
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 font-semibold tracking-tight" aria-label={`${SITE_NAME} home`} onClick={() => setOpen(false)}>
          <span className="text-accent">
            <LogoMark />
          </span>
          <span className="text-[1.05rem]">{SITE_NAME}</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded px-3 py-2 text-sm text-muted hover:text-ink">
              {n.label}
            </Link>
          ))}
          <a href={PORTFOLIO_URL} className="rounded px-3 py-2 text-sm text-muted hover:text-ink">
            Portfolio
          </a>
          <Link href="/marketplace/#sell" className="btn btn-primary ml-2 min-h-10 text-sm">
            List a dataset
          </Link>
        </nav>

        <button
          type="button"
          className="btn min-h-11 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t border-line bg-bg md:hidden">
          <div className="wrap flex flex-col py-2">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="border-b border-line py-3.5 text-base">
                {n.label}
              </Link>
            ))}
            <a href={PORTFOLIO_URL} className="border-b border-line py-3.5 text-base">
              Portfolio
            </a>
            <Link href="/marketplace/#sell" onClick={() => setOpen(false)} className="btn btn-primary my-3">
              List a dataset
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
