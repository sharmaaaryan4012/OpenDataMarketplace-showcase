import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, OG_IMAGES, SITE_URL, TWITTER_CARD } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How the TOUDM marketplace MVP handles data: files you open are processed in your browser and never uploaded, and the site uses no analytics or tracking cookies.",
  alternates: { canonical: `${SITE_URL}/privacy/` },
  openGraph: { url: `${SITE_URL}/privacy/`, title: "Privacy Policy | TOUDM", images: OG_IMAGES },
  twitter: { ...TWITTER_CARD, title: "Privacy Policy | TOUDM" },
};

export default function PrivacyPage() {
  return (
    <article className="wrap max-w-3xl py-14 sm:py-20">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted">Effective November 30, 2026</p>
      <div className="prose-legal mt-8">
        <p>This policy explains what happens to information when you use TOUDM at toudm.saaryan.com, operated by Aaryan Sharma.</p>
        <h2>Files and data you work with</h2>
        <p>
          CSV files you open are read, profiled and modeled inside your browser. They are not uploaded to any server. Listings you publish, including their raw rows, are saved in your browser&apos;s IndexedDB storage, and job history is saved in its local storage. Nothing in that storage is sent to the operator.
        </p>
        <p>You can delete a listing from its catalog page, clear job history from the Job history tab, or remove everything by clearing this site&apos;s data in your browser settings.</p>
        <h2>What the site collects</h2>
        <ul>
          <li>No accounts, no forms that submit to a server, and no analytics or advertising scripts.</li>
          <li>No cookies are set by the site.</li>
          <li>Fonts are served from the site itself, so no third-party font requests are made.</li>
        </ul>
        <h2>Hosting</h2>
        <p>
          The site is hosted on Vercel. Like any web host, Vercel processes standard request information such as IP address, user agent and requested URL to deliver pages and protect against abuse. See Vercel&apos;s privacy policy for details.
        </p>
        <h2>Children</h2>
        <p>The site is intended for professionals and is not directed at children under 13.</p>
        <h2>Changes</h2>
        <p>If a future version adds accounts or a hosted backend, this policy will be updated before that change ships, and the effective date above will change.</p>
        <h2>Contact</h2>
        <p>
          Privacy questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. See also the <Link href="/terms/">Terms of Service</Link>.
        </p>
      </div>
    </article>
  );
}
