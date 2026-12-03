// #ai-dlc-gov
// Filtros del flujo en vivo (BR8.1): agente, usuario ("Sin usuario" o un user_id escrito), estado (los ocho, varios a
// la vez) y canal. Cada cambio se aplica al momento; quien los recibe actualiza la URL y reinicia la lista. Son
// controles nativos con su etiqueta, para que todo se haga con teclado (BR9.4).
import { interfaceCopy } from '../format/interfaceCopy';
import { AgentPicker } from '../ui/AgentPicker';
import { type FormEvent, type ReactNode, useEffect, useId, useState } from 'react';
import {
  AGENTE_DESCONOCIDO,
  type OpcionAgente,
  CANALES_FLUJO,
  type CanalFlujo,
  ESTADOS_FILA,
  type EstadoFila,
  type FiltrosFlujo,
} from '../api/tipos';
import {
  activityChannels,
  activityFilterStatuses,
  decisionStatuses,
  legacyActivityChannels,
} from '../format/english';
import { FILTROS_VACIOS, hayFiltros, LARGO_MAXIMO_USUARIO, SIN_USUARIO, usuarioValido } from './filtros';

export const LIMITE_AGENTES_FILTRO = 25;

type ModoUsuario = 'todos' | 'sin_usuario' | 'uno';

function modoDe(usuario: string | null): ModoUsuario {
  if (!usuario) return 'todos';
  return usuario === SIN_USUARIO ? 'sin_usuario' : 'uno';
}

function alternar<T>(lista: readonly T[], valor: T, marcado: boolean, orden: readonly T[]): T[] {
  const conjunto = new Set(lista);
  if (marcado) conjunto.add(valor);
  else conjunto.delete(valor);
  return orden.filter((v) => conjunto.has(v));
}

export interface LiveFlowFiltersProps {
  filtros: FiltrosFlujo;
  onCambiar: (filtros: FiltrosFlujo) => void;
  cargarAgentes: (
    limite: number,
    cursor?: string | null,
    query?: string,
  ) => Promise<{
    items: OpcionAgente[];
    next_cursor: string | null;
  }>;
  referencia?: boolean;
  busqueda?: string;
  onBuscar?: (valor: string) => void;
  modelo?: string;
  modelos?: string[];
  onCambiarModelo?: (valor: string) => void;
  avanzadosAbiertos?: boolean;
  alternarAvanzados?: () => void;
}

function FiltroAgente({ filtros, onCambiar, cargarAgentes }: LiveFlowFiltersProps): ReactNode {
  const [agentes, setAgentes] = useState<OpcionAgente[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let activo = true;
    cargarAgentes(LIMITE_AGENTES_FILTRO, null)
      .then(({ items, next_cursor }) => {
        if (activo) {
          setAgentes(items);
          setNextCursor(next_cursor);
        }
      })
      .catch(() => activo && setFallo(true));
    return () => {
      activo = false;
    };
  }, [cargarAgentes]);

  return (
    <div>
      <AgentPicker
        agents={[
          { agent_id: AGENTE_DESCONOCIDO, nombre: interfaceCopy.activityFilters.unknownAgent },
          ...(agentes ?? []),
        ]}
        nextCursor={nextCursor}
        loadPage={cargarAgentes}
        value={filtros.agentId ?? ''}
        label={interfaceCopy.activityFilters.agent}
        testId="live-flow-filter-agent-select"
        all
        onChange={(value) => onCambiar({ ...filtros, agentId: value || null })}
      />
      {fallo ? (
        <span className="gov-filtros__nota" data-testid="live-flow-filter-agent-error">
          {interfaceCopy.activityFilters.couldNotLoadAgents}
        </span>
      ) : null}
    </div>
  );
}

