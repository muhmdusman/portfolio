import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you are looking for does not exist.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main
      id="main"
      className="wrap"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
        minHeight: "100svh",
        padding: "clamp(48px, 10vh, 120px) 0",
      }}
    >
      <p className="eyebrow">Error 404</p>
      <h1 className="section-title" style={{ fontSize: "clamp(2.6rem, 8vw, 5.5rem)" }}>
        Page <span className="accent">not found</span>
      </h1>
      <p className="section-lead">
        The page you are looking for does not exist or may have moved. Head back to the homepage to
        keep exploring.
      </p>
      <div style={{ marginTop: 32 }}>
        <Link href="/" className="btn btn--primary">
          Back to home
        </Link>
      </div>
    </main>
  );
}
