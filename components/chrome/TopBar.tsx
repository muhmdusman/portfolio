import { profile } from "@/content/portfolio";
import { LocalTime } from "./LocalTime";

/** Usman's "U" brand mark (same shape as app/icon.svg). */
function BrandMark() {
  return (
    <svg viewBox="0 0 64 64" className="topbar__logo" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill="currentColor" />
      <path d="M20 15v18.5a12 12 0 0 0 24 0V15" fill="none" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" />
      <path d="M32 31v9" fill="none" stroke="#fff" strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  );
}

export function TopBar() {
  return (
    <header className="topbar">
      <a href="#home" className="topbar__brand" aria-label={`${profile.name}, back to top`}>
        <BrandMark />
        <span className="topbar__name">{profile.name}</span>
      </a>
      <div className="topbar__meta">
        <button type="button" className="palette-trigger" data-palette-trigger aria-label="Open the command palette" aria-keyshortcuts="Control+K Meta+K /">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
            <path
              fill="currentColor"
              d="M9.5 3A6.5 6.5 0 0 1 16 9.5c0 1.61-.59 3.09-1.56 4.23l.27.27h.79l5 5l-1.5 1.5l-5-5v-.79l-.27-.27A6.52 6.52 0 0 1 9.5 16A6.5 6.5 0 0 1 3 9.5A6.5 6.5 0 0 1 9.5 3m0 2C7 5 5 7 5 9.5S7 14 9.5 14S14 12 14 9.5S12 5 9.5 5"
            />
          </svg>
          <span className="palette-trigger__label">Jump to</span>
          <kbd data-palette-key>⌘K</kbd>
        </button>
        <a href="#contact" className="status">
          <span className="status__dot" aria-hidden="true" />
          Available for work
        </a>
        <LocalTime />
      </div>
    </header>
  );
}
