import { useContext, useEffect, useState } from 'react';
import type { PaginaOpcionesAgentes } from '../api/tipos';
import { ContextoConsola } from '../app/contexto';

export type AgentPageLoader = (
  limit: number,
  cursor?: string | null,
  query?: string,
) => Promise<PaginaOpcionesAgentes>;

export function useAgentSearch(query: string, initialCursor?: string | null, loadPage?: AgentPageLoader) {
  const api = useContext(ContextoConsola)?.api;
  const [result, setResult] = useState<(PaginaOpcionesAgentes & { query: string; failed?: boolean }) | null>(
    null,
  );
  const [request, setRequest] = useState<{ query: string; cursor: string | null } | null>(null);
  const cursor = request?.query === query ? request.cursor : null;
  useEffect(() => {
    if ((!query && !cursor) || (!api && !loadPage)) return;
    let active = true;
    const timer = window.setTimeout(
      () => {
        const page = loadPage
          ? loadPage(25, cursor, query || undefined)
          : api?.listarOpcionesAgentes(25, cursor, query || undefined);
        void page
          ?.then((page) => {
            if (!active) return;
            setResult((previous) => ({
              ...page,
              query,
              items: cursor && previous?.query === query ? [...previous.items, ...page.items] : page.items,
            }));
          })
          .catch(() => {
            if (!active) return;
            setResult((previous) => ({
              query,
              items: previous?.query === query ? previous.items : [],
              next_cursor: null,
              failed: true,
            }));
          });
      },
      cursor ? 0 : 250,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [api, cursor, loadPage, query]);

  const current = result?.query === query ? result : null;
  const nextCursor = current ? current.next_cursor : !query ? initialCursor : null;
  return {
    current,
    nextCursor,
    reset: () => {
      setResult(null);
      setRequest(null);
    },
    pending: Boolean((api || loadPage) && ((query && !current) || (cursor && nextCursor === cursor))),
    loadMore: () => {
      if (nextCursor) setRequest({ query, cursor: nextCursor });
    },
  };
}
