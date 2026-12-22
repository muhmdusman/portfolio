import type { Metadata } from "next";
import Link from "next/link";
import GoBackButton from "@/components/ui/GoBackButton";

export const metadata: Metadata = {
  title: "404 | Page not found",
  description: "The page you are looking for does not exist or may have moved.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main id="main" className="wrap nf">
      <p className="nf-code" aria-hidden="true">
        404
      </p>
      <p className="eyebrow">Error 404</p>
      <h1 className="section-title">
        Page <span className="accent">not found</span>
      </h1>
      <p className="section-lead">
        This page may have moved, or the URL may be incorrect. Check the address, or head back and
        keep exploring.
      </p>
      <div className="nf-term" role="img" aria-label="Terminal output: the requested route returned 404 not found">
        <span className="nf-term__dots" aria-hidden="true" />
        <p>
          <span className="nf-term__prompt">$</span> curl -I /requested-page
        </p>
        <p>
          <span className="nf-term__err">HTTP/1.1 404 Not Found</span>
        </p>
        <p>
          <span className="nf-term__prompt">$</span> <span className="nf-term__caret" />
        </p>
      </div>
      <div className="nf-actions">
        <Link href="/" className="btn btn--primary">
          Back to home
        </Link>
        <GoBackButton />
      </div>
    </main>
  );
}
