"use client";

import { useEffect } from "react";
import { finePointer } from "@/lib/motion";

/**
 * Loads the pointer effects (custom cursor, magnetism, tilt, pointer light)
 * as a separate chunk once the browser is idle, and only for mouse and
 * trackpad users. Touch devices never download it.
 */
export function Effects() {
  useEffect(() => {
    if (!finePointer()) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    const start = () => {
      void import("@/lib/fx/effects").then(({ startEffects }) => {
        if (!cancelled) stop = startEffects();
      });
    };
    const idle = typeof window.requestIdleCallback === "function";
    const id = idle ? window.requestIdleCallback(start, { timeout: 2000 }) : window.setTimeout(start, 600);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      stop?.();
    };
  }, []);
  return null;
}
