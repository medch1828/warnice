/** The "→" used on the design's CTAs, mirrored for right-to-left pages. */
export function Arrow() {
  return (
    <span aria-hidden className="inline-block ms-2 rtl:-scale-x-100">
      →
    </span>
  );
}
