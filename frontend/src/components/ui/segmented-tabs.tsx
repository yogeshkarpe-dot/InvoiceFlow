import type { KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export function SegmentedTabs<T extends string>({ id, label, value, items, onChange }: {
  id: string; label: string; value: T;
  items: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === "ArrowRight") next = (index + 1) % items.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else return;
    event.preventDefault();
    onChange(items[next].value);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }
  return <div role="tablist" aria-label={label} className="flex gap-1 rounded-[var(--radius-sm)] bg-bg-muted p-1">
    {items.map((item, index) => <button key={item.value} type="button" role="tab"
      id={`${id}-tab-${item.value}`} aria-controls={`${id}-panel-${item.value}`}
      aria-selected={value === item.value} tabIndex={value === item.value ? 0 : -1}
      onKeyDown={event => move(event, index)} onClick={() => onChange(item.value)}
      className={cn("min-h-9 flex-1 rounded-[var(--radius-xs)] px-3 py-2 text-xs font-medium focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]", value === item.value ? "bg-bg-surface text-brand-primary" : "text-text-secondary hover:text-text-primary")}
    >{item.label}</button>)}
  </div>;
}
