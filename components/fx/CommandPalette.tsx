"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { profile, projects, sections, skillCategories, socials, type SectionId } from "@/content/portfolio";
import { OPEN_PROJECT_EVENT } from "@/lib/events";
import { store, type StudioAction } from "@/lib/store";

/**
 * ⌘K / Ctrl K (or "/") opens a command palette: jump to a chapter, open a
 * project, filter skills, walk into the house, copy the e-mail, or poke
 * the studio (lamp, RGB, the duck). It's also where a few secrets live.
 */

interface Command {
  id: string;
  group: string;
  label: string;
  hint?: string;
  keywords?: string;
  run(): void;
}

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

function scrollTo(id: SectionId) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

function studio(id: StudioAction) {
  store.command({ type: "hotspot", id });
}

export function CommandPalette() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [note, setNote] = useState<string | null>(null);

  const flash = (text: string) => {
    setNote(text);
    window.setTimeout(() => setNote(null), 2400);
  };

  const commands = useMemo<Command[]>(() => {
    const list: Command[] = [];
    sections.forEach((s, i) =>
      list.push({ id: `go-${s.id}`, group: "Chapters", label: `Go to ${s.label}`, hint: String(i + 1).padStart(2, "0"), run: () => scrollTo(s.id) }),
    );
    list.push({
      id: "house",
      group: "Explore",
      label: "Explore the house",
      hint: "3D",
      keywords: "walk rooftop kitchen bedroom door first person",
      run: () => store.command({ type: "enter" }),
    });
    projects.forEach((p, i) =>
      list.push({
        id: `project-${p.slug}`,
        group: "Projects",
        label: p.title,
        hint: p.subtitle,
        keywords: `${p.stack.join(" ")} ${p.country} ${p.type}`,
        run: () => {
          scrollTo("projects");
          store.setState({ projectIndex: i });
          window.setTimeout(() => window.dispatchEvent(new CustomEvent(OPEN_PROJECT_EVENT, { detail: i })), 650);
        },
      }),
    );
    skillCategories.forEach((c) =>
      list.push({
        id: `skills-${c.key}`,
        group: "Skills",
        label: `Show ${c.label} skills`,
        hint: `${c.skills.length}`,
        keywords: c.skills.map((s) => s.name).join(" "),
        run: () => {
          store.setState({ skillCategory: c.key });
          scrollTo("skills");
        },
      }),
    );
    list.push(
      { id: "lamp", group: "Studio", label: "Switch the desk lamp", keywords: "light dark", run: () => studio("lamp") },
      { id: "rgb", group: "Studio", label: "Cycle the PC's RGB", keywords: "tower gaming lights", run: () => studio("tower") },
      { id: "duck", group: "Studio", label: "Ask the debugging duck", keywords: "rubber bug quack", run: () => studio("duck") },
      { id: "plant", group: "Studio", label: "Water the plant", run: () => studio("plant") },
      { id: "coffee", group: "Studio", label: "Refill the coffee", keywords: "mug", run: () => studio("mug") },
    );
    list.push({
      id: "email",
      group: "Contact",
      label: "Copy my e-mail address",
      hint: profile.email,
      run: () => {
        void navigator.clipboard?.writeText(profile.email).then(
          () => flash("E-mail copied to the clipboard"),
          () => flash(profile.email),
        );
      },
    });
    socials.forEach((s) =>
      list.push({
        id: `social-${s.label}`,
        group: "Contact",
        label: `Open ${s.label}`,
        hint: s.handle,
        run: () => window.open(s.href, "_blank", "noopener,noreferrer"),
      }),
    );
    return list;
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    const words = q.split(/\s+/);
    return commands.filter((c) => {
      const hay = `${c.label} ${c.group} ${c.hint ?? ""} ${c.keywords ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [commands, query]);

  const open = () => {
    const d = dialogRef.current;
    if (!d || d.open || document.documentElement.dataset.mode) return;
    setQuery("");
    setActive(0);
    d.showModal();
    inputRef.current?.focus();
  };
  const close = () => dialogRef.current?.close();

  const run = (c: Command | undefined) => {
    if (!c) return;
    close();
    // let the dialog leave the top layer before scrolling or opening another dialog
    window.setTimeout(() => c.run(), 60);
  };

  useEffect(() => {
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    document.querySelectorAll<HTMLElement>("[data-palette-key]").forEach((el) => {
      el.textContent = isMac ? "⌘K" : "Ctrl K";
    });
    let konami = 0;
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialogRef.current?.open) close();
        else open();
        return;
      }
      if (typing(e.target)) return;
      if (e.key === "/" && !document.documentElement.dataset.mode) {
        e.preventDefault();
        open();
        return;
      }
      // ↑ ↑ ↓ ↓ ← → ← → B A
      const want = KONAMI[konami];
      if (e.key === want || e.key.toLowerCase() === want) {
        konami++;
        if (konami === KONAMI.length) {
          konami = 0;
          studio("party");
        }
      } else konami = e.key === KONAMI[0] ? 1 : 0;
    };
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest("[data-palette-trigger]")) open();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    // a note for the curious who open the console
    if (!sessionStorage.getItem("hello-dev")) {
      sessionStorage.setItem("hello-dev", "1");
      console.log(
        "%c👋 Hey, fellow developer.%c\nPress ⌘K / Ctrl K to jump anywhere, open the studio door to walk around the house,\nand try ↑ ↑ ↓ ↓ ← → ← → B A on the page. Source: github.com/muhmdusman/portfolio",
        "font: 600 15px system-ui; color: #49b3ff",
        "font: 13px system-ui; color: #a5b4cd",
      );
    }
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % Math.max(1, results.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + results.length) % Math.max(1, results.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(results[active]);
    }
  };

  // keep the highlighted option in view
  useEffect(() => {
    dialogRef.current?.querySelector(`#cmd-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  let lastGroup = "";
  return (
    <>
      <dialog
        ref={dialogRef}
        className="palette"
        aria-label="Command palette"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="palette__inner">
          <div className="palette__search">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
              <path
                fill="currentColor"
                d="M9.5 3A6.5 6.5 0 0 1 16 9.5c0 1.61-.59 3.09-1.56 4.23l.27.27h.79l5 5l-1.5 1.5l-5-5v-.79l-.27-.27A6.52 6.52 0 0 1 9.5 16A6.5 6.5 0 0 1 3 9.5A6.5 6.5 0 0 1 9.5 3m0 2C7 5 5 7 5 9.5S7 14 9.5 14S14 12 14 9.5S12 5 9.5 5"
              />
            </svg>
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls="palette-list"
              aria-activedescendant={results[active] ? `cmd-${active}` : undefined}
              aria-autocomplete="list"
              placeholder="Jump to, open, explore…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKey}
              spellCheck={false}
              autoComplete="off"
            />
            <kbd>Esc</kbd>
          </div>
          <ul id="palette-list" className="palette__list" role="listbox" aria-label="Commands">
            {results.map((c, i) => {
              const header = c.group !== lastGroup ? c.group : null;
              lastGroup = c.group;
              return (
                <li key={c.id} role="presentation">
                  {header && (
                    <p className="palette__group" aria-hidden="true">
                      {header}
                    </p>
                  )}
                  <div
                    id={`cmd-${i}`}
                    role="option"
                    aria-selected={i === active}
                    className="palette__item"
                    onPointerMove={() => i !== active && setActive(i)}
                    onClick={() => run(c)}
                  >
                    <span>{c.label}</span>
                    {c.hint && <span className="palette__hint">{c.hint}</span>}
                  </div>
                </li>
              );
            })}
            {results.length === 0 && <li className="palette__empty">Nothing matches “{query}”. Try “rooftop”, “react” or “contact”.</li>}
          </ul>
          <p className="palette__foot" aria-hidden="true">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> to move
            </span>
            <span>
              <kbd>Enter</kbd> to run
            </span>
            <span className="palette__secret">psst… there’s a code</span>
          </p>
        </div>
      </dialog>
      {note && (
        <p className="palette-note" role="status">
          {note}
        </p>
      )}
    </>
  );
}
