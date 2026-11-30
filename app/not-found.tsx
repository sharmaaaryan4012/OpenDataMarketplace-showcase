import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This page does not exist on TOUDM. Go back to the home page or open the marketplace.",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <section className="wrap py-20 sm:py-28">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">This page is not in the catalog</h1>
      <p className="mt-3 max-w-xl text-muted">The address may be mistyped, or the page may have moved.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="btn btn-primary">Go to the home page</Link>
        <Link href="/marketplace/" className="btn">Open the marketplace</Link>
      </div>
    </section>
  );
}
