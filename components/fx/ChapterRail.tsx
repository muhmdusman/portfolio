"use client";

import type { CSSProperties } from "react";
import { sections } from "@/content/portfolio";
import { usePortfolio } from "@/lib/usePortfolio";

/**
 * A depth gauge down the right edge: one notch per chapter, a fill that
 * tracks the scroll (CSS scroll timeline, no JavaScript per frame) and the
 * current chapter's name. Notches are links, so it doubles as navigation.
 */
export function ChapterRail() {
  const active = usePortfolio((s) => s.section);
  const index = Math.max(0, sections.findIndex((s) => s.id === active));
  return (
    <nav className="rail" aria-label="Chapters" style={{ "--active": index, "--count": sections.length } as CSSProperties}>
      <span className="rail__track" aria-hidden="true">
        <span className="rail__fill" />
      </span>
      <ol className="rail__list">
        {sections.map((s, i) => (
          <li key={s.id}>
            <a href={`#${s.id}`} className="rail__notch" aria-current={i === index ? "true" : undefined} data-cursor={s.label}>
              <span className="rail__num">{String(i + 1).padStart(2, "0")}</span>
              <span className="rail__label">{s.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
