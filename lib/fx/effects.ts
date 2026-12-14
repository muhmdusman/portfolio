import { bindPointer, pointer, prefersReducedMotion, settled, spring, ticker } from "../motion";

/**
 * Pointer-driven effects for mouse and trackpad users, loaded at idle time:
 *
 * - A custom cursor: a dot that tracks the pointer and a ring that trails
 *   it on a spring. The ring grows over links, turns into a labelled pill
 *   over elements with `data-cursor="Label"`, becomes a text bar over
 *   inputs, and shows drag arrows over the 3D room (it reads the cursor
 *   the world asks for, so the world needs no changes).
 * - Magnetic controls: buttons lean towards the pointer and their content
 *   leans a little further, then spring back.
 * - Tilt cards: skill cards, stats and the project preview turn in 3D
 *   under the pointer.
 * - Pointer light: cards and buttons get `--mx`/`--my` for a light that
 *   follows the pointer across their surface and edges.
 * - A soft spotlight over the room that trails the pointer.
 *
 * Everything shares one rAF loop that stops when nothing moves.
 */

const MAGNETIC = "[data-magnetic], .btn, .socials__link, .explore-cta, .footer__top, .status, .topbar__brand, .palette-trigger";
const TILT = "[data-tilt], .skill-card, .stats__item";
const GLOW = "[data-glow], .skill-card, .stats__item, .role, .project-row, .contact-link, .contact-form, .btn, .skills__tab";
const LINK = "a, button, [role='tab'], label, summary, [data-cursor]";
const TEXT = "input:not([type='checkbox']):not([type='radio']), textarea, [contenteditable='true']";

interface Mag {
  el: HTMLElement;
  inner: HTMLElement | null;
  x: { x: number; v: number };
  y: { x: number; v: number };
  tx: number;
  ty: number;
}

interface Tilt {
  el: HTMLElement;
  rx: { x: number; v: number };
  ry: { x: number; v: number };
  tx: number;
  ty: number;
}

