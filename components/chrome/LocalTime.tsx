"use client";

import { useSyncExternalStore } from "react";

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

// Pakistan does not observe DST, so the offset is fixed.
const PKT_OFFSET = "+05:00";

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 15_000);
  return () => window.clearInterval(id);
}

/** Minute-precision ISO 8601 string in PKT, e.g. "2025-01-31T14:05+05:00". */
const getSnapshot = () => {
  const p: Record<string, string> = {};
  for (const { type, value } of formatter.formatToParts(new Date())) p[type] = value;
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}${PKT_OFFSET}`;
};
const getServerSnapshot = () => "";

/** Usman's local time (PKT). Rendered only in the browser to avoid stale HTML. */
export function LocalTime() {
  const iso = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const time = iso.slice(11, 16); // "HH:mm"
  return (
    <time
      className="topbar__time"
      dateTime={iso || undefined}
      suppressHydrationWarning
    >
      <span className="topbar__tz">PKT</span> {time || "--:--"}
    </time>
  );
}
