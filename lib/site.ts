export const SITE_URL = "https://toudm.saaryan.com";
export const SITE_NAME = "TOUDM";
export const SITE_LONG_NAME = "The Open Universal Data Marketplace";
export const SITE_TAGLINE = "Private data marketplace with synthetic previews and clean-room compute";
export const SITE_DESCRIPTION =
  "TOUDM is a private data marketplace for proprietary tabular data. Buyers evaluate a synthetic preview, then pay to train their model in a clean room the raw data never leaves. Try the working MVP in your browser.";
export const REPO_URL = "https://github.com/sharmaaaryan4012/OpenDataMarketplace-showcase";
export const PORTFOLIO_URL = "https://www.saaryan.com/";
export const CONTACT_EMAIL = "sharmaaaryan4012@gmail.com";
export const OG_IMAGE = `${SITE_URL}/og.png`;
// Page-level openGraph/twitter objects replace the layout's, so every page spreads these back in
export const OG_IMAGES = [{ url: OG_IMAGE, width: 1200, height: 630, alt: `${SITE_NAME}: ${SITE_LONG_NAME}` }];
export const TWITTER_CARD = { card: "summary_large_image" as const, images: [OG_IMAGE] };

export const NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#design", label: "Design" },
  { href: "/marketplace/", label: "Marketplace" },
];
