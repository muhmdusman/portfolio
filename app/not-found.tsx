import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found | Muhammad Usman",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="not-found" id="main">
      <p className="not-found__code" aria-hidden="true">
        404
      </p>
      <h1 className="not-found__title">Page not found</h1>
      <p className="not-found__text">
        The page you are looking for does not exist or may have been moved.
      </p>
      <Link href="/" className="not-found__link">
        Back to homepage
      </Link>
    </main>
  );
}
