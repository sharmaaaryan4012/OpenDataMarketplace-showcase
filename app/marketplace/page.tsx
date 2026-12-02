import type { Metadata } from "next";
import { Marketplace } from "@/components/market/marketplace";
import { OG_IMAGES, SITE_URL, TWITTER_CARD } from "@/lib/site";

const TITLE = "Marketplace: browse datasets, list your own, run clean-room jobs";
const DESCRIPTION =
  "Browse private datasets by schema and synthetic preview, list your own CSV with automatic personal-data withholding, and run escrow-backed training jobs in a zero-egress clean room. Runs entirely in your browser.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/marketplace/` },
  openGraph: { url: `${SITE_URL}/marketplace/`, title: `${TITLE} | TOUDM`, description: DESCRIPTION, images: OG_IMAGES },
  twitter: { ...TWITTER_CARD, title: `${TITLE} | TOUDM`, description: DESCRIPTION },
};

export default function MarketplacePage() {
  return (
    <>
      <div className="border-b border-line">
        <div className="wrap py-10 sm:py-12">
          <p className="eyebrow">Marketplace</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Private data, previewed and computed on</h1>
          <p className="mt-3 max-w-2xl text-muted">
            The sample listings use generated data with no real people. Anything you list is processed and saved only in this browser, and payments are simulated.
          </p>
        </div>
      </div>
      <Marketplace />
    </>
  );
}
