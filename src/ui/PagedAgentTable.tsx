import { interfaceCopy } from '../format/interfaceCopy';
import { useState, type ReactNode } from 'react';

export function PagedAgentTable<T>({
  rows,
  columns,
  renderRow,
  testId,
  server,
}: {
  rows: T[];
  columns: ReactNode[];
  renderRow: (row: T) => ReactNode;
  testId?: string;
  server?: {
    page: number;
    total: number;
    previous: (() => void) | null;
    next: (() => void) | null;
  };
}) {
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(rows.length / 25) - 1);
  const current = Math.min(page, last);
  const start = current * 25;

  return (
    <>
      <div className="gov-agent-table-wrap" data-testid={testId}>
        <table className="gov-agent-table">
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={index} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{(server ? rows : rows.slice(start, start + 25)).map(renderRow)}</tbody>
        </table>
      </div>
      {server && (server.previous || server.next) ? (
        <div className="gov-agent-pagination" aria-label={interfaceCopy.pagedAgentTableLabels.agentPages}>
          <span aria-live="polite">
            {interfaceCopy.pagedAgentTableLabels.serverPage(server.page, server.total)}
          </span>
          <button className="btn tiny" disabled={!server.previous} onClick={server.previous ?? undefined}>
            {interfaceCopy.pagedAgentTableLabels.previous}
          </button>
          <button className="btn tiny" disabled={!server.next} onClick={server.next ?? undefined}>
            {interfaceCopy.pagedAgentTableLabels.next}
          </button>
        </div>
      ) : !server && last > 0 ? (
        <div className="gov-agent-pagination" aria-label={interfaceCopy.pagedAgentTableLabels.agentPages}>
          <span aria-live="polite">
            {interfaceCopy.pagedAgentTableLabels.localPage(
              start + 1,
              Math.min(start + 25, rows.length),
              rows.length,
            )}
          </span>
          <button className="btn tiny" disabled={current === 0} onClick={() => setPage(current - 1)}>
            {interfaceCopy.pagedAgentTableLabels.previous}
          </button>
          <button className="btn tiny" disabled={current === last} onClick={() => setPage(current + 1)}>
            {interfaceCopy.pagedAgentTableLabels.next}
          </button>
        </div>
      ) : null}
    </>
  );
}
