"use client";

import { useRouter } from "next/navigation";

export default function GoBackButton({ className = "btn btn--ghost" }: { className?: string }) {
  const router = useRouter();

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <button type="button" className={className} onClick={goBack}>
      Go back
    </button>
  );
}
