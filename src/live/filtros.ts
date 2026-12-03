// #ai-dlc-gov
// Filtros del flujo en vivo en la URL de la vista (BR8.1): #/activity?agent=…&usuario=…&estado=a,b&canal=…
// Lo que no es válido para la API se descarta al leer la URL, para no pedir algo que respondería 400 (NFR3.16).
import { useCallback, useEffect, useState } from 'react';
import { AGENTE_DESCONOCIDO, CANALES_FLUJO, ESTADOS_FILA, type FiltrosFlujo } from '../api/tipos';

export const RUTA_FLUJO = '#/activity';
export const SIN_USUARIO = 'sin_usuario';
export const LARGO_MAXIMO_USUARIO = 256;
const PATRON_AGENTE = /^agt-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const FILTROS_VACIOS: FiltrosFlujo = { agentId: null, usuario: null, estados: [], canales: [] };

export function agenteValido(valor: string): boolean {
  return valor === AGENTE_DESCONOCIDO || PATRON_AGENTE.test(valor);
}

export function usuarioValido(valor: string): boolean {
  return valor.length >= 1 && valor.length <= LARGO_MAXIMO_USUARIO;
}

function lista<T extends string>(texto: string | null, permitidos: readonly T[]): T[] {
  if (!texto) return [];
  const elegidos = new Set(texto.split(','));
  // En el orden de la lista permitida, sin repetidos.
  return permitidos.filter((valor) => elegidos.has(valor));
}

export function leerFiltros(hash: string): FiltrosFlujo {
  const inicio = hash.indexOf('?');
  if (inicio < 0) return FILTROS_VACIOS;
  const consulta = new URLSearchParams(hash.slice(inicio + 1));
  const agente = consulta.get('agent') ?? consulta.get('agente');
  const usuario = consulta.get('usuario');
  return {
    agentId: agente && agenteValido(agente) ? agente : null,
    usuario: usuario !== null && usuarioValido(usuario) ? usuario : null,
    estados: lista(consulta.get('estado'), ESTADOS_FILA),
    canales: lista(consulta.get('canal'), CANALES_FLUJO),
  };
}

export function hashConFiltros(filtros: FiltrosFlujo, ruta = RUTA_FLUJO): string {
  const consulta = new URLSearchParams();
  if (filtros.agentId) consulta.set('agent', filtros.agentId);
  if (filtros.usuario) consulta.set('usuario', filtros.usuario);
  if (filtros.estados.length) consulta.set('estado', filtros.estados.join(','));
  if (filtros.canales.length) consulta.set('canal', filtros.canales.join(','));
  const texto = consulta.toString();
  return texto ? `${ruta}?${texto}` : ruta;
}

export function activityHref(filtros: FiltrosFlujo): string {
  return hashConFiltros(filtros);
}

export function hayFiltros(filtros: FiltrosFlujo): boolean {
  return Boolean(filtros.agentId || filtros.usuario || filtros.estados.length || filtros.canales.length);
}

/** Clave estable de un conjunto de filtros: cambia solo si cambia lo que se pide a la API. */
export function claveFiltros(filtros: FiltrosFlujo): string {
  return hashConFiltros(filtros);
}

/** Filtros de la URL con su setter. Cambiarlos reemplaza la URL sin agregar pasos al historial. */
export function useFiltrosEnUrl(): [FiltrosFlujo, (filtros: FiltrosFlujo) => void] {
  const [filtros, setFiltros] = useState<FiltrosFlujo>(() => leerFiltros(window.location.hash));

  useEffect(() => {
    const alCambiar = (): void => {
      if (/^#\/(flujo|activity)(?:\?|$)/.test(window.location.hash))
        setFiltros(leerFiltros(window.location.hash));
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const cambiar = useCallback((nuevos: FiltrosFlujo) => {
    window.history.replaceState(window.history.state, '', hashConFiltros(nuevos));
    setFiltros(nuevos);
  }, []);

  return [filtros, cambiar];
}
