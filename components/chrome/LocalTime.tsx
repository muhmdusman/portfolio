"use client";

import { useSyncExternalStore } from "react";

// Pakistan Standard Time is a fixed UTC+05:00 offset (no DST).
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 15_000);
  return () => window.clearInterval(id);
}

/** Minute-precision ISO 8601 string with PKT offset, e.g. "2025-01-31T14:05+05:00". */
const getSnapshot = () =>
  new Date(Date.now() + PKT_OFFSET_MS).toISOString().slice(0, 16) + "+05:00";
const getServerSnapshot = () => "";

/** Usman's local time (PKT). Rendered only in the browser to avoid stale HTML. */
export function LocalTime() {
  const iso = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return (
    <time
      className="topbar__time"
      dateTime={iso || undefined}
      suppressHydrationWarning
    >
      <span className="topbar__tz">PKT</span> {iso ? iso.slice(11, 16) : "--:--"}
    </time>
  );
}
