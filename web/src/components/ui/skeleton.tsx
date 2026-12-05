export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-[12px] bg-line/60 ${className}`} />;
}
