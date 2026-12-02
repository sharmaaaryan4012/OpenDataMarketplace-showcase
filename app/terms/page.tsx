import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, OG_IMAGES, SITE_URL, TWITTER_CARD } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using the TOUDM marketplace MVP, a browser-based demonstration of private data listings, synthetic previews and clean-room compute.",
  alternates: { canonical: `${SITE_URL}/terms/` },
  openGraph: { url: `${SITE_URL}/terms/`, title: "Terms of Service | TOUDM", images: OG_IMAGES },
  twitter: { ...TWITTER_CARD, title: "Terms of Service | TOUDM" },
};

export default function TermsPage() {
  return (
    <article className="wrap max-w-3xl py-14 sm:py-20">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted">Effective November 30, 2026</p>
      <div className="prose-legal mt-8">
        <p>
          These terms cover your use of TOUDM at toudm.saaryan.com (the &quot;site&quot;), operated by Aaryan Sharma. By using the site you agree to them. If you do not agree, please do not use the site.
        </p>
        <h2>What the site is</h2>
        <p>
          The site is a minimum viable product that demonstrates a private data marketplace. All processing, including CSV parsing, schema introspection, synthetic preview generation, fidelity scoring and the clean-room job runner, happens in your browser. Listings and jobs are stored only on your device.
        </p>
        <ul>
          <li>Payments and escrow are simulated. No money is charged, held or paid out, and prices shown are not offers.</li>
          <li>The browser clean room demonstrates the protocol. It is not a hardware security boundary and must not be relied on to protect sensitive data.</li>
          <li>Sample datasets are generated and do not describe real people or organizations.</li>
        </ul>
        <h2>Your data</h2>
        <p>
          You are responsible for any file you open in the site. Only use data you have the right to use. Do not use the MVP to process regulated data such as protected health information, payment card data or government identifiers. Because the site never uploads your files, the operator does not receive, store or review them.
        </p>
        <h2>Acceptable use</h2>
        <p>Do not use the site to break the law, to attack the site or its hosting, or to infringe anyone&apos;s rights.</p>
        <h2>No warranty</h2>
        <p>
          The site is provided as is and as available, without warranties of any kind, including fitness for a particular purpose, accuracy of synthetic data or fidelity scores, and availability. Synthetic previews are statistical approximations and may differ from the source data.
        </p>
        <h2>Limitation of liability</h2>
        <p>
          To the fullest extent permitted by law, the operator is not liable for any indirect, incidental or consequential damages, or for any loss of data, arising from your use of the site.
        </p>
        <h2>Changes</h2>
        <p>These terms may be updated as the product develops. The effective date above will change when they do.</p>
        <h2>Contact</h2>
        <p>
          Questions about these terms: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. See also the <Link href="/privacy/">Privacy Policy</Link>.
        </p>
      </div>
    </article>
  );
}
