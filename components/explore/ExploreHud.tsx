"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { places } from "@/lib/house";
import { store } from "@/lib/store";
import { usePortfolio } from "@/lib/usePortfolio";
import { Icon } from "../ui/Icon";

/**
 * Overlay for exploring the house: the "Explore the house" button on the
 * portfolio, and in first person a crosshair, the room name, the
 * interaction hint ("E  Open the door"), messages, a Places menu and touch
 * controls. Everything reads the shared store; the 3D world never imports
 * React.
 */

function Joystick() {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const active = useRef<number | null>(null);

  const move = (e: ReactPointerEvent) => {
    const base = baseRef.current;
    const knob = knobRef.current;
    if (!base || !knob || active.current !== e.pointerId) return;
    const r = base.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = e.clientX - (r.left + radius);
    let dy = e.clientY - (r.top + radius);
    const len = Math.hypot(dx, dy);
    if (len > radius) {
      dx = (dx / len) * radius;
      dy = (dy / len) * radius;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    store.touch.moveX = dx / radius;
    store.touch.moveY = -dy / radius;
  };
  const end = (e: ReactPointerEvent) => {
    if (active.current !== e.pointerId) return;
    active.current = null;
    store.touch.moveX = 0;
    store.touch.moveY = 0;
    if (knobRef.current) knobRef.current.style.transform = "";
  };

  return (
    <div
      ref={baseRef}
      className="hud__stick"
      data-hud
      aria-hidden="true"
      onPointerDown={(e) => {
        active.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span ref={knobRef} className="hud__knob" />
    </div>
  );
}

/** Keyboard help; open on arrival, folds away after a while. */
function Help() {
  const [helpOpen, setHelpOpen] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setHelpOpen(false), 14000);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <aside className={`hud__help${helpOpen ? " is-open" : ""}`} data-hud>
      <button type="button" className="hud__help-toggle" onClick={() => setHelpOpen(!helpOpen)} aria-expanded={helpOpen}>
        Controls
      </button>
      {helpOpen && (
        <dl className="hud__keys">
          <div>
            <dt>
              <kbd>W</kbd>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd>
            </dt>
            <dd>Walk (arrows too)</dd>
          </div>
          <div>
            <dt>
              <kbd>Shift</kbd>
            </dt>
            <dd>Run</dd>
          </div>
          <div>
            <dt>
              <kbd>Mouse</kbd>
            </dt>
            <dd>Look around</dd>
          </div>
          <div>
            <dt>
              <kbd>E</kbd>
            </dt>
            <dd>Open, switch, use</dd>
          </div>
          <div>
            <dt>
              <kbd>M</kbd>
            </dt>
            <dd>Places menu</dd>
          </div>
          <div>
            <dt>
              <kbd>Esc</kbd>
            </dt>
            <dd>Free the mouse</dd>
          </div>
        </dl>
      )}
    </aside>
  );
}

export function ExploreHud() {
  const mode = usePortfolio((s) => s.mode);
  const houseStatus = usePortfolio((s) => s.houseStatus);
  const place = usePortfolio((s) => s.place);
  const hint = usePortfolio((s) => s.hint);
  const hintLocked = usePortfolio((s) => s.hintLocked);
  const toast = usePortfolio((s) => s.toast);
  const toastId = usePortfolio((s) => s.toastId);
  const locked = usePortfolio((s) => s.locked);
  const canGoBack = usePortfolio((s) => s.canGoBack);
  const menu = usePortfolio((s) => s.menu);
  const exploring = mode === "explore";
  const active = mode !== "tour";

  // the menu needs the mouse
  useEffect(() => {
    if (menu && document.pointerLockElement) document.exitPointerLock();
  }, [menu]);

  return (
    <>
      <button type="button" className="explore-cta" onClick={() => store.command({ type: "enter" })} disabled={active}>
        <span className="explore-cta__icon">
          <Icon name="mdi:door-open" />
        </span>
        <span className="explore-cta__text">
          <strong>Explore the house</strong>
          <span>Open the studio door and walk around</span>
        </span>
      </button>

      <div className="scene-fade" aria-hidden="true" />

      {active && (
        <div className="hud" role="region" aria-label="House exploration">
          {mode === "entering" && houseStatus !== "ready" && (
            <p className="hud__loading" role="status">
              <span className="hud__spinner" aria-hidden="true" />
              Preparing the house…
            </p>
          )}

          <p className="hud__place" aria-live="polite">
            {place && <Icon name="mdi:map-marker" />}
            {place}
          </p>

          {exploring && <span className={`hud__crosshair${hint ? " is-target" : ""}`} aria-hidden="true" />}

          {exploring && !locked && !menu && (
            <p className="hud__lock" aria-hidden="true">
              <span className="hud__lock-mouse">
                <Icon name="mdi:mouse" /> Click to look around · or drag
              </span>
              <span className="hud__lock-touch">
                <Icon name="mdi:gesture-tap" /> Drag to look · tap to use
              </span>
            </p>
          )}

          {exploring && hint && (
            <div className={`hud__hint${hintLocked ? " is-locked" : ""}`} aria-live="polite">
              <button type="button" className="hud__key" data-hud onClick={() => store.command({ type: "interact" })} aria-label={`${hint} (E)`}>
                E
              </button>
              <span>{hint}</span>
            </div>
          )}

          {toast && (
            <p key={toastId} className="hud__toast" role="status">
              {toast}
            </p>
          )}

          <div className="hud__actions" data-hud>
            <button type="button" className="hud__btn" onClick={() => store.setState({ menu: !menu })} aria-expanded={menu} disabled={!exploring}>
              <Icon name="mdi:map-marker" />
              Places <kbd>M</kbd>
            </button>
            <button type="button" className="hud__btn hud__btn--leave" onClick={() => store.command({ type: "exit" })} disabled={!exploring}>
              <Icon name="mdi:exit-to-app" />
              Back to portfolio
            </button>
          </div>

          {exploring && menu && (
            <nav className="hud__menu" data-hud aria-label="Places in the house">
              <p className="hud__menu-title">Go to</p>
              <ul>
                {places.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => store.command({ type: "teleport", place: p.id })}>
                      {p.label}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="hud__menu-foot">
                <button type="button" onClick={() => store.command({ type: "back" })} disabled={!canGoBack}>
                  <Icon name="mdi:arrow-left" /> Previous spot
                </button>
                <button type="button" onClick={() => store.setState({ menu: false })}>
                  <Icon name="mdi:close" /> Close
                </button>
              </div>
            </nav>
          )}

          {exploring && <Help />}

          {exploring && <Joystick />}
        </div>
      )}
    </>
  );
}
