import { useEffect, useRef } from "react";
import { LoaderCircle } from "lucide-react";

type Props = { page: number; totalPages: number; total: number; setPage: (page: number) => void; label?: string; disabled?: boolean; pageLoading?: boolean; pageError?: string | null };
// Shared scroll sentinel: retain loaded rows and append the next batch at the end.
export const Pagination = ({ page, totalPages, total, setPage, label = "items", disabled = false, pageLoading = false, pageError }: Props) => {
  const sentinel = useRef<HTMLDivElement>(null);
  const hasMore = page < totalPages;
  useEffect(() => {
    if (!sentinel.current || !hasMore || disabled || pageLoading || pageError) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setPage(page + 1);
    }, { rootMargin: "0px 0px 160px 0px", threshold: 0 });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [page, hasMore, disabled, pageLoading, pageError, setPage]);
  if (!total || (!hasMore && !pageLoading && !pageError)) return null;
  return <div ref={sentinel} className="mt-3 min-h-0.5 w-full" aria-busy={pageLoading}>
    {pageLoading && <div className="flex items-center justify-center gap-2.5 px-3 py-6 text-xs text-muted" role="status"><LoaderCircle className="animate-[spin_.8s_linear_infinite] motion-reduce:animate-none" size={20} /><span>Loading more {label}…</span></div>}
    {pageError && <div className="p-4 text-center text-xs text-muted"><p role="alert">{pageError}</p><button className="mt-2 min-h-11 text-moss underline underline-offset-[3px] disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={pageLoading || disabled} onClick={() => setPage(page + 1)}>Try again</button></div>}
  </div>;
};
