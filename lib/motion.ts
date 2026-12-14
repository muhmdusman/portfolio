/**
 * Small motion toolkit for the DOM layer (the 3D world has its own loop).
 *
 * - `ticker`: one shared requestAnimationFrame loop. Subscribers return
 *   `true` while they still need frames; the loop stops when nobody does,
 *   so an idle page runs no JavaScript per frame.
 * - `pointer`: the last pointer position, shared by every effect.
 * - `timeline`: a GSAP-style sequencer on top of the Web Animations API, so
 *   transforms and opacity run on the compositor.
 */

export const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A mouse or trackpad: hover effects, the custom cursor and magnetism are only for these. */
export const finePointer = () => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

type Tick = (dt: number, now: number) => boolean | void;

const subscribers = new Set<Tick>();
let frame = 0;
let last = 0;

function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
  last = now;
  let busy = false;
  for (const fn of subscribers) if (fn(dt, now)) busy = true;
  frame = busy ? requestAnimationFrame(loop) : 0;
}

export const ticker = {
  /** Adds a per-frame callback. Returns an unsubscribe function. */
  add(fn: Tick) {
    subscribers.add(fn);
    ticker.wake();
    return () => {
      subscribers.delete(fn);
    };
  },
  /** Something changed (e.g. the pointer moved): run frames until everyone settles. */
  wake() {
    if (frame || typeof window === "undefined") return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  },
};

export const pointer = { x: -999, y: -999, inside: false, movedAt: 0 };

let pointerBound = false;
export function bindPointer() {
  if (pointerBound || typeof window === "undefined") return;
  pointerBound = true;
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.inside = true;
      pointer.movedAt = performance.now();
      ticker.wake();
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", () => {
    pointer.inside = false;
    ticker.wake();
  });
}

/**
 * Critically damped spring step toward `target`, solved exactly, so it is
 * stable at any frame time (a slow frame never makes it overshoot or blow up).
 * Mutates and returns `s`.
 */
export function spring(s: { v: number; x: number }, target: number, stiffness: number, dt: number) {
  const w = Math.sqrt(stiffness);
  const y0 = s.x - target;
  const k = s.v + w * y0;
  const e = Math.exp(-w * dt);
  s.x = target + (y0 + k * dt) * e;
  s.v = (s.v - w * k * dt) * e;
  return s;
}

export const settled = (s: { v: number; x: number }, target: number, eps = 0.01) => Math.abs(s.x - target) < eps && Math.abs(s.v) < eps * 10;

// ----------------------------------------------------------------------------- timeline

type Position = number | `+=${number}` | `-=${number}` | "<";

interface Step {
  targets: Element[];
  keyframes: Keyframe[];
  duration: number;
  at: number;
  stagger: number;
  easing: string;
}

export const EASE = {
  out: "cubic-bezier(0.22, 1, 0.36, 1)",
  inOut: "cubic-bezier(0.65, 0, 0.35, 1)",
  expo: "cubic-bezier(0.16, 1, 0.3, 1)",
  back: "cubic-bezier(0.34, 1.56, 0.64, 1)",
};

/**
 * Sequenced animations, positioned like GSAP: absolute seconds, "+=0.2"
 * after the previous step, "-=0.2" overlapping it, or "<" with it.
 * With reduced motion everything jumps to its end state.
 */
export function timeline() {
  const steps: Step[] = [];
  let cursor = 0;
  let prevStart = 0;
  const tl = {
    to(
      target: Element | Element[] | NodeListOf<Element> | null,
      keyframes: Keyframe[],
      o: { duration?: number; at?: Position; stagger?: number; easing?: string } = {},
    ) {
      const targets = target ? (target instanceof Element ? [target] : Array.from(target)) : [];
      const duration = o.duration ?? 0.8;
      const stagger = o.stagger ?? 0;
      let at = cursor;
      const p = o.at;
      if (typeof p === "number") at = p;
      else if (p === "<") at = prevStart;
      else if (typeof p === "string") at = cursor + Number(p.replace("=", ""));
      steps.push({ targets, keyframes, duration, at, stagger, easing: o.easing ?? EASE.out });
      prevStart = at;
      cursor = Math.max(cursor, at + duration + stagger * Math.max(0, targets.length - 1));
      return tl;
    },
    play() {
      const reduce = prefersReducedMotion();
      const animations: Animation[] = [];
      for (const s of steps) {
        s.targets.forEach((el, i) => {
          const a = el.animate(s.keyframes, {
            duration: reduce ? 0 : s.duration * 1000,
            delay: reduce ? 0 : (s.at + s.stagger * i) * 1000,
            easing: s.easing,
            fill: "both",
          });
          animations.push(a);
        });
      }
      return {
        animations,
        finished: Promise.all(animations.map((a) => a.finished.catch(() => a))),
        /** Commit the end state and drop the animations (frees the compositor layers). */
        release() {
          for (const a of animations) {
            try {
              a.commitStyles?.();
            } catch {
              /* detached element */
            }
            a.cancel();
          }
        },
      };
    },
    get duration() {
      return cursor;
    },
  };
  return tl;
}
