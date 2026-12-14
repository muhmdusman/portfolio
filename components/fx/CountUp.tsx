"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

// useLayoutEffect warns during server rendering; it only matters in the browser
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A number that counts up when it comes into view, e.g. "+58%" or "30+".
 * The final value is in the server HTML, so crawlers and no-JS visitors
 * see it, and assistive tech reads it from a hidden copy.
 */
export function CountUp({ value, delay = 0, duration = 1600 }: { value: string; delay?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    const match = value.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
    if (!el || !match || prefersReducedMotion()) return;
    const [, prefix, num, suffix] = match;
    const target = Number(num);
    const decimals = num.includes(".") ? num.split(".")[1].length : 0;
    const show = (n: number) => {
      el.textContent = `${prefix}${n.toFixed(decimals)}${suffix}`;
    };
    show(0);
    let raf = 0;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      timer = window.setTimeout(() => {
        const start = performance.now();
        const frame = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          // expo out: fast start, long soft landing
          const e = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
          show(target * e);
          if (t < 1) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      }, delay);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      el.textContent = value;
    };
  }, [value, delay, duration]);

  return (
    <>
      <span className="sr-only">{value}</span>
      <span ref={ref} className="count" aria-hidden="true">
        {value}
      </span>
    </>
  );
}
