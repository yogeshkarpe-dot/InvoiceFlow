import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

function buildPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push("ellipsis");
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

export function Pagination({
  page,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  className,
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);
  const pages = buildPageNumbers(safePage, safeTotalPages);

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex min-h-[44px] flex-wrap items-center justify-between gap-3 border-t border-border-default bg-bg-surface px-4 py-2",
        className,
      )}
    >
      <p className="text-[12px] leading-[16px] text-text-secondary">
        Showing{" "}
        <span className="font-mono-tabular font-medium text-text-primary">
          {startItem}–{endItem}
        </span>{" "}
        of <span className="font-mono-tabular font-medium text-text-primary">{totalItems}</span>
      </p>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </Button>

        {pages.map((item, idx) =>
          item === "ellipsis" ? (
            <span key={`ellipsis-${idx}`} className="px-2 text-xs text-text-muted" aria-hidden="true">
              …
            </span>
          ) : (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={item === safePage ? "default" : "ghost"}
              aria-current={item === safePage ? "page" : undefined}
              onClick={() => onPageChange(item)}
              className="font-mono-tabular min-w-[32px] px-2"
            >
              {item}
            </Button>
          ),
        )}

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={safePage >= safeTotalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
