import type { Metadata } from "next";
import Link from "next/link";
import { BackButton } from "@/components/ui/BackButton";

export const metadata: Metadata = {
  title: "404 | Page not found",
  description: "The page you are looking for does not exist or may have moved.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main id="main" className="nf">
      <div className="nf__glow" aria-hidden="true" />
      <div className="nf__inner wrap">
        <p className="eyebrow">Error 404</p>
        <p className="nf__code" aria-hidden="true">
          4<span className="nf__zero">0</span>4
        </p>
        <h1 className="section-title nf__title">
          Page <span className="accent">not found</span>
        </h1>
        <p className="section-lead">
          This page may have moved, or the URL may be incorrect. Check the address, or head back and
          keep exploring.
        </p>

        <div className="nf__term" role="img" aria-label="Terminal output: GET request returned 404 Not Found">
          <span className="nf__prompt">$</span> curl -I <span className="nf__path">this-page</span>
          <br />
          <span className="nf__err">HTTP/1.1 404 Not Found</span>
          <span className="nf__cursor" aria-hidden="true" />
        </div>

        <div className="nf__actions">
          <Link href="/" className="btn btn--primary">
            Back to home
          </Link>
          <BackButton className="btn btn--ghost">Go back</BackButton>
        </div>
      </div>
    </main>
  );
}
