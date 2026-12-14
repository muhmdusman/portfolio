/**
 * A label that rolls on hover: the text slides up and an identical copy
 * (drawn by CSS from `data-text`) rolls in from below. Screen readers read
 * it once.
 */
export function RollText({ children }: { children: string }) {
  return (
    <span className="roll" data-text={children}>
      <span className="roll__text">{children}</span>
    </span>
  );
}
