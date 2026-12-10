import type { TouchInput } from "@/lib/store";

/**
 * Keyboard, mouse and touch input for first-person exploration.
 *
 * - Desktop: click to capture the mouse (pointer lock) and look around;
 *   WASD / arrow keys move, Shift runs, E interacts. Without pointer lock,
 *   dragging also turns the view, and the left/right arrow keys turn, so
 *   the house is usable from the keyboard alone.
 * - Touch: the HUD joystick writes `TouchInput.move*`; dragging anywhere
 *   else writes `look*`.
 */

const UI_SELECTOR = "a, button, input, textarea, select, label, dialog, nav, [data-ui], [data-hud]";

export interface ControlsEvents {
  interact(): void;
  /** Esc pressed while the mouse is free. */
  escape(): void;
  menu(): void;
  lockChange(locked: boolean): void;
}

export class Controls {
  /** Accumulated look delta in radians since the last `consumeLook`. */
  private yaw = 0;
  private pitch = 0;
  private readonly keys = new Set<string>();
  private drag: { id: number; x: number; y: number; moved: boolean } | null = null;
  private attached = false;
  private readonly cleanups: Array<() => void> = [];
  locked = false;
  sensitivity = 0.0022;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly touch: TouchInput,
    private readonly events: ControlsEvents,
  ) {}

  attach() {
    if (this.attached) return;
    this.attached = true;
    const isUi = (t: EventTarget | null) => t instanceof Element && t.closest(UI_SELECTOR) !== null;
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

    const onKeyDown = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const code = e.code;
      if (code === "KeyE" || code === "Enter" || code === "KeyF") {
        if (!e.repeat) this.events.interact();
        e.preventDefault();
        return;
      }
      if (code === "Escape") {
        if (!this.locked) this.events.escape();
        return;
      }
      if (code === "KeyM" || code === "Tab") {
        if (!e.repeat) this.events.menu();
        e.preventDefault();
        return;
      }
      if (/^(Key[WASD]|Arrow\w+|Shift\w+|Space)$/.test(code)) {
        this.keys.add(code);
        // arrows and space would scroll the (hidden) page
        if (code.startsWith("Arrow") || code === "Space") e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);
    const onBlur = () => {
      this.keys.clear();
      this.drag = null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || isUi(e.target)) return;
      if (e.pointerType === "mouse") {
        if (e.button !== 0) return;
        if (this.locked) {
          this.events.interact();
          return;
        }
      }
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (this.locked && e.pointerType === "mouse") {
        // some browsers report a huge first delta after locking
        if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
        this.yaw -= e.movementX * this.sensitivity;
        this.pitch -= e.movementY * this.sensitivity;
        return;
      }
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 6) return;
      d.moved = true;
      // dragging moves the view like grabbing the world, a bit faster on touch
      const k = e.pointerType === "touch" ? 0.0042 : 0.0034;
      this.yaw += dx * k;
      this.pitch += dy * k;
      d.x = e.clientX;
      d.y = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      if (d.moved) return;
      // a click without a drag: capture the mouse on desktop, interact on touch
      if (e.pointerType === "mouse") this.requestLock();
      else this.events.interact();
    };

    const onLockChange = () => {
      this.locked = document.pointerLockElement === this.canvas;
      this.keys.clear();
      this.events.lockChange(this.locked);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    document.addEventListener("pointerlockchange", onLockChange);
    this.cleanups.push(() => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      document.removeEventListener("pointerlockchange", onLockChange);
    });
  }

  detach() {
    if (!this.attached) return;
    this.attached = false;
    this.cleanups.splice(0).forEach((fn) => fn());
    this.keys.clear();
    this.drag = null;
    this.yaw = 0;
    this.pitch = 0;
    this.releaseLock();
  }

  requestLock() {
    if (this.locked || !this.canvas.requestPointerLock) return;
    try {
      const result = this.canvas.requestPointerLock() as unknown;
      // newer browsers return a promise that rejects if the request is refused
      if (result && typeof (result as Promise<void>).catch === "function") (result as Promise<void>).catch(() => {});
    } catch {
      /* drag to look still works */
    }
  }

  releaseLock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  /** Movement wish in camera space: x right, y forward, both -1..1. */
  move(): { x: number; y: number; run: boolean } {
    const k = this.keys;
    let x = 0;
    let y = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) y += 1;
    if (k.has("KeyS") || k.has("ArrowDown")) y -= 1;
    if (k.has("KeyD")) x += 1;
    if (k.has("KeyA")) x -= 1;
    x += this.touch.moveX;
    y += this.touch.moveY;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    const run = k.has("ShiftLeft") || k.has("ShiftRight") || Math.hypot(this.touch.moveX, this.touch.moveY) > 0.92;
    return { x, y, run };
  }

  /** Look delta (radians) since the last call, including arrow-key turning. */
  consumeLook(dt: number): { yaw: number; pitch: number } {
    let yaw = this.yaw;
    let pitch = this.pitch;
    this.yaw = 0;
    this.pitch = 0;
    if (this.keys.has("ArrowLeft")) yaw += 1.9 * dt;
    if (this.keys.has("ArrowRight")) yaw -= 1.9 * dt;
    if (this.touch.lookX || this.touch.lookY) {
      yaw += this.touch.lookX * 0.0042;
      pitch += this.touch.lookY * 0.0042;
      this.touch.lookX = 0;
      this.touch.lookY = 0;
    }
    return { yaw, pitch };
  }

  dispose() {
    this.detach();
  }
}
