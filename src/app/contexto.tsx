// #ai-dlc-gov
// Contexto de la consola: configuración, cliente de la API, principal y la guarda de navegación que usa la ficha
// del agente para avisar antes de salir con el token a la vista (BR3.6).
import { createContext, useContext } from 'react';
import type { ApiClient } from '../api/client';
import type { RolConsola } from '../api/tipos';
import type { ConsoleConfig } from '../config/config';

export interface PrincipalConsola {
  nombre: string;
  roles: RolConsola[];
}

export interface Consola {
  config: ConsoleConfig;
  api: ApiClient;
  principal: PrincipalConsola;
  salir: () => void;
}

export const ContextoConsola = createContext<Consola | null>(null);

export function useConsola(): Consola {
  const consola = useContext(ContextoConsola);
  if (!consola) throw new Error('useConsola se usa dentro de ContextoConsola');
  return consola;
}

export function esOperador(principal: PrincipalConsola): boolean {
  return principal.roles.includes('operador_plataforma');
}

/** La guarda la registra quien tiene algo que se perdería al salir; devuelve true si hay que avisar. */
export interface GuardaDeNavegacion {
  registrar(guarda: (() => boolean) | null): void;
}

export const ContextoGuarda = createContext<GuardaDeNavegacion>({ registrar: () => undefined });

export function useGuardaDeNavegacion(): GuardaDeNavegacion {
  return useContext(ContextoGuarda);
}
