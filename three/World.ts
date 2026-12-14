import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Box3,
  Color,
  DirectionalLight,
  Euler,
  Fog,
  HemisphereLight,
  type Material,
  Mesh,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  Scene,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { profile, projects, type SectionId } from "@/content/portfolio";
import type { PlaceId } from "@/lib/house";
import type { ExploreCommand, PortfolioState, PortfolioStore, SceneMode } from "@/lib/store";
import { CameraRig, CLOSE_UPS } from "./CameraRig";
import { createMaterials } from "./core/kit";
import { clamp, damp, easeInOutCubic, easeOutBack, lerp, smoothstep } from "./core/math";
import { Explorer } from "./explore/Explore";
import type { DynamicCollider } from "./explore/Nav";
import { createHouse, type HouseParts } from "./house/House";
import type { Interactable } from "./house/types";
import { configureTextures, loadImage } from "./core/textures";
import { createAtmosphere } from "./objects/Atmosphere";
import { createComputer, MUG_TOP, type RgbMode } from "./objects/Computer";
import { createPosters } from "./objects/Posters";
import { CHAIR_POSES, createRoom } from "./objects/Room";
import { ScreenUI } from "./objects/ScreenUI";
import { createSkillsRing } from "./objects/SkillsRing";

export interface WorldOptions {
  container: HTMLElement;
  store: PortfolioStore;
  reducedMotion: boolean;
  /** Fonts as CSS font-family lists, used to paint the 3D screen. */
  fonts: { sans: string; mono: string };
  onHover?: (label: string | null) => void;
  onNavigate?: (section: SectionId) => void;
  /** Called when the visitor starts dragging to look around. */
  onLook?: () => void;
}

type HotspotId = "lamp" | "duck" | "tower" | "screen" | "plant" | "mug" | "poster0" | "poster1" | "door";

interface Hotspot {
  id: HotspotId;
  object: Object3D;
  box: Box3;
  label: () => string;
}

/** Camera far plane in the studio, and outdoors (the hills are ~330 m away). */
const TOUR_FAR = 160;
const EXPLORE_FAR = 900;

/** Where the walk through the studio door starts and ends (eye positions). */
const DOORSTEP = { x: 1.5, y: 1.62, z: 1.15, yaw: -Math.PI / 2, pitch: -0.05 };
const INSIDE = { x: 3.8, y: 1.62, z: 1.15, yaw: -Math.PI / 2 - 0.32, pitch: -0.02 };

const UI_SELECTOR = "a, button, input, textarea, select, label, dialog, nav, [data-ui], [role='tab'], .topbar > *";

/** Pixels a press has to travel before it turns into a drag (smaller moves still count as clicks). */
const DRAG_THRESHOLD = 5;

/** The studio's moonlit look; these match the values set up in `init`. */
const NIGHT = {
  hemiSky: new Color("#c5d2e4"),
  hemiGround: new Color("#3a3228"),
  hemi: 0.82,
  sunColor: new Color("#f3f6ff"),
  sun: 1.85,
  position: new Vector3(6.5, 10, 7.5),
  target: new Vector3(-0.4, 0.4, -1.2),
  bounceColor: new Color("#93a6c6"),
  bounce: 0.7,
  env: 0.32,
  exposure: 1.05,
  background: new Color("#070d16"),
};

/** Late-morning daylight for the house. Indoors and outdoors differ like an eye adapting. */
const DAY = {
  hemiSky: new Color("#d3e4ff"),
  hemiGround: new Color("#a3927a"),
  hemiIn: 0.6,
  hemiOut: 1.15,
  sunColor: new Color("#fff1de"),
  sun: 3.2,
  target: new Vector3(5.3, 2.5, 0),
  bounceColor: new Color("#dcc9a8"),
  bounce: 0.4,
  envIn: 0.55,
  envOut: 0.9,
  exposureIn: 1.18,
  exposureOut: 0.9,
  fog: new Color("#c6d5e3"),
};

const tmpV = new Vector3();

function detectTier() {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const mobile = coarse || small;
  return {
    mobile,
    /** Render at most this dense. The loop starts lower and only climbs if frames stay fast. */
    maxDpr: mobile ? 1.5 : 2,
    /** Adaptive scaling never goes below this, so the scene never looks pixelated. */
    minDpr: 1,
    shadowSize: mobile ? 1024 : 2048,
    /** Texture detail multiplier for canvas-drawn textures. */
    texScale: mobile ? 0.75 : 1,
    bugs: mobile ? 8 : 14,
    extraLights: !mobile,
    /** Warm point lights in the house's rooms. */
    roomLights: !mobile,
  };
}

