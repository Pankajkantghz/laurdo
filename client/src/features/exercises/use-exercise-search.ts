import { useEffect, useMemo, useState } from "react";
import type { ApiClient } from "../../lib/api";
import { useApi } from "../../lib/api-context";
import type { GuidedExercise, indexExercises } from "./exercise-search";

export function useExerciseSearch<T extends GuidedExercise & { id: string }>(
  index: ReturnType<typeof indexExercises<T>>, query: string,
) {
  const { api, user } = useApi();
  const term = query.trim();
  const userId = user?.id;
  const [remote, setRemote] = useState<{ api: ApiClient; userId: string; term: string; ids: string[] }>();

  useEffect(() => {
    if (!userId || term.length < 3 || term.length > 120 || !/[\p{L}\p{N}]/u.test(term)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void api.request<{ data: { id: string }[] }>(
        `/exercises?${new URLSearchParams({ q: term })}`, { signal: controller.signal },
      ).then(({ data }) => {
        if (!controller.signal.aborted) setRemote({ api, userId, term, ids: data.map(({ id }) => id) });
      }).catch(() => {
        // The indexed local catalog is enough to continue searching.
      });
    }, 275);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [api, userId, term]);

  const remoteIds = remote && remote.api === api && remote.userId === userId && remote.term === term ? remote.ids : null;
  return useMemo(() => {
    const matches = index.search(term);
    if (!remoteIds?.length) return matches;

    const seen = new Set(matches.map(({ exercise }) => exercise.id));
    remoteIds.forEach((id, position) => {
      const exercise = index.byId.get(id);
      if (!exercise || seen.has(id)) return;
      seen.add(id);
      // Supplement local matches in the API's order. Preserve local name and metadata ranking.
      matches.push({ exercise, score: 80 + 1 / (position + 1) });
    });
    return matches;
  }, [index, term, remoteIds]);
}
