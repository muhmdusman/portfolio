import type { SectionId } from "@/content/portfolio";
import type { PlaceId } from "./house";

/**
 * A tiny external store shared by the React UI and the lazily loaded
 * Three.js world. React reads it with `useSyncExternalStore`; the world
 * subscribes directly, so neither side has to import the other.
 */

export interface ContactDraft {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export type ContactStatus = "idle" | "sending" | "sent" | "error";
export type ContactField = keyof ContactDraft;
export type SceneStatus = "idle" | "loading" | "ready" | "unsupported" | "error";

/**
 * `tour` is the scroll-driven portfolio. `entering` and `leaving` are the
 * camera transitions through the studio door; `explore` is first-person.
 */
export type SceneMode = "tour" | "entering" | "explore" | "leaving";
export type HouseStatus = "idle" | "building" | "ready" | "error";

export type ExploreCommand =
  | { type: "enter" }
  | { type: "exit"; hash?: string }
  | { type: "interact" }
  | { type: "teleport"; place: PlaceId }
  | { type: "back" }
  /** Pokes something in the studio from the page (the command palette). */
  | { type: "hotspot"; id: StudioAction };

export type StudioAction = "lamp" | "tower" | "duck" | "plant" | "mug" | "party";

export type { PlaceId };

/** Touch controls write here every frame; the world reads it. No React state, no re-renders. */
export interface TouchInput {
  /** Joystick, -1..1 (x: right, y: forward). */
  moveX: number;
  moveY: number;
  /** Look drag in CSS pixels since the last frame. The world zeroes it after reading. */
  lookX: number;
  lookY: number;
}

export interface PortfolioState {
  section: SectionId;
  skillCategory: string;
  projectIndex: number;
  /** Text currently shown by the hero typewriter. Mirrored on the 3D terminal. */
  typed: string;
  contact: ContactDraft;
  contactField: ContactField | null;
  contactStatus: ContactStatus;
  sceneStatus: SceneStatus;
  mode: SceneMode;
  houseStatus: HouseStatus;
  /** Where the visitor is in explore mode, e.g. "Kitchen · Ground floor". */
  place: string;
  /** What the crosshair is on, e.g. "Open the door". */
  hint: string | null;
  /** True when the action can't be done (e.g. a locked door); the HUD dims the key. */
  hintLocked: boolean;
  /** Short message after an interaction. `toastId` changes so repeats re-trigger. */
  toast: string | null;
  toastId: number;
  /** The mouse is captured for looking around. */
  locked: boolean;
  /** A teleport can be undone with "back". */
  canGoBack: boolean;
  /** The "Places" menu is open. */
  menu: boolean;
}

type Listener = (state: PortfolioState, prev: PortfolioState) => void;
type KeyListener = (key: string) => void;

const initialState: PortfolioState = {
  section: "home",
  skillCategory: "frontend",
  projectIndex: 0,
  typed: "",
  contact: { name: "", email: "", subject: "", message: "" },
  contactField: null,
  contactStatus: "idle",
  sceneStatus: "idle",
  mode: "tour",
  houseStatus: "idle",
  place: "",
  hint: null,
  hintLocked: false,
  toast: null,
  toastId: 0,
  locked: false,
  canGoBack: false,
  menu: false,
};

type CommandListener = (command: ExploreCommand) => void;

function createStore(init: PortfolioState) {
  let state = init;
  const listeners = new Set<Listener>();
  const keyListeners = new Set<KeyListener>();
  const commandListeners = new Set<CommandListener>();
  const touch: TouchInput = { moveX: 0, moveY: 0, lookX: 0, lookY: 0 };

  return {
    touch,
    /** UI -> world requests for the house exploration (enter, exit, teleport...). */
    command(command: ExploreCommand) {
      commandListeners.forEach((listener) => listener(command));
    },
    onCommand(listener: CommandListener) {
      commandListeners.add(listener);
      return () => {
        commandListeners.delete(listener);
      };
    },
    getState: () => state,
    getInitialState: () => init,
    setState(patch: Partial<PortfolioState>) {
      let changed = false;
      for (const key in patch) {
        if (!Object.is(patch[key as keyof PortfolioState], state[key as keyof PortfolioState])) {
          changed = true;
          break;
        }
      }
      if (!changed) return;
      const prev = state;
      state = { ...state, ...patch };
      listeners.forEach((listener) => listener(state, prev));
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Fire-and-forget key presses that animate the 3D keyboard. */
    pressKey(key: string) {
      keyListeners.forEach((listener) => listener(key));
    },
    onKey(listener: KeyListener) {
      keyListeners.add(listener);
      return () => {
        keyListeners.delete(listener);
      };
    },
  };
}

export const store = createStore(initialState);
export type PortfolioStore = typeof store;
