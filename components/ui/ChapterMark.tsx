/** The chapter's number, set huge and hollow behind the section; it drifts with the scroll. */
export function ChapterMark({ n }: { n: number }) {
  return (
    <span className="chapter-mark" aria-hidden="true">
      {String(n).padStart(2, "0")}
    </span>
  );
}
