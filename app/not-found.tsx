import type { Metadata } from "next";
import Link from "next/link";
import styles from "./not-found.module.css";

export const metadata: Metadata = {
  title: "Page not found | Muhammad Usman",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className={styles.wrap}>
      <div className={styles.inner}>
        <p className={styles.code}>ERROR 404</p>
        <h1 className={styles.title}>Page not found</h1>
        <p className={styles.text}>The page you are looking for does not exist or has moved.</p>
        <Link href="/" className={styles.link}>
          Back to homepage
        </Link>
      </div>
    </main>
  );
}
