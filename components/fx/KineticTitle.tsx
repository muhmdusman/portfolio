"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { bindPointer, finePointer, pointer, prefersReducedMotion, spring, ticker } from "@/lib/motion";

/**
 * The hero name, set letter by letter.
 *
 * - Entrance: each letter rises out of a mask and turns upright in 3D, one
 *   after another (pure CSS, so it starts with the first paint).
 * - Pointer: letters near the cursor lift, lean away from it and light up,
 *   like a field around the pointer. One spring per letter, and the loop
 *   only runs while the pointer is near the title.
 * - Click: the letters scatter and fall back into place.
 */
export function KineticTitle({ id, first, last }: { id: string; first: string; last: string }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const h1 = ref.current;
    if (!h1 || prefersReducedMotion() || !finePointer()) return;
    bindPointer();
    const letters = Array.from(h1.querySelectorAll<HTMLElement>(".kinetic__l"));
    // letter centres relative to the title, measured lazily (fonts may still be swapping in)
    let centres: Array<{ x: number; y: number }> = [];
    let measuredAt = -1;
    const measure = () => {
      const r = h1.getBoundingClientRect();
      centres = letters.map((l) => {
        const b = l.getBoundingClientRect();
        return { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2 };
      });
      measuredAt = performance.now();
    };
    const springs = letters.map(() => ({ lift: { x: 0, v: 0 }, lean: { x: 0, v: 0 } }));
    const ro = new ResizeObserver(() => {
      measuredAt = -1;
    });
    ro.observe(h1);
    // the entrance animation must finish before the letters are driven by the pointer
    let ready = false;
    const readyTimer = window.setTimeout(() => {
      ready = true;
      h1.classList.add("is-live");
    }, 1900);

    const unTick = ticker.add((dt) => {
      if (!ready) return false;
      const r = h1.getBoundingClientRect();
      const near = pointer.inside && pointer.x > r.left - 140 && pointer.x < r.right + 140 && pointer.y > r.top - 120 && pointer.y < r.bottom + 120;
      if (near && (measuredAt < 0 || performance.now() - measuredAt > 4000)) measure();
      let busy = false;
      const px = pointer.x - r.left;
      const py = pointer.y - r.top;
      letters.forEach((l, i) => {
        const s = springs[i];
        let lift = 0;
        let lean = 0;
        if (near && centres[i]) {
          const dx = centres[i].x - px;
          const dy = centres[i].y - py;
          const f = Math.exp(-(dx * dx + dy * dy) / (2 * 95 * 95));
          lift = f;
          lean = Math.max(-1, Math.min(1, dx / 90)) * f;
        }
        spring(s.lift, lift, 120, dt);
        spring(s.lean, lean, 120, dt);
        if (Math.abs(s.lift.x - lift) > 0.002 || Math.abs(s.lift.v) > 0.01 || Math.abs(s.lean.x - lean) > 0.002) busy = true;
        l.style.setProperty("--f", s.lift.x.toFixed(3));
        l.style.setProperty("--lean", s.lean.x.toFixed(3));
      });
      return busy;
    });

    const onClick = () => {
      if (!ready) return;
      letters.forEach((l, i) => {
        const a = (Math.random() - 0.5) * 2;
        l.animate(
          [
            { translate: "0 0", rotate: "0deg" },
            { translate: `${a * 70}px ${-60 - Math.random() * 90}px`, rotate: `${a * 50}deg`, offset: 0.35 },
            { translate: "0 0", rotate: "0deg" },
          ],
          { duration: 1100, delay: i * 18, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
        );
      });
    };
    h1.addEventListener("click", onClick);
    return () => {
      unTick();
      ro.disconnect();
      window.clearTimeout(readyTimer);
      h1.removeEventListener("click", onClick);
    };
  }, []);

  const word = (text: string, offset: number, extra = "") => {
    const n = text.length;
    return (
      <span className={`kinetic__word ${extra}`} style={{ "--n": n } as CSSProperties}>
        {Array.from(text).map((ch, i) => (
          <span key={i} className="kinetic__mask">
            <span className="kinetic__l" style={{ "--i": i, "--k": offset + i } as CSSProperties}>
              {ch}
            </span>
          </span>
        ))}
      </span>
    );
  };

  return (
    <h1 ref={ref} id={id} className="hero__title kinetic" aria-label={`${first} ${last}`}>
      <span aria-hidden="true">
        {word(first, 0)} {word(last, first.length, "hero__title-last kinetic__word--accent")}
      </span>
    </h1>
  );
}
