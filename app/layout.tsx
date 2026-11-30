import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { OG_IMAGE, PORTFOLIO_URL, REPO_URL, SITE_DESCRIPTION, SITE_LONG_NAME, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const plexSans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f0e9" },
    { media: "(prefers-color-scheme: dark)", color: "#111312" },
  ],
};

const TITLE = `${SITE_NAME} | Private data marketplace with synthetic previews and clean-room compute`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: "Aaryan Sharma", url: PORTFOLIO_URL }],
  creator: "Aaryan Sharma",
  keywords: [
    "data marketplace",
    "private data marketplace",
    "synthetic data preview",
    "compute-to-data",
    "data clean room",
    "confidential computing",
    "tabular synthetic data",
    "sell proprietary data",
    "HIPAA data sharing",
    "TOUDM",
  ],
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: SITE_LONG_NAME,
    locale: "en_US",
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: `${SITE_NAME}: ${SITE_LONG_NAME}` }],
  },
  twitter: { card: "summary_large_image", images: [OG_IMAGE] },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/apple-icon.png" },
};

const schema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  alternateName: SITE_LONG_NAME,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web browser",
  url: `${SITE_URL}/`,
  image: OG_IMAGE,
  description: SITE_DESCRIPTION,
  featureList: [
    "Local schema introspection with automatic withholding of personal data columns",
    "Synthetic data previews scored with Kolmogorov-Smirnov and total variation distance",
    "Compute jobs locked to the SHA-256 digest of the buyer's algorithm",
    "Clean-room execution with blocked network egress and a numbers-only output policy",
    "Escrow lifecycle: hold, capture on success, void on failure",
  ],
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  isAccessibleForFree: true,
  codeRepository: REPO_URL,
  author: {
    "@type": "Person",
    name: "Aaryan Sharma",
    url: PORTFOLIO_URL,
    sameAs: ["https://github.com/sharmaaaryan4012", "https://www.linkedin.com/in/sharmaaaryan"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="min-h-screen bg-bg text-ink antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 btn btn-primary">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