function FiltroUsuario({ filtros, onCambiar }: Omit<LiveFlowFiltersProps, 'cargarAgentes'>): ReactNode {
  const id = useId();
  const usuario = filtros.usuario;
  const [previo, setPrevio] = useState(usuario);
  const [modo, setModo] = useState<ModoUsuario>(modoDe(usuario));
  const [texto, setTexto] = useState(modoDe(usuario) === 'uno' ? (usuario ?? '') : '');
  const [error, setError] = useState<string | null>(null);

  // Si los filtros cambian desde afuera (Quitar filtros, la URL), el campo los sigue.
  if (usuario !== previo) {
    setPrevio(usuario);
    setModo(modoDe(usuario));
    setTexto(modoDe(usuario) === 'uno' ? (usuario ?? '') : '');
    setError(null);
  }

  const elegirModo = (nuevo: ModoUsuario): void => {
    setModo(nuevo);
    setError(null);
    if (nuevo === 'todos') onCambiar({ ...filtros, usuario: null });
    if (nuevo === 'sin_usuario') onCambiar({ ...filtros, usuario: SIN_USUARIO });
  };

  const aplicar = (evento: FormEvent): void => {
    evento.preventDefault();
    const valor = texto.trim();
    if (!usuarioValido(valor)) {
      setError(interfaceCopy.activityFilters.invalidUserId(LARGO_MAXIMO_USUARIO));
      return;
    }
    setError(null);
    onCambiar({ ...filtros, usuario: valor });
  };

  return (
    <div className="gov-filtros__campo">
      <label htmlFor={`${id}-modo`}>{interfaceCopy.activityFilters.user}</label>
      <select
        id={`${id}-modo`}
        data-testid="live-flow-filter-user-select"
        value={modo}
        onChange={(evento) => elegirModo(evento.target.value as ModoUsuario)}
      >
        <option value="todos">{interfaceCopy.activityFilters.allUsers}</option>
        <option value="sin_usuario">{interfaceCopy.activityFilters.noUser}</option>
        <option value="uno">{interfaceCopy.activityFilters.specificUser}</option>
      </select>
      {modo === 'uno' ? (
        <form className="gov-filtros__usuario" onSubmit={aplicar}>
          <label htmlFor={`${id}-id`}>{interfaceCopy.activityFilters.userId}</label>
          <input
            id={`${id}-id`}
            type="text"
            data-testid="live-flow-filter-user-input"
            value={texto}
            maxLength={LARGO_MAXIMO_USUARIO}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(evento) => setTexto(evento.target.value)}
          />
          <button type="submit" className="gov-boton" data-testid="live-flow-filter-user-apply-button">
            {interfaceCopy.activityFilters.apply}
          </button>
          {error ? (
            <span id={`${id}-error`} role="alert" data-testid="live-flow-filter-user-error">
              {error}
            </span>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

function Casillas<T extends string>(props: {
  leyenda: string;
  testId: string;
  valores: readonly T[];
  palabras: Record<T, string>;
  elegidos: T[];
  onCambiar: (elegidos: T[]) => void;
}): ReactNode {
  return (
    <fieldset className="gov-filtros__grupo">
      <legend>{props.leyenda}</legend>
      {props.valores.map((valor) => (
        <label key={valor} className="gov-filtros__casilla">
          <input
            type="checkbox"
            data-testid={props.testId}
            value={valor}
            checked={props.elegidos.includes(valor)}
            onChange={(evento) =>
              props.onCambiar(alternar(props.elegidos, valor, evento.target.checked, props.valores))
            }
          />
          {props.palabras[valor]}
        </label>
      ))}
    </fieldset>
  );
}

export function LiveFlowFilters({
  filtros,
  onCambiar,
  cargarAgentes,
  referencia = false,
  busqueda = '',
  onBuscar,
  modelo = '',
  modelos = [],
  onCambiarModelo,
  avanzadosAbiertos = false,
  alternarAvanzados,
}: LiveFlowFiltersProps): ReactNode {
  if (referencia) {
    const estadoRapido =
      filtros.estados.length === 1 ? filtros.estados[0] : filtros.estados.length ? 'multiple' : '';
    const canalRapido =
      filtros.canales.length === 1 ? filtros.canales[0] : filtros.canales.length ? 'multiple' : '';
    const cantidadAvanzados = Number(filtros.estados.length > 1) + Number(filtros.canales.length > 1);
    return (
      <section
        className="gov-filtros gov-filtros--referencia"
        data-testid="live-flow-filters"
        aria-label={interfaceCopy.activityFilters.activityFilters}
      >
        <div className="reference-flow-toolbar">
          <label className="input-wrap reference-flow-search">
            <svg
              className="icon"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              type="search"
              aria-label={interfaceCopy.activityFilters.traceActionPersonOrRule}
              placeholder={interfaceCopy.activityFilters.traceActionPersonOrRule}
              value={busqueda}
              onChange={(event) => onBuscar?.(event.target.value)}
            />
          </label>
          <FiltroAgente filtros={filtros} onCambiar={onCambiar} cargarAgentes={cargarAgentes} referencia />
          <div className="gov-filtros__campo">
            <label htmlFor="live-flow-decision-filter">{interfaceCopy.activityFilters.decision}</label>
            <select
              id="live-flow-decision-filter"
              aria-label={interfaceCopy.activityFilters.decision}
              value={estadoRapido}
              onChange={(event) => {
                if (event.target.value !== 'multiple') {
                  onCambiar({
                    ...filtros,
                    estados: event.target.value ? [event.target.value as EstadoFila] : [],
                  });
                }
              }}
            >
              <option value="">{interfaceCopy.activityFilters.allDecisions}</option>
              {filtros.estados.length > 1 ? (
                <option value="multiple">{interfaceCopy.activityFilters.multipleDecisionsSelected}</option>
              ) : null}
              {ESTADOS_FILA.map((estado) => (
                <option key={estado} value={estado}>
                  {activityFilterStatuses[estado]}
                </option>
              ))}
            </select>
          </div>
          <button
            className="reference-flow-more-filters"
            type="button"
            data-testid="live-flow-more-filters"
            aria-expanded={avanzadosAbiertos}
            onClick={alternarAvanzados}
          >
            {avanzadosAbiertos
              ? interfaceCopy.activityFilters.fewerFilters
              : interfaceCopy.activityFilters.moreFilters}
            {cantidadAvanzados ? ` · ${cantidadAvanzados}` : ''}
          </button>
        </div>
        <div className="reference-flow-secondary">
          <FiltroUsuario filtros={filtros} onCambiar={onCambiar} referencia />
          <div className="gov-filtros__campo">
            <label htmlFor="live-flow-model-filter">{interfaceCopy.activityFilters.model}</label>
            <select
              id="live-flow-model-filter"
              aria-label={interfaceCopy.activityFilters.model}
              value={modelo}
              onChange={(event) => onCambiarModelo?.(event.target.value)}
            >
              <option value="">{interfaceCopy.activityFilters.allModels}</option>
              {modelos.map((valor) => (
                <option value={valor} key={valor}>
                  {valor}
                </option>
              ))}
            </select>
          </div>
          <div className="gov-filtros__campo">
            <label htmlFor="live-flow-channel-filter">{interfaceCopy.activityFilters.channel}</label>
            <select
              id="live-flow-channel-filter"
              aria-label={interfaceCopy.activityFilters.channel}
              value={canalRapido}
              onChange={(event) => {
                if (event.target.value !== 'multiple') {
                  onCambiar({
                    ...filtros,
                    canales: event.target.value ? [event.target.value as CanalFlujo] : [],
                  });
                }
              }}
            >
              <option value="">{interfaceCopy.activityFilters.allChannels}</option>
              {filtros.canales.length > 1 ? (
                <option value="multiple">{interfaceCopy.activityFilters.multipleChannelsSelected}</option>
              ) : null}
              {CANALES_FLUJO.map((canal) => (
                <option key={canal} value={canal}>
                  {activityChannels[canal]}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="reference-flow-clear"
            data-testid="live-flow-filters-clear-button"
            disabled={!hayFiltros(filtros) && !busqueda && !modelo}
            onClick={() => {
              onCambiar(FILTROS_VACIOS);
              onBuscar?.('');
              onCambiarModelo?.('');
            }}
          >
            {interfaceCopy.activityFilters.clearFilters}
          </button>
        </div>
        {avanzadosAbiertos ? (
          <div className="reference-flow-advanced" data-testid="live-flow-advanced-filters">
            <Casillas<EstadoFila>
              leyenda="Decision"
              testId="live-flow-filter-status-checkbox"
              valores={ESTADOS_FILA}
              palabras={activityFilterStatuses}
              elegidos={filtros.estados}
              onCambiar={(estados) => onCambiar({ ...filtros, estados })}
            />
            <Casillas<CanalFlujo>
              leyenda="Channel"
              testId="live-flow-filter-channel-checkbox"
              valores={CANALES_FLUJO}
              palabras={activityChannels}
              elegidos={filtros.canales}
              onCambiar={(canales) => onCambiar({ ...filtros, canales })}
            />
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <section
      className="gov-filtros"
      data-testid="live-flow-filters"
      aria-label={interfaceCopy.activityFilters.liveActivityFilters}
    >
      <FiltroAgente filtros={filtros} onCambiar={onCambiar} cargarAgentes={cargarAgentes} />
      <FiltroUsuario filtros={filtros} onCambiar={onCambiar} />
      <Casillas<EstadoFila>
        leyenda="Status"
        testId="live-flow-filter-status-checkbox"
        valores={ESTADOS_FILA}
        palabras={decisionStatuses}
        elegidos={filtros.estados}
        onCambiar={(estados) => onCambiar({ ...filtros, estados })}
      />
      <Casillas<CanalFlujo>
        leyenda="Channel"
        testId="live-flow-filter-channel-checkbox"
        valores={CANALES_FLUJO}
        palabras={legacyActivityChannels}
        elegidos={filtros.canales}
        onCambiar={(canales) => onCambiar({ ...filtros, canales })}
      />
      <div className="gov-filtros__acciones">
        <button
          type="button"
          className="gov-boton"
          data-testid="live-flow-filters-clear-button"
          disabled={!hayFiltros(filtros) && !busqueda && !modelo}
          onClick={() => {
            onCambiar(FILTROS_VACIOS);
            onBuscar?.('');
            onCambiarModelo?.('');
          }}
        >
          {interfaceCopy.activityFilters.clearFilters}
        </button>
      </div>
    </section>
  );
}
