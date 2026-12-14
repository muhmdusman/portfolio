"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

const GLYPHS = "!<>-_\\/[]{}=+*^?#01ABCDEFXYZ";

/**
 * Text that decodes itself, like a signal locking on, the first time it
 * scrolls into view. Server-rendered readable; assistive tech reads the
 * real text from the hidden copy while the visible one scrambles.
 */
export function Scramble({ text, delay = 0 }: { text: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let raf = 0;
    let timer = 0;
    const run = () => {
      const start = performance.now();
      const duration = 380 + text.length * 34;
      // each character resolves at its own moment, left to right with jitter
      const at = Array.from(text, (_, i) => (i / text.length) * 0.75 + Math.random() * 0.25);
      let lastFrame = 0;
      const frame = (now: number) => {
        const t = (now - start) / duration;
        // ~30 fps is enough for glyph flicker and halves the DOM writes
        if (now - lastFrame > 32 || t >= 1) {
          lastFrame = now;
          let out = "";
          for (let i = 0; i < text.length; i++) {
            const c = text[i];
            out += c === " " || t >= at[i] ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
          }
          el.textContent = out;
        }
        if (t < 1) raf = requestAnimationFrame(frame);
        else el.textContent = text;
      };
      raf = requestAnimationFrame(frame);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        timer = window.setTimeout(run, delay);
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      el.textContent = text;
    };
  }, [text, delay]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={ref} className="scramble" aria-hidden="true">
        {text}
      </span>
    </>
  );
}
