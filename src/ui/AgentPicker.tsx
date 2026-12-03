import { interfaceCopy } from '../format/interfaceCopy';
import { workspaceLabels } from '../format/english';
import { useContext, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ContextoConsola } from '../app/contexto';
import type { OpcionAgente } from '../api/tipos';
import { useAgentSearch, type AgentPageLoader } from './useAgentSearch';

const PAGE_SIZE = 25;

export function AgentPicker({
  agents,
  value,
  onChange,
  label,
  all,
  testId,
  nextCursor,
  loadPage,
}: {
  agents: OpcionAgente[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  all?: boolean;
  testId?: string;
  nextCursor?: string | null;
  loadPage?: AgentPageLoader;
}) {
  const api = useContext(ContextoConsola)?.api;
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [lastSelected, setLastSelected] = useState<OpcionAgente | null>(null);
  const query = search.trim().toLowerCase();
  const remote = useAgentSearch(query, nextCursor, loadPage);
  const local = agents.filter(({ nombre, agent_id }) =>
    `${nombre} ${agent_id}`.toLowerCase().includes(query),
  );
  const remoteResults = remote.current?.failed && remote.current.items.length === 0 ? null : remote.current;
  const matches = query
    ? (remoteResults?.items ?? local.slice(0, limit))
    : [...local.slice(0, nextCursor ? local.length : limit), ...(remote.current?.items ?? [])];
  const uniqueMatches = [...new Map(matches.map((option) => [option.agent_id, option])).values()];
  const options = all
    ? [{ agent_id: '', nombre: workspaceLabels.allAgents }, ...uniqueMatches]
    : uniqueMatches;
  const [resolved, setResolved] = useState<OpcionAgente | null>(null);
  const selected =
    agents.find(({ agent_id }) => agent_id === value) ??
    (lastSelected?.agent_id === value ? lastSelected : null) ??
    (resolved?.agent_id === value ? resolved : null);
  useEffect(() => {
    if (!api || !value || selected) return;
    let active = true;
    void api.obtenerAgente(value).then(
      (agent) => {
        if (active && agent.agent_id === value && agent.nombre) {
          setResolved({ agent_id: value, nombre: agent.nombre });
        }
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [api, selected, value]);
  const display = selected?.nombre ?? (value || '');
  const position = options.findIndex((option) => option.agent_id === active);

  const close = () => {
    setOpen(false);
    setSearch('');
    setActive(null);
    setLimit(PAGE_SIZE);
    remote.reset();
  };

  const choose = (option: OpcionAgente) => {
    setLastSelected(option);
    onChange(option.agent_id);
    close();
  };

  const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (!options.length) return;
      const next =
        event.key === 'ArrowDown'
          ? Math.min(position + 1, options.length - 1)
          : position < 0
            ? options.length - 1
            : Math.max(position - 1, 0);
      setActive(options[next].agent_id);
      requestAnimationFrame(() => list.current?.children[next]?.scrollIntoView?.({ block: 'nearest' }));
    }
    if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (position >= 0) choose(options[position]);
    }
  };

  return (
    <div
      className="gov-agent-picker gov-filtros__campo"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <label htmlFor={id}>{workspaceLabels.agent}</label>
      <input
        ref={input}
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && position >= 0 ? `${id}-option-${position}` : undefined}
        aria-label={label}
        data-testid={testId}
        data-agent-id={value}
        className="field-select"
        maxLength={120}
        placeholder={display || (all ? workspaceLabels.allAgents : interfaceCopy.picker.searchPlaceholder)}
        value={open ? search : display || (all ? workspaceLabels.allAgents : '')}
        onClick={() => setOpen(true)}
        onKeyDown={handleKey}
        onChange={(event) => {
          const next = event.target.value;
          if (next.trim().toLowerCase() !== query) remote.reset();
          setOpen(true);
          setSearch(next);
          setActive(null);
          setLimit(PAGE_SIZE);
        }}
        onFocus={(event) => {
          if (!open) event.currentTarget.select();
        }}
      />
      <div className="gov-agent-picker-popup" hidden={!open}>
        <ul ref={list} id={`${id}-list`} role="listbox" aria-label={interfaceCopy.picker.optionsFor(label)}>
          {open
            ? options.map((option, index) => (
                <li
                  id={`${id}-option-${index}`}
                  key={option.agent_id}
                  role="option"
                  aria-selected={option.agent_id === value}
                  data-active={index === position}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                >
                  {option.nombre}
                </li>
              ))
            : null}
        </ul>
        {open && remote.pending ? <small role="status">{interfaceCopy.picker.searchingAgents}</small> : null}
        {open && remote.current?.failed ? (
          <small role="status">{interfaceCopy.picker.couldNotSearchAgents}</small>
        ) : null}
        {open && (remote.nextCursor || (!remoteResults && !nextCursor && local.length > limit)) ? (
          <button
            type="button"
            className="btn tiny"
            disabled={remote.pending}
            onClick={() => {
              input.current?.focus();
              if (remote.nextCursor) remote.loadMore();
              else setLimit((amount) => amount + PAGE_SIZE);
            }}
          >
            {interfaceCopy.picker.moreMatchingAgents}
          </button>
        ) : null}
        {open && !matches.length && !remote.pending && !remote.current?.failed && !remote.nextCursor ? (
          <small role="status">{interfaceCopy.picker.noMatchingAgents}</small>
        ) : null}
      </div>
    </div>
  );
}