export function startEffects() {
  const root = document.documentElement;
  const reduce = prefersReducedMotion();
  bindPointer();
  const cleanups: Array<() => void> = [];

  // ---- cursor elements
  const cursor = document.createElement("div");
  cursor.className = "cursor";
  cursor.setAttribute("aria-hidden", "true");
  cursor.innerHTML =
    '<span class="cursor__ring"><span class="cursor__label"></span><span class="cursor__arrows"></span></span><span class="cursor__dot"></span>';
  const ring = cursor.querySelector<HTMLElement>(".cursor__ring")!;
  const dot = cursor.querySelector<HTMLElement>(".cursor__dot")!;
  const label = cursor.querySelector<HTMLElement>(".cursor__label")!;
  const spot = document.createElement("div");
  spot.className = "fx-spot";
  spot.setAttribute("aria-hidden", "true");
  document.body.append(spot, cursor);
  root.dataset.fxCursor = "on";

  const rx = { x: pointer.x, v: 0 };
  const ry = { x: pointer.y, v: 0 };
  const sx = { x: pointer.x, v: 0 };
  const sy = { x: pointer.y, v: 0 };
  let state = "default";
  let hoverEl: Element | null = null;
  let pressed = false;
  let visible = false;

  const setState = (next: string, text = "") => {
    if (label.textContent !== text) label.textContent = text;
    if (next === state) return;
    state = next;
    cursor.dataset.state = next;
  };

  /** What the pointer is over: page UI first, then whatever the 3D world asked for. */
  const resolve = () => {
    const t = hoverEl;
    if (root.dataset.dragging) return setState("grabbing");
    if (t instanceof Element) {
      if (t.closest(TEXT)) return setState("text");
      const labelled = t.closest<HTMLElement>("[data-cursor]");
      if (labelled) return setState("label", labelled.dataset.cursor ?? "");
      if (t.closest(LINK)) return setState("link");
      if (t.closest("[data-ui], .topbar, .dock, dialog, .hud")) return setState("default");
    }
    const asked = root.style.cursor;
    if (asked === "pointer") return setState("link");
    if (asked === "grab") return setState("grab");
    setState("default");
  };

  // ---- magnetism and tilt
  const mags = new Map<HTMLElement, Mag>();
  let activeMag: Mag | null = null;
  const tilts = new Map<HTMLElement, Tilt>();
  let activeTilt: Tilt | null = null;
  let glowEl: HTMLElement | null = null;

  const onOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    hoverEl = e.target as Element;
    resolve();
    const t = e.target instanceof Element ? e.target : null;
    const m = t?.closest<HTMLElement>(MAGNETIC) ?? null;
    if (m !== activeMag?.el) {
      if (activeMag) {
        activeMag.tx = 0;
        activeMag.ty = 0;
      }
      activeMag = null;
      if (m && !reduce && !m.closest(".dock")) {
        let mag = mags.get(m);
        if (!mag) {
          mag = {
            el: m,
            inner: m.querySelector<HTMLElement>(":scope > .roll, :scope > .explore-cta__icon, :scope > .icon, :scope > svg"),
            x: { x: 0, v: 0 },
            y: { x: 0, v: 0 },
            tx: 0,
            ty: 0,
          };
          mags.set(m, mag);
        }
        activeMag = mag;
      }
    }
    const tl = t?.closest<HTMLElement>(TILT) ?? null;
    if (tl !== activeTilt?.el) {
      if (activeTilt) {
        activeTilt.tx = 0;
        activeTilt.ty = 0;
        activeTilt.el.classList.remove("is-tilting");
      }
      activeTilt = null;
      if (tl && !reduce) {
        let tilt = tilts.get(tl);
        if (!tilt) {
          tilt = { el: tl, rx: { x: 0, v: 0 }, ry: { x: 0, v: 0 }, tx: 0, ty: 0 };
          tilts.set(tl, tilt);
        }
        tl.classList.add("is-tilting");
        activeTilt = tilt;
      }
    }
    glowEl = t?.closest<HTMLElement>(GLOW) ?? null;
    ticker.wake();
  };
  const onDown = () => {
    pressed = true;
    cursor.dataset.pressed = "true";
  };
  const onUp = () => {
    pressed = false;
    delete cursor.dataset.pressed;
    ticker.wake();
  };
  // the world toggles html's cursor and the dragging flag while the pointer is over the room
  const mo = new MutationObserver(() => resolve());
  mo.observe(root, { attributes: true, attributeFilter: ["style", "data-dragging"] });

  document.addEventListener("pointerover", onOver, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  cleanups.push(() => {
    document.removeEventListener("pointerover", onOver);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    mo.disconnect();
  });

  let lastMove = 0;
  const unTick = ticker.add((dt) => {
    let busy = false;
    const show = pointer.inside && !root.dataset.mode;
    if (show !== visible) {
      // appear where the pointer is, not where it left
      if (show) {
        rx.x = sx.x = pointer.x;
        ry.x = sy.x = pointer.y;
        rx.v = ry.v = sx.v = sy.v = 0;
      }
      visible = show;
      cursor.dataset.visible = String(show);
      spot.dataset.visible = String(show);
    }
    if (!show) return false;
    const moved = pointer.movedAt !== lastMove;
    lastMove = pointer.movedAt;

    // dot: exact; ring and spotlight: springs
    dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
    if (reduce) {
      rx.x = pointer.x;
      ry.x = pointer.y;
    } else {
      spring(rx, pointer.x, 520, dt);
      spring(ry, pointer.y, 520, dt);
      spring(sx, pointer.x, 30, dt);
      spring(sy, pointer.y, 30, dt);
      if (!settled(rx, pointer.x, 0.2) || !settled(ry, pointer.y, 0.2)) busy = true;
      if (!settled(sx, pointer.x, 0.5) || !settled(sy, pointer.y, 0.5)) busy = true;
    }
    ring.style.transform = `translate3d(${rx.x}px, ${ry.x}px, 0)${pressed ? " scale(0.82)" : ""}`;
    spot.style.transform = `translate3d(${(reduce ? pointer.x : sx.x) - 360}px, ${(reduce ? pointer.y : sy.x) - 360}px, 0)`;

    // magnetic pull
    if (activeMag && moved) {
      const r = activeMag.el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const strength = Math.min(0.35, 18 / Math.max(r.width, r.height) + 0.18);
      activeMag.tx = (pointer.x - cx) * strength;
      activeMag.ty = (pointer.y - cy) * strength;
    }
    for (const m of mags.values()) {
      spring(m.x, m.tx, 170, dt);
      spring(m.y, m.ty, 170, dt);
      const done = settled(m.x, m.tx, 0.05) && settled(m.y, m.ty, 0.05);
      if (done && m.tx === 0 && m.ty === 0) {
        m.el.style.translate = "";
        if (m.inner) m.inner.style.translate = "";
        mags.delete(m.el);
        continue;
      }
      if (!done) busy = true;
      m.el.style.translate = `${m.x.x.toFixed(2)}px ${m.y.x.toFixed(2)}px`;
      if (m.inner) m.inner.style.translate = `${(m.x.x * 0.35).toFixed(2)}px ${(m.y.x * 0.35).toFixed(2)}px`;
    }

    // tilt
    if (activeTilt && moved) {
      const r = activeTilt.el.getBoundingClientRect();
      const nx = (pointer.x - r.left) / r.width - 0.5;
      const ny = (pointer.y - r.top) / r.height - 0.5;
      const max = Math.max(4, Math.min(12, 2400 / Math.max(r.width, 160)));
      activeTilt.ty = nx * max;
      activeTilt.tx = -ny * max;
    }
    for (const t of tilts.values()) {
      spring(t.rx, t.tx, 140, dt);
      spring(t.ry, t.ty, 140, dt);
      const done = settled(t.rx, t.tx, 0.02) && settled(t.ry, t.ty, 0.02);
      if (done && t.tx === 0 && t.ty === 0) {
        t.el.style.removeProperty("--rx");
        t.el.style.removeProperty("--ry");
        tilts.delete(t.el);
        continue;
      }
      if (!done) busy = true;
      t.el.style.setProperty("--rx", `${t.rx.x.toFixed(2)}deg`);
      t.el.style.setProperty("--ry", `${t.ry.x.toFixed(2)}deg`);
    }

    // pointer light on the hovered surface
    if (glowEl && moved) {
      const r = glowEl.getBoundingClientRect();
      glowEl.style.setProperty("--mx", `${(((pointer.x - r.left) / r.width) * 100).toFixed(1)}%`);
      glowEl.style.setProperty("--my", `${(((pointer.y - r.top) / r.height) * 100).toFixed(1)}%`);
    }
    return busy;
  });
  cleanups.push(unTick);

  // the room keeps its own label (".scene-tip"); nudge it clear of the ring
  root.classList.add("has-cursor");

  return () => {
    cleanups.forEach((fn) => fn());
    cursor.remove();
    spot.remove();
    delete root.dataset.fxCursor;
    root.classList.remove("has-cursor");
    for (const m of mags.values()) {
      m.el.style.translate = "";
      if (m.inner) m.inner.style.translate = "";
    }
  };
}
