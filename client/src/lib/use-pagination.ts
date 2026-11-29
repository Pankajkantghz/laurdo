import { useRef, useState, useTransition } from "react";

export const usePagination = <T,>(items: T[], pageSize = 6, resetKey = "", reload?: () => Promise<void>) => {
  const inFlight = useRef(false);
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const [transitioning, startTransition] = useTransition();
  const [fetching, setFetching] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = state.key === resetKey ? Math.max(1, Math.min(state.page, totalPages)) : 1;
  const setPage = async (next: number) => {
    if (inFlight.current || fetching || transitioning || next === page) return;
    inFlight.current = true;
    setPageError(null);
    if (reload) {
      setFetching(true);
      try { await reload(); }
      catch (error) { inFlight.current = false; setPageError(error instanceof Error ? error.message : "Could not load more content. Try again."); return; }
      finally { setFetching(false); }
    }
    startTransition(() => { setState({ key: resetKey, page: Math.max(1, Math.min(next, totalPages)) }); inFlight.current = false; });
  };
  const start = (page - 1) * pageSize;
  return { items: items.slice(0, start + pageSize), page, totalPages, total: items.length, from: items.length ? 1 : 0, to: Math.min(start + pageSize, items.length), setPage, pageLoading: transitioning || fetching, pageError };
};
