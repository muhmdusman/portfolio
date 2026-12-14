"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Project } from "@/content/portfolio";
import { EASE, prefersReducedMotion, timeline } from "@/lib/motion";
import { store } from "@/lib/store";
import { OPEN_PROJECT_EVENT } from "@/lib/events";
import { usePortfolio } from "@/lib/usePortfolio";

interface ProjectListProps {
  projects: Project[];
  icons: { open: ReactNode; close: ReactNode; external: ReactNode };
}

const STATUS_LABEL: Record<Project["status"], string> = {
  live: "Completed",
  "in-progress": "In development",
  archived: "Archived · closed by client",
};

const shortPlatform = (p: string) => (p.startsWith("Custom") ? "Custom code" : p);

/** Which edge of the row the pointer crossed: the highlight sweeps in from there. */
function edge(e: { clientY: number; currentTarget: HTMLElement }) {
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientY < r.top + r.height / 2 ? "top" : "bottom";
}

/**
 * Opening a project flies its thumbnail out of the list and into the
 * dialog (a FLIP: the clone starts on the thumbnail's rectangle and lands
 * on the media's), then the details cascade in.
 */
function flyIn(dialog: HTMLDialogElement, from: HTMLElement | null) {
  const media = dialog.querySelector<HTMLElement>(".project-dialog__media");
  const img = media?.querySelector<HTMLImageElement>("img");
  const thumb = from?.querySelector<HTMLImageElement>(".project-row__thumb img");
  const body = dialog.querySelectorAll(".project-dialog__body > *");
  const tl = timeline().to(dialog, [{ opacity: 0 }, { opacity: 1 }], { duration: 0.3, easing: "linear" });
  tl.to(
    body,
    [
      { opacity: 0, transform: "translateY(18px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 0.6, at: 0.18, stagger: 0.05, easing: EASE.expo },
  );
  const played = tl.play();
  void played.finished.then(() => played.release());
  if (!media || !img || !thumb || prefersReducedMotion()) return;
  const a = thumb.getBoundingClientRect();
  const b = media.getBoundingClientRect();
  if (a.width === 0 || b.width === 0) return;
  const clone = document.createElement("img");
  clone.src = thumb.currentSrc || thumb.src;
  clone.alt = "";
  clone.className = "project-flight";
  dialog.append(clone);
  img.style.opacity = "0";
  const anim = clone.animate(
    [
      { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, borderRadius: "9px" },
      { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, borderRadius: "0px" },
    ],
    { duration: 640, easing: EASE.expo, fill: "forwards" },
  );
  const land = () => {
    img.style.opacity = "";
    clone.remove();
  };
  anim.finished.then(land, land);
}

export function ProjectList({ projects, icons }: ProjectListProps) {
  const active = usePortfolio((s) => s.projectIndex);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const hoveringRef = useRef(false);
  const closingRef = useRef(false);

  // While scrolling, the row crossing the middle of the viewport drives the 3D monitor.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (hoveringRef.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            store.setState({ projectIndex: Number((entry.target as HTMLElement).dataset.index) });
          }
        }
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    list.querySelectorAll("[data-index]").forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openIndex !== null && !dialog.open) {
      dialog.showModal();
      flyIn(dialog, triggerRef.current);
    }
    if (openIndex === null && dialog.open) dialog.close();
  }, [openIndex]);

  // the command palette can open a project
  useEffect(() => {
    const onOpen = (e: Event) => {
      const i = (e as CustomEvent<number>).detail;
      const row = listRef.current?.querySelector<HTMLButtonElement>(`[data-index="${i}"] .project-row`) ?? null;
      triggerRef.current = row;
      setOpenIndex(i);
    };
    window.addEventListener(OPEN_PROJECT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_PROJECT_EVENT, onOpen);
  }, []);

  /** Fade the dialog out before closing it (Esc, the close button, the backdrop). */
  const closeDialog = () => {
    const dialog = dialogRef.current;
    if (!dialog?.open || closingRef.current) return;
    if (prefersReducedMotion()) {
      dialog.close();
      return;
    }
    closingRef.current = true;
    const a = dialog.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "translateY(12px) scale(0.985)" },
      ],
      { duration: 200, easing: "ease-in" },
    );
    const done = () => {
      closingRef.current = false;
      dialog.close();
    };
    a.finished.then(done, done);
  };

  const project = openIndex !== null ? projects[openIndex] : null;

  return (
    <>
      <ol
        ref={listRef}
        className="project-list"
        onPointerLeave={() => {
          hoveringRef.current = false;
        }}
      >
        {projects.map((p, i) => (
          <li key={p.slug} data-index={i} data-reveal>
            <button
              type="button"
              className="project-row"
              data-active={i === active ? "true" : undefined}
              data-cursor="Open"
              aria-haspopup="dialog"
              onPointerEnter={(e) => {
                e.currentTarget.dataset.from = edge(e);
                e.currentTarget.dataset.hover = "true";
                if (e.pointerType !== "mouse") return;
                hoveringRef.current = true;
                store.setState({ projectIndex: i });
              }}
              onPointerLeave={(e) => {
                e.currentTarget.dataset.from = edge(e);
                delete e.currentTarget.dataset.hover;
              }}
              onFocus={() => store.setState({ projectIndex: i })}
              onClick={(e) => {
                triggerRef.current = e.currentTarget;
                store.setState({ projectIndex: i });
                setOpenIndex(i);
              }}
            >
              <span className="project-row__index">{String(i + 1).padStart(2, "0")}</span>
              <span className="project-row__thumb">
                <Image src={p.image} alt="" fill sizes="(max-width: 640px) 72px, 96px" />
              </span>
              <span className="project-row__body">
                <span className="project-row__title">
                  {p.title}
                  {p.status !== "live" ? <span className={`badge badge--${p.status}`}>{p.status === "archived" ? "Archived" : "In progress"}</span> : null}
                </span>
                <span className="project-row__meta">
                  {p.subtitle} · {shortPlatform(p.platform)} · {p.country}
                </span>
              </span>
              <span className="project-row__open" aria-hidden="true">
                {icons.open}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <dialog
        ref={dialogRef}
        className="project-dialog"
        aria-labelledby="project-dialog-title"
        onClose={() => {
          setOpenIndex(null);
          triggerRef.current?.focus();
        }}
        onKeyDown={(e) => {
          // Esc fades the dialog out; preventing the key stops the browser's instant close
          if (e.key !== "Escape") return;
          e.preventDefault();
          closeDialog();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeDialog();
        }}
      >
        {project ? (
          <div className="project-dialog__inner">
            <button type="button" className="project-dialog__close" aria-label="Close project details" onClick={closeDialog}>
              {icons.close}
            </button>
            <div className="project-dialog__media" data-glow data-cursor="Move to pan">
              <Image src={project.image} alt={`${project.title} website screenshot`} width={1024} height={768} sizes="(max-width: 860px) 100vw, 520px" />
            </div>
            <div className="project-dialog__body">
              <p className="eyebrow">{project.subtitle}</p>
              <h3 id="project-dialog-title" className="project-dialog__title">
                {project.detailsTitle}
              </h3>
              <p className="project-dialog__desc">{project.description}</p>
              <dl className="facts">
                <div>
                  <dt>Type</dt>
                  <dd>{project.type}</dd>
                </div>
                <div>
                  <dt>Platform</dt>
                  <dd>{project.platform}</dd>
                </div>
                <div>
                  <dt>Country</dt>
                  <dd>{project.country}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{STATUS_LABEL[project.status]}</dd>
                </div>
              </dl>
              <ul className="chips" aria-label="Tech stack">
                {project.stack.map((tech) => (
                  <li key={tech}>{tech}</li>
                ))}
              </ul>
              {project.url ? (
                <a className="btn btn--primary" href={project.url} target="_blank" rel="noopener noreferrer">
                  Visit live site
                  {icons.external}
                </a>
              ) : (
                <p className="project-dialog__note">This project has no public link.</p>
              )}
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
