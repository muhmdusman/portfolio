"use client";

import { useRouter } from "next/navigation";

/** Goes back one history entry when there is one, otherwise falls back to the homepage. */
export function BackButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  return (
    <button type="button" className={className} onClick={goBack}>
      {children}
    </button>
  );
}
