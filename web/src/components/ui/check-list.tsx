export function CheckList({ items, className = "", itemClassName = "" }: { items: string[]; className?: string; itemClassName?: string }) {
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item} className={`flex gap-[10px] text-b4 ${itemClassName}`}>
          <span aria-hidden>✓</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
