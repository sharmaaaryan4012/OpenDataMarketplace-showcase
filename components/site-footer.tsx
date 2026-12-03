import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { CONTACT_EMAIL, PORTFOLIO_URL, REPO_URL, SITE_LONG_NAME, SITE_NAME } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="wrap grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-semibold" aria-label={`${SITE_NAME} home`}>
            <span className="text-accent">
              <LogoMark size={20} />
            </span>
            {SITE_NAME}
          </Link>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
            {SITE_LONG_NAME}. Designed and built by{" "}
            <a href={PORTFOLIO_URL} className="text-ink underline underline-offset-2">
              Aaryan Sharma
            </a>
            .
          </p>
        </div>
        <div>
          <p className="eyebrow mb-3">Product</p>
          <ul className="space-y-1 text-sm">
            <li><Link className="inline-block py-1.5 text-muted hover:text-ink" href="/marketplace/">Marketplace</Link></li>
            <li><Link className="inline-block py-1.5 text-muted hover:text-ink" href="/#how-it-works">How it works</Link></li>
            <li><Link className="inline-block py-1.5 text-muted hover:text-ink" href="/#design">Design</Link></li>
            <li><a className="inline-block py-1.5 text-muted hover:text-ink" href={REPO_URL}>Source code</a></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-3">About</p>
          <ul className="space-y-1 text-sm">
            <li><a className="inline-block py-1.5 text-muted hover:text-ink" href={PORTFOLIO_URL}>Portfolio</a></li>
            <li><a className="inline-block py-1.5 text-muted hover:text-ink" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
            <li><Link className="inline-block py-1.5 text-muted hover:text-ink" href="/terms/">Terms of Service</Link></li>
            <li><Link className="inline-block py-1.5 text-muted hover:text-ink" href="/privacy/">Privacy Policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="wrap py-5 font-mono text-xs text-muted">&copy; {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</p>
      </div>
    </footer>
  );
}