export class World {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.05, TOUR_FAR);
  private readonly rig: CameraRig;
  private readonly tier = detectTier();
  private readonly opts: WorldOptions;
  private readonly canvas: HTMLCanvasElement;
  private readonly cleanups: Array<() => void> = [];
  private readonly disposables: Array<{ dispose(): void }> = [];

  private screen!: ScreenUI;
  private computer!: ReturnType<typeof createComputer>;
  private room!: ReturnType<typeof createRoom>;
  private posters!: ReturnType<typeof createPosters>;
  private atmosphere!: ReturnType<typeof createAtmosphere>;
  private skills: Awaited<ReturnType<typeof createSkillsRing>> | null = null;
  private envTexture: Texture | null = null;

  private props: Object3D[] = [];
  private introClock = -1;
  private introFrames = 0;
  private time = 0;
  private last = 0;
  private running = false;
  private disposed = false;
  private dpr = 1;
  private frameAcc = 0;
  private frameCount = 0;
  private goodStreak = 0;
  private slowStreak = 0;

  private readonly pointer = new Vector2(9, 9);
  private pointerDirty = false;
  private pointerOverUi = false;
  /** A press on the room; `moved` once it has turned into a look-around drag. */
  private press: { id: number; x: number; y: number; lastX: number; lastY: number; moved: boolean } | null = null;
  private dragEndedAt = -Infinity;
  private readonly raycaster = new Raycaster();
  private hotspots: Hotspot[] = [];
  private hovered: Hotspot | null = null;
  private lampOn = true;
  private rgbModes: RgbMode[] = ["steady", "rainbow", "brand", "off"];
  private rgbIndex = 0;
  private duckT = 1;
  private plantT = 1;
  /** 0 = chair at the desk, 1 = rolled aside so it never blocks the close-ups. */
  private chairT = 0;
  private flash: { label: string; until: number } | null = null;

  // ---- house exploration
  private mode: SceneMode = "tour";
  private house: HouseParts | null = null;
  private housePromise: Promise<HouseParts | null> | null = null;
  private explorer: Explorer | null = null;
  private officeInteractables: Interactable[] = [];
  private chairCollider: DynamicCollider | null = null;
  private hemi!: HemisphereLight;
  private sun!: DirectionalLight;
  private bounce!: DirectionalLight;
  /** 0 = the studio at night (the portfolio), 1 = daylight in the house. */
  private day = 0;
  private lastLight = { day: -1, outdoor: -1 };
  private transition: {
    t: number;
    fromPos: Vector3;
    fromQuat: Quaternion;
    fromFov: number;
    offX: number;
    offY: number;
    doorOpened: boolean;
  } | null = null;
  private fadeTimer = 0;
  private enterQueued = false;
  private readonly tmpQuat = new Quaternion();
  private readonly tmpEuler = new Euler(0, 0, 0, "YXZ");

  constructor(opts: WorldOptions) {
    this.opts = opts;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "scene-canvas";
    this.canvas.setAttribute("aria-hidden", "true");
    opts.container.appendChild(this.canvas);

    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      // MSAA on every display: thin parts (keycap gaps, bezels, desk legs) shimmer without it.
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
      stencil: false,
    });
    this.dpr = Math.min(window.devicePixelRatio || 1, this.tier.mobile ? 1.25 : 1.5);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    // Shadows update on demand. The intro refreshes them a few times, then they freeze.
    this.renderer.shadowMap.autoUpdate = false;
    this.rig = new CameraRig(this.camera, opts.reducedMotion);
  }

  async init() {
    const { scene, renderer, tier } = this;
    scene.background = new Color("#070d16");

    const pmrem = new PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (o.material as Material).dispose();
      }
    });
    pmrem.dispose();
    scene.environment = this.envTexture;
    scene.environmentIntensity = 0.32;

    // fog is always on (so no shader recompiles when the house appears), but out of reach in the studio
    scene.fog = new Fog(DAY.fog, 1e4, 2e4);
    const hemi = new HemisphereLight("#c5d2e4", "#3a3228", 0.82);
    const moon = new DirectionalLight("#f3f6ff", 1.85);
    moon.position.set(6.5, 10, 7.5);
    moon.target.position.set(-0.4, 0.4, -1.2);
    moon.castShadow = true;
    moon.shadow.mapSize.set(tier.shadowSize, tier.shadowSize);
    const sc = moon.shadow.camera;
    sc.left = -4.2;
    sc.right = 4.2;
    sc.top = 4.2;
    sc.bottom = -3.6;
    sc.near = 4;
    sc.far = 26;
    moon.shadow.bias = -0.00035;
    moon.shadow.normalBias = 0.028;
    moon.shadow.radius = tier.mobile ? 1 : 1.5;
    // A soft bounce from the back-left lifts the walls that face away from the key light.
    const bounce = new DirectionalLight("#93a6c6", 0.7);
    bounce.position.set(-6, -1.5, -6);
    bounce.target.position.set(0, 1.4, 0);
    scene.add(hemi, moon, moon.target, bounce, bounce.target);
    this.hemi = hemi;
    this.sun = moon;
    this.bounce = bounce;

    configureTextures({
      anisotropy: Math.min(16, renderer.capabilities.getMaxAnisotropy()),
      scale: 2 * tier.texScale,
    });
    const mats = createMaterials();
    Object.values(mats).forEach((m) => this.disposables.push(m));

    const state = this.opts.store.getState();
    this.screen = new ScreenUI(state, this.opts.fonts, tier.mobile, renderer.capabilities.getMaxAnisotropy());
    this.computer = createComputer(mats, this.screen.texture, {
      lights: tier.extraLights,
      font: this.opts.fonts.sans,
      mobile: tier.mobile,
    });
    this.room = createRoom(mats, { photo: profile.image, timeZone: profile.timeZone });
    this.atmosphere = createAtmosphere({
      bugs: tier.bugs,
      bugsOrigin: new Vector3(-1.35, 0.35, 0.85),
      steamOrigin: MUG_TOP,
    });
    this.posters = createPosters({ fonts: this.opts.fonts });
    scene.add(this.room.root, this.posters.root, this.computer.root, this.atmosphere.root);
    this.props = [...this.room.props.slice(0, 2), this.posters.root, ...this.computer.props, ...this.room.props.slice(2)];

    try {
      this.skills = await createSkillsRing(renderer.capabilities.getMaxAnisotropy());
      scene.add(this.skills.mesh);
    } catch {
      this.skills = null;
    }
    if (this.disposed) return;

    this.setupHotspots();
    this.bindEvents();
    this.resize();
    this.rig.measure();
    this.rig.snap(window.scrollY);

    if (!this.opts.reducedMotion) {
      for (const p of this.props) p.scale.setScalar(0.0001);
    }

    // Compile every shader up front so the first animated frames do not hitch.
    try {
      if (renderer.extensions.has("KHR_parallel_shader_compile")) await renderer.compileAsync(scene, this.camera);
      else renderer.compile(scene, this.camera);
    } catch {
      /* precompiling is an optimization only */
    }
    if (this.disposed) return;

    this.start();
    this.preloadProjectImages();
    this.scheduleHouse();
  }

  private start() {
    this.last = performance.now();
    this.running = true;
    this.introClock = 0;
    this.rig.startIntro();
    if (this.opts.reducedMotion) this.screen.wake();
    else this.screen.boot();
    this.renderer.setAnimationLoop(this.tick);
  }

  private preloadProjectImages() {
    const load = () => {
      const run = async () => {
        for (const p of projects) {
          if (this.disposed) return;
          try {
            const img = await loadImage(p.image);
            this.screen.setImage(p.image, img);
          } catch {
            /* the screen keeps its skeleton state */
          }
        }
      };
      void run();
    };
    // Safari has no requestIdleCallback.
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(load, { timeout: 4000 });
      this.cleanups.push(() => window.cancelIdleCallback(id));
    } else {
      const id = window.setTimeout(load, 1500);
      this.cleanups.push(() => window.clearTimeout(id));
    }
  }

  private setupHotspots() {
    const c = this.computer;
    const r = this.room;
    this.scene.updateMatrixWorld(true);
    // Bounds of the solid meshes only: lights, sprites and additive glow cards are ignored.
    const solidBounds = (object: Object3D) => {
      const box = new Box3();
      const part = new Box3();
      object.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const mat = o.material as Material;
        if (mat.blending === AdditiveBlending) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        part.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld);
        box.union(part);
      });
      return box.expandByScalar(0.03);
    };
    const make = (id: HotspotId, object: Object3D, label: () => string): Hotspot => ({
      id,
      object,
      box: solidBounds(object),
      label,
    });
    this.hotspots = [
      make("screen", c.screen, () => "Open my projects"),
      make("lamp", c.lamp, () => (this.lampOn ? "Turn the lamp off" : "Turn the lamp on")),
      make("tower", c.tower, () => `RGB: ${this.rgbModes[(this.rgbIndex + 1) % this.rgbModes.length]}`),
      make("duck", r.duck, () => "Ask the debugging duck"),
      make("plant", r.plant, () => "Water the plant"),
      make("mug", c.mug, () => "More coffee"),
      ...this.posters.items.map((item, i) => make(i === 0 ? "poster0" : "poster1", item.object, () => item.quote)),
      make("door", r.door.leaf, () => "Open the door · explore the house"),
    ];
  }

  private bindEvents() {
    const toNdc = (clientX: number, clientY: number) => {
      const r = this.rect;
      this.pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    };
    const root = document.documentElement;
    const isUi = (target: EventTarget | null) => target instanceof Element && target.closest(UI_SELECTOR) !== null;

    // Press anywhere on the room (not on the page UI) and drag to look around.
    const onPointerDown = (e: PointerEvent) => {
      // a press whose release was lost (e.g. outside the window) must not linger
      if (this.press) endPress();
      if (this.mode !== "tour") return;
      if (!e.isPrimary) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (isUi(e.target)) return;
      this.press = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (this.mode !== "tour") return;
      const press = this.press;
      if (press && e.pointerType === "mouse" && e.buttons === 0) endPress(e);
      else if (press && e.pointerId === press.id) {
        if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_THRESHOLD) {
          press.moved = true;
          this.rig.beginDrag();
          root.dataset.dragging = "true";
          this.setHovered(null);
          this.opts.onLook?.();
        }
        if (press.moved) {
          this.rig.drag(e.clientX - press.lastX, e.clientY - press.lastY);
          press.lastX = e.clientX;
          press.lastY = e.clientY;
          return;
        }
      }
      toNdc(e.clientX, e.clientY);
      this.rig.setPointer(this.pointer.x, this.pointer.y);
      this.pointerOverUi = isUi(e.target);
      this.pointerDirty = e.pointerType === "mouse";
    };
    const endPress = (e?: PointerEvent) => {
      const press = this.press;
      if (!press || (e && e.pointerId !== press.id)) return;
      this.press = null;
      if (!press.moved) return;
      this.rig.endDrag();
      delete root.dataset.dragging;
      this.dragEndedAt = performance.now();
      if (e && e.pointerType === "mouse") {
        toNdc(e.clientX, e.clientY);
        this.pointerOverUi = isUi(e.target);
        this.pointerDirty = true;
      }
    };
    const onBlur = () => endPress();
    // A press on the room starts a drag, not a text selection.
    const onSelectStart = (e: Event) => {
      if (this.press) e.preventDefault();
    };
    const onPointerLeave = () => {
      this.pointer.set(9, 9);
      this.rig.setPointer(0, 0);
      this.pointerDirty = true;
    };
    const onClick = (e: MouseEvent) => {
      if (this.mode !== "tour") return;
      // the click that ends a drag is not a click on the room
      if (performance.now() - this.dragEndedAt < 120) return;
      if (!this.hovered) {
        // touch devices: raycast on tap
        if (e.target instanceof Element && e.target.closest(UI_SELECTOR)) return;
        toNdc(e.clientX, e.clientY);
        this.pointerOverUi = false;
        this.hovered = this.pick();
        if (!this.hovered) return;
      }
      if (e.target instanceof Element && e.target.closest(UI_SELECTOR)) return;
      this.activate(this.hovered);
    };
    const onResize = () => this.resize();
    const onVisibility = () => {
      if (document.hidden) {
        this.renderer.setAnimationLoop(null);
      } else if (this.running) {
        this.last = performance.now();
        this.renderer.setAnimationLoop(this.tick);
      }
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.renderer.setAnimationLoop(null);
    };
    const onContextRestored = () => {
      if (this.running) {
        this.last = performance.now();
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.setAnimationLoop(this.tick);
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", endPress);
    window.addEventListener("pointercancel", endPress);
    window.addEventListener("blur", onBlur);
    document.addEventListener("selectstart", onSelectStart);
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("click", onClick);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    this.canvas.addEventListener("webglcontextlost", onContextLost);
    this.canvas.addEventListener("webglcontextrestored", onContextRestored);

    // Section positions change when fonts load or content reflows.
    const ro = new ResizeObserver(() => this.rig.measure());
    ro.observe(document.body);

    const unsubscribe = this.opts.store.subscribe((s: PortfolioState, prev: PortfolioState) => this.screen.setState(s, prev));
    const unKey = this.opts.store.onKey((key) => this.computer.pressKey(key));
    const unCommand = this.opts.store.onCommand((cmd: ExploreCommand) => this.command(cmd));
    // While exploring, in-page links (the dock, the top bar) first take the visitor back to the portfolio.
    const onLinkClick = (e: MouseEvent) => {
      if (this.mode === "tour") return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!link) return;
      e.preventDefault();
      this.leave(link.getAttribute("href") ?? undefined);
    };
    document.addEventListener("click", onLinkClick, true);

    this.cleanups.push(() => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endPress);
      window.removeEventListener("pointercancel", endPress);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("selectstart", onSelectStart);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      this.canvas.removeEventListener("webglcontextlost", onContextLost);
      this.canvas.removeEventListener("webglcontextrestored", onContextRestored);
      ro.disconnect();
      unsubscribe();
      unKey();
      unCommand();
      document.removeEventListener("click", onLinkClick, true);
      root.style.cursor = "";
      delete root.dataset.dragging;
    });
  }

  private rect = { left: 0, top: 0, width: 1, height: 1 };
  private size = { w: 0, h: 0 };

  private resize() {
    // The container is sized to the large viewport (100lvh), so mobile URL-bar
    // animations do not reallocate the drawing buffer on every scroll.
    const w = this.opts.container.clientWidth || window.innerWidth;
    const h = this.opts.container.clientHeight || window.innerHeight;
    const r = this.opts.container.getBoundingClientRect();
    this.rect = { left: r.left, top: r.top, width: r.width || w, height: r.height || h };
    if (w === this.size.w && h === this.size.h) {
      this.rig.measure();
      return;
    }
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.rig.resize(w, h);
    this.atmosphere.setPixelRatio(this.dpr);
    this.rig.measure();
    if (this.mode !== "tour") this.explorer?.resize(w, h);
  }

  private pick(): Hotspot | null {
    if (this.pointerOverUi || Math.abs(this.pointer.x) > 1) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let best: Hotspot | null = null;
    let bestDist = Infinity;
    const hit = new Vector3();
    for (const h of this.hotspots) {
      if (this.raycaster.ray.intersectBox(h.box, hit)) {
        const d = hit.distanceToSquared(this.raycaster.ray.origin);
        if (d < bestDist) {
          bestDist = d;
          best = h;
        }
      }
    }
    return best;
  }

  private activate(h: Hotspot) {
    switch (h.id) {
      case "door":
        void this.enter();
        break;
      case "screen":
        if (this.mode !== "tour") this.leave("#projects");
        else this.opts.onNavigate?.("projects");
        break;
      case "lamp":
        this.lampOn = !this.lampOn;
        this.computer.setLamp(this.lampOn);
        this.say(this.lampOn ? "Let there be light" : "Dark mode: on");
        break;
      case "tower":
        this.rgbIndex = (this.rgbIndex + 1) % this.rgbModes.length;
        this.computer.setRgb(this.rgbModes[this.rgbIndex]);
        this.say(`RGB mode: ${this.rgbModes[this.rgbIndex]}`);
        break;
      case "duck":
        this.duckT = 0;
        this.say("Quack! Found the bug. It was a missing semicolon.");
        "quack".split("").forEach((k, i) => window.setTimeout(() => this.computer.pressKey(k), i * 90));
        break;
      case "plant":
        this.plantT = 0;
        this.say("Thanks! Growth takes consistency, just like SEO.");
        break;
      case "mug":
        this.say("Refilled. Shipping speed +10%");
        break;
      case "poster0":
      case "poster1":
        this.posters.wobble(h.id === "poster0" ? 0 : 1);
        this.say(h.label());
        break;
    }
  }

  private setHovered(next: Hotspot | null) {
    if (next === this.hovered) return;
    this.hovered = next;
    if (!this.flash) this.opts.onHover?.(next ? next.label() : null);
  }

  private say(label: string) {
    if (this.mode !== "tour") {
      this.explorer?.toast(label);
      return;
    }
    this.flash = { label, until: performance.now() + 2200 };
    this.opts.onHover?.(label);
  }

  private tick = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const motion = this.opts.reducedMotion ? 0 : 1;
    this.time += dt * motion;
    const t = this.time;

    if (this.mode === "tour") {
      this.rig.update(dt, window.scrollY, t);
      this.updateChair(dt);
      if (this.enterQueued && this.rig.introDone) void this.enter();
    } else if (this.mode === "explore") {
      this.explorer?.update(dt);
      this.updateChairCollider();
    } else {
      this.updateTransition(dt);
    }
    this.updateHouse(dt, t);

    // intro: props pop in one after another, shadows follow until it ends
    if (this.introClock >= 0) {
      this.introClock += dt;
      let done = true;
      this.props.forEach((p, i) => {
        const local = clamp((this.introClock - 0.35 - i * 0.075) / 0.55);
        if (local < 1) done = false;
        if (!this.opts.reducedMotion) p.scale.setScalar(Math.max(0.0001, easeOutBack(local)));
      });
      if (done && this.rig.introDone) {
        this.introClock = -1;
        this.props.forEach((p) => p.scale.setScalar(1));
        this.renderer.shadowMap.needsUpdate = true;
      } else if ((this.introFrames++ & 3) === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    this.computer.update(dt, t, motion);
    this.posters.update(dt * motion);
    this.room.update();
    this.atmosphere.update(t);
    const state = this.opts.store.getState();
    // the skill icons only line up in front of the camera on the portfolio's Skills section
    const skillsWeight = this.mode === "tour" ? this.rig.weights.skills : 0;
    this.skills?.update(dt, t, skillsWeight, state.skillCategory, motion, this.camera.position, this.rig.target, this.camera);
    this.screen.update(dt);

    // easter-egg animations
    if (this.duckT < 1) {
      this.duckT = Math.min(1, this.duckT + dt / 0.7);
      const k = this.duckT;
      this.room.duck.position.y = 2.135 + Math.sin(k * Math.PI) * 0.16;
      this.room.duck.rotation.y = 0.55 + k * Math.PI * 2;
    }
    if (this.plantT < 1) {
      this.plantT = Math.min(1, this.plantT + dt / 1.2);
      const k = this.plantT;
      this.room.plant.rotation.z = Math.sin(k * Math.PI * 6) * 0.06 * (1 - k);
      this.room.plant.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.08);
    }

    // hover detection, once per frame at most
    if (this.pointerDirty) {
      this.pointerDirty = false;
      this.setHovered(this.pick());
      const overRoom = !this.pointerOverUi && Math.abs(this.pointer.x) <= 1;
      document.documentElement.style.cursor = this.hovered ? "pointer" : overRoom ? "grab" : "";
    }
    if (this.flash && now > this.flash.until) {
      this.flash = null;
      this.opts.onHover?.(this.hovered ? this.hovered.label() : null);
    }

    this.renderer.render(this.scene, this.camera);
    this.adaptQuality(dt);
  };

  // ======================================================================= house exploration

  /** Builds the house once the intro is over and the browser is idle. */
  private scheduleHouse() {
    const run = () => void this.ensureHouse();
    const delay = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(run, { timeout: 5000 });
        this.cleanups.push(() => window.cancelIdleCallback(id));
      } else run();
    }, 3800);
    this.cleanups.push(() => window.clearTimeout(delay));
  }

  private ensureHouse(): Promise<HouseParts | null> {
    if (this.housePromise) return this.housePromise;
    const store = this.opts.store;
    store.setState({ houseStatus: "building" });
    this.housePromise = (async () => {
      try {
        const house = await createHouse({
          mobile: this.tier.mobile,
          reducedMotion: this.opts.reducedMotion,
          roomLights: this.tier.roomLights,
          fonts: this.opts.fonts,
        });
        if (this.disposed) {
          house.dispose();
          return null;
        }
        house.root.visible = false;
        this.scene.add(house.root);
        this.house = house;
        this.setupExploration(house);
        // Compile the daylight programs now (house lights visible), then hide the house again,
        // so opening the door doesn't stall on shader compilation.
        house.root.visible = true;
        const compiling = this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
        house.root.visible = false;
        await compiling;
        store.setState({ houseStatus: "ready" });
        return house;
      } catch (error) {
        console.error("The house failed to build", error);
        store.setState({ houseStatus: "error" });
        return null;
      }
    })();
    return this.housePromise;
  }

  private setupExploration(house: HouseParts) {
    const nav = house.nav;
    // the studio's furniture
    nav.box(-0.95, -2.4, 1.65, -1.5, 0, 0.82);
    nav.box(1.76, -2.3, 2.16, -1.6, 0, 0.66);
    nav.box(-2.15, 1.5, -0.35, 2.4, 0, 0.85);
    nav.box(0.3, 2.06, 1.6, 2.4, 0, 2.05);
    nav.box(-2.14, -2.14, -1.66, -1.66, 0, 1.2);
    this.chairCollider = nav.addDynamic({ cx: 0, cz: 0, hx: 0.3, hz: 0.3, angle: 0, y0: 0, y1: 1.2, enabled: true });
    this.room.door.attach(nav);
    this.officeInteractables = [
      { id: "studio-door", box: this.room.door.box, label: () => this.room.door.label(), act: (from) => this.room.door.toggle(from) },
      ...this.hotspots
        .filter((h) => h.id !== "door")
        .map<Interactable>((h) => ({
          id: h.id,
          box: h.box,
          label: h.id === "screen" ? () => "Back to my portfolio · projects" : h.label,
          act: () => this.activate(h),
        })),
    ];
    const interactables = [...house.interactables, ...this.officeInteractables];
    this.explorer = new Explorer({
      camera: this.camera,
      canvas: this.canvas,
      store: this.opts.store,
      nav,
      zones: house.zones,
      spawns: house.spawns,
      reducedMotion: this.opts.reducedMotion,
      interactables: () => interactables,
      onEscape: () => {
        const s = this.opts.store.getState();
        this.opts.store.setState({ menu: !s.menu });
      },
      onMenu: () => {
        const s = this.opts.store.getState();
        this.opts.store.setState({ menu: !s.menu });
      },
    });
  }

  private command(cmd: ExploreCommand) {
    switch (cmd.type) {
      case "enter":
        void this.enter();
        break;
      case "exit":
        this.leave(cmd.hash);
        break;
      case "interact":
        this.explorer?.interact();
        break;
      case "teleport":
        this.teleport(cmd.place);
        break;
      case "back":
        if (this.mode === "explore") this.fadeThen(() => this.explorer?.back());
        break;
      case "hotspot": {
        if (this.mode !== "tour") break;
        if (cmd.id === "party") {
          // ↑ ↑ ↓ ↓ ← → ← → B A
          this.rgbIndex = this.rgbModes.indexOf("rainbow");
          this.computer.setRgb("rainbow");
          if (!this.lampOn) {
            this.lampOn = true;
            this.computer.setLamp(true);
          }
          this.duckT = 0;
          this.plantT = 0;
          "konami".split("").forEach((k, i) => window.setTimeout(() => this.computer.pressKey(k), i * 90));
          this.say("Cheat code accepted. RGB: maximum.");
          break;
        }
        const h = this.hotspots.find((x) => x.id === cmd.id);
        if (h) this.activate(h);
        break;
      }
    }
  }

  private setMode(mode: SceneMode) {
    this.mode = mode;
    const root = document.documentElement;
    if (mode === "tour") delete root.dataset.mode;
    else root.dataset.mode = mode;
    root.style.cursor = "";
    this.opts.store.setState({ mode, menu: false });
    if (mode !== "tour") {
      this.setHovered(null);
      this.opts.onHover?.(null);
    }
  }

  /** Fade to black, run `fn`, fade back. */
  private fadeThen(fn: () => void, ms = 320) {
    const root = document.documentElement;
    root.dataset.fade = "true";
    window.clearTimeout(this.fadeTimer);
    this.fadeTimer = window.setTimeout(() => {
      if (this.disposed) return;
      fn();
      this.renderer.shadowMap.needsUpdate = true;
      // let one frame render in the new place before fading in
      requestAnimationFrame(() => delete root.dataset.fade);
    }, ms);
  }

  private teleport(place: PlaceId) {
    if (this.mode !== "explore") return;
    this.opts.store.setState({ menu: false });
    this.fadeThen(() => this.explorer?.teleport(place));
  }

  /** Step through the studio door: turn to it, open it, walk into the house. */
  private async enter() {
    if (this.mode !== "tour") return;
    if (!this.rig.introDone) {
      // asked during the intro flight: go as soon as it lands
      this.enterQueued = true;
      return;
    }
    this.enterQueued = false;
    this.setMode("entering");
    this.press = null;
    delete document.documentElement.dataset.dragging;
    const house = await this.ensureHouse();
    if (!house || !this.explorer || this.disposed) {
      this.setMode("tour");
      return;
    }
    this.showHouse(true);
    const cam = this.camera;
    if (this.opts.reducedMotion) {
      this.fadeThen(() => {
        this.room.door.open({ x: DOORSTEP.x, z: DOORSTEP.z });
        this.day = 1;
        cam.clearViewOffset();
        this.startExploring();
      });
      return;
    }
    this.transition = {
      t: 0,
      fromPos: cam.position.clone(),
      fromQuat: cam.quaternion.clone(),
      fromFov: cam.fov,
      offX: cam.view?.enabled ? cam.view.offsetX : 0,
      offY: cam.view?.enabled ? cam.view.offsetY : 0,
      doorOpened: false,
    };
  }

  private startExploring() {
    const explorer = this.explorer;
    if (!explorer) return;
    this.transition = null;
    this.camera.clearViewOffset();
    explorer.resize(this.size.w, this.size.h);
    explorer.start({ x: INSIDE.x, y: 0, z: INSIDE.z, yaw: INSIDE.yaw, pitch: INSIDE.pitch });
    this.setMode("explore");
  }

  private updateTransition(dt: number) {
    const tr = this.transition;
    if (!tr) return;
    tr.t += dt;
    const cam = this.camera;
    const t = tr.t;
    // 1) turn and walk to the doorstep
    const a = easeInOutCubic(clamp(t / 1.35));
    const q1 = this.tmpQuat.setFromEuler(this.tmpEuler.set(DOORSTEP.pitch, DOORSTEP.yaw, 0, "YXZ"));
    cam.position.set(lerp(tr.fromPos.x, DOORSTEP.x, a), lerp(tr.fromPos.y, DOORSTEP.y, a), lerp(tr.fromPos.z, DOORSTEP.z, a));
    cam.quaternion.slerpQuaternions(tr.fromQuat, q1, a);
    const fov = lerp(tr.fromFov, this.exploreFov(), a);
    // 2) the door swings open
    if (!tr.doorOpened && t > 1.05) {
      tr.doorOpened = true;
      this.room.door.open({ x: DOORSTEP.x, z: DOORSTEP.z });
    }
    // 3) walk through it into the living room, with a little sway in the step
    const w = clamp((t - 2.0) / 1.9);
    if (w > 0) {
      const e = w * w * (3 - 2 * w);
      const bob = Math.sin(w * Math.PI * 6) * 0.02 * Math.sin(w * Math.PI);
      cam.position.set(lerp(DOORSTEP.x, INSIDE.x, e), DOORSTEP.y + Math.abs(bob), DOORSTEP.z);
      const q2 = new Quaternion().setFromEuler(this.tmpEuler.set(INSIDE.pitch, INSIDE.yaw, 0, "YXZ"));
      const q1b = new Quaternion().setFromEuler(this.tmpEuler.set(DOORSTEP.pitch, DOORSTEP.yaw, 0, "YXZ"));
      cam.quaternion.slerpQuaternions(q1b, q2, smoothstep(0.3, 1, w));
    }
    // daylight floods in as the door opens
    this.day = smoothstep(1.1, 3.2, t);
    // the page's text column offset eases out
    const k = 1 - a;
    if (Math.abs(fov - cam.fov) > 1e-4 || cam.view?.enabled) {
      cam.fov = fov;
      if (k > 1e-3 && (tr.offX || tr.offY)) cam.setViewOffset(this.size.w, this.size.h, tr.offX * k, tr.offY * k, this.size.w, this.size.h);
      else cam.clearViewOffset();
      cam.updateProjectionMatrix();
    }
    if (t >= 3.95) this.startExploring();
  }

  private exploreFov() {
    const aspect = this.size.w / Math.max(1, this.size.h);
    const v = aspect >= 1.2 ? 66 : (2 * Math.atan(Math.tan((40 * Math.PI) / 180) / aspect) * 180) / Math.PI;
    return Math.min(95, Math.max(62, v));
  }

  /** Back to the portfolio: fade out, put the studio back as it was, fade in. */
  private leave(hash?: string) {
    if (this.mode === "tour" || this.mode === "leaving") return;
    this.setMode("leaving");
    this.explorer?.stop();
    this.transition = null;
    this.fadeThen(() => {
      this.showHouse(false);
      this.room.door.reset();
      this.house?.doors.forEach((d) => d.reset());
      this.day = 0;
      this.camera.far = TOUR_FAR;
      this.camera.updateProjectionMatrix();
      this.rig.invalidate();
      this.rig.snap(window.scrollY);
      this.setMode("tour");
      if (hash && hash.length > 1) {
        const id = hash.slice(1);
        const el = document.getElementById(id);
        // instant: the page's smooth scrolling would play behind the fade
        el?.scrollIntoView({ behavior: "instant", block: "start" });
      }
    }, 360);
  }

  private showHouse(on: boolean) {
    const house = this.house;
    if (!house) return;
    house.root.visible = on;
    this.room.setDaylight(on);
    this.camera.far = on ? EXPLORE_FAR : TOUR_FAR;
    this.camera.updateProjectionMatrix();
    this.setShadowFrustum(on);
    const fog = this.scene.fog as Fog;
    fog.near = on ? 70 : 1e4;
    fog.far = on ? 560 : 2e4;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** The moon's tight frustum around the studio, or the sun's around the whole house. */
  private setShadowFrustum(day: boolean) {
    const sc = this.sun.shadow.camera;
    if (day) {
      const half = 13.5;
      sc.left = -half;
      sc.right = half;
      sc.top = half;
      sc.bottom = -half;
      sc.near = 10;
      sc.far = 80;
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.035;
    } else {
      sc.left = -4.2;
      sc.right = 4.2;
      sc.top = 4.2;
      sc.bottom = -3.6;
      sc.near = 4;
      sc.far = 26;
      this.sun.shadow.bias = -0.00035;
      this.sun.shadow.normalBias = 0.028;
    }
    sc.updateProjectionMatrix();
  }

  private updateHouse(dt: number, t: number) {
    let shadows = this.room.door.update(dt, this.opts.reducedMotion) && this.mode !== "tour";
    const house = this.house;
    if (house?.root.visible) {
      if (this.explorer?.active) house.setViewer(this.camera.position);
      if (house.update(dt, t, this.camera)) shadows = true;
    }
    const outdoor = this.explorer?.active ? this.explorer.outdoor : 0;
    if (Math.abs(this.day - this.lastLight.day) > 1e-4 || Math.abs(outdoor - this.lastLight.outdoor) > 1e-3) {
      // the light direction moves while the day fades in, so shadows follow
      if (this.day !== this.lastLight.day && this.day > 0 && this.day < 1) shadows = true;
      this.lastLight.day = this.day;
      this.lastLight.outdoor = outdoor;
      this.applyLighting(this.day, outdoor);
    }
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
  }

  private updateChairCollider() {
    const c = this.chairCollider;
    if (!c) return;
    const chair = this.room.chair;
    c.cx = chair.position.x;
    c.cz = chair.position.z;
    c.angle = chair.rotation.y;
  }

  /** Blends the studio's moonlit look (0) into daylight (1); `outdoor` lifts the sky light and lowers exposure. */
  private applyLighting(k: number, outdoor: number) {
    const n = NIGHT;
    const d = DAY;
    this.hemi.color.lerpColors(n.hemiSky, d.hemiSky, k);
    this.hemi.groundColor.lerpColors(n.hemiGround, d.hemiGround, k);
    this.hemi.intensity = lerp(n.hemi, lerp(d.hemiIn, d.hemiOut, outdoor), k);
    this.sun.color.lerpColors(n.sunColor, d.sunColor, k);
    this.sun.intensity = lerp(n.sun, d.sun, k);
    const sunDir = this.house?.sunDirection;
    const e = smoothstep(0, 1, k);
    if (sunDir) {
      this.sun.target.position.lerpVectors(n.target, d.target, e);
      tmpV.copy(d.target).addScaledVector(sunDir, 40);
      this.sun.position.lerpVectors(n.position, tmpV, e);
    }
    this.bounce.color.lerpColors(n.bounceColor, d.bounceColor, k);
    this.bounce.intensity = lerp(n.bounce, d.bounce, k);
    this.scene.environmentIntensity = lerp(n.env, lerp(d.envIn, d.envOut, outdoor), k);
    this.renderer.toneMappingExposure = lerp(n.exposure, lerp(d.exposureIn, d.exposureOut, outdoor), k);
    (this.scene.background as Color).lerpColors(n.background, d.fog, k);
  }

  private updateChair(dt: number) {
    let goal = 0;
    for (const id of CLOSE_UPS) goal += this.rig.weights[id];
    const next = this.opts.reducedMotion ? goal : damp(this.chairT, goal, 2.6, dt);
    if (Math.abs(next - this.chairT) < 1e-4) return;
    this.chairT = next;
    const e = easeInOutCubic(next);
    const { desk, aside } = CHAIR_POSES;
    const chair = this.room.chair;
    chair.position.set(lerp(desk.x, aside.x, e), 0, lerp(desk.z, aside.z, e));
    chair.rotation.y = lerp(desk.rot, aside.rot, e);
    // shadows are static after the intro; refresh them while the chair moves
    this.renderer.shadowMap.needsUpdate = true;
  }

  /**
   * Lower the pixel ratio only when frames are consistently slow, and never
   * below 1. The intro (shader warm-up, shadow updates) is not measured.
   */
  private adaptQuality(dt: number) {
    if (this.introClock >= 0) return;
    this.frameAcc += dt;
    this.frameCount++;
    if (this.frameAcc < 2) return;
    const avg = this.frameAcc / this.frameCount;
    this.frameAcc = 0;
    this.frameCount = 0;
    const max = Math.min(window.devicePixelRatio || 1, this.tier.maxDpr);
    const min = Math.min(max, this.tier.minDpr);
    const apply = (next: number) => {
      this.dpr = next;
      this.renderer.setPixelRatio(next);
      this.atmosphere.setPixelRatio(next);
    };
    if (avg > 1 / 30 && this.dpr > min) {
      this.goodStreak = 0;
      if (++this.slowStreak >= 2) {
        this.slowStreak = 0;
        apply(Math.max(min, this.dpr - 0.25));
      }
    } else if (avg < 1 / 50 && this.dpr < max) {
      this.slowStreak = 0;
      if (++this.goodStreak >= 2) {
        this.goodStreak = 0;
        apply(Math.min(max, this.dpr + 0.25));
      }
    } else {
      this.slowStreak = 0;
      this.goodStreak = 0;
    }
  }

  dispose() {
    this.disposed = true;
    this.running = false;
    this.renderer.setAnimationLoop(null);
    this.cleanups.forEach((fn) => fn());
    window.clearTimeout(this.fadeTimer);
    this.explorer?.dispose();
    this.house?.dispose();
    delete document.documentElement.dataset.mode;
    delete document.documentElement.dataset.fade;
    this.screen?.dispose();
    this.skills?.dispose();
    this.room?.dispose();
    this.posters?.dispose();
    this.computer?.dispose();
    this.atmosphere?.dispose();
    this.envTexture?.dispose();
    this.scene.traverse((o) => {
      const node = o as Object3D & { geometry?: { dispose(): void }; material?: Material | Material[] };
      node.geometry?.dispose();
      if (!node.material) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((m) => {
        for (const value of Object.values(m)) {
          if (value && typeof value === "object" && "isTexture" in value) (value as Texture).dispose();
        }
        m.dispose();
      });
    });
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    this.canvas.remove();
  }
}

export async function createWorld(opts: WorldOptions) {
  const world = new World(opts);
  await world.init();
  return world;
}
