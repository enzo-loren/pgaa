// #ai-dlc-gov
// Lectura de `config.json`, que el Installer escribe junto a los archivos de la consola (Step 13).
// No contiene secretos: URLs públicas, el id del cliente público del user pool y el mapeo de grupos a roles.
import { interfaceCopy } from '../format/interfaceCopy';
import type { RolConsola } from '../api/tipos';
import { ROLES_CONSOLA } from '../api/tipos';

export interface ConsoleConfig {
  schema_version: '1';
  /** URL base de la API de la consola ({api}, sin /v1). */
  api_url: string;
  /** URL base de la puerta ({gateway}) para el fragmento de conexión. */
  gateway_url: string;
  cognito: {
    /** Dominio del inicio de sesión administrado, con https://. */
    dominio: string;
    client_id: string;
    scopes: string[];
  };
  /** identidad.grupos de C5: grupo -> rol. La API decide; la consola lo usa solo para ocultar acciones (BR6.4). */
  grupos_roles: Record<string, string>;
  /** Solo la tasa del aviso de muestreo (BR9.1). Ausente o no numérica: sin aviso, sin error. */
  telemetria?: { tasa_muestreo_trazas: number };
}

export class ConfigError extends Error {}

function textoHttps(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || !valor.startsWith('https://')) {
    throw new ConfigError(interfaceCopy.configErrors.httpsRequired(campo));
  }
  return valor.replace(/\/+$/, '');
}

function texto(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw new ConfigError(interfaceCopy.configErrors.fieldRequired(campo));
  }
  return valor;
}

function gruposRoles(valor: unknown): Record<string, string> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    throw new ConfigError(interfaceCopy.configErrors.invalidRoleMap);
  }
  const salida: Record<string, string> = {};
  for (const [grupo, rol] of Object.entries(valor)) {
    if (typeof rol !== 'string') {
      throw new ConfigError(interfaceCopy.configErrors.invalidRole(grupo));
    }
    salida[grupo] = rol;
  }
  return salida;
}

/** La tasa del aviso solo se toma si es un número; cualquier otra cosa deja la consola sin aviso (BR9.1). */
function telemetriaDeConsola(valor: unknown): ConsoleConfig['telemetria'] {
  if (typeof valor !== 'object' || valor === null) return undefined;
  const tasa = (valor as Record<string, unknown>).tasa_muestreo_trazas;
  return typeof tasa === 'number' && Number.isFinite(tasa) ? { tasa_muestreo_trazas: tasa } : undefined;
}

/** Valida la forma de config.json; un campo que falta es un error del despliegue y se nombra. */
export function parseConfig(datos: unknown): ConsoleConfig {
  if (typeof datos !== 'object' || datos === null) {
    throw new ConfigError(interfaceCopy.configErrors.invalidObject);
  }
  const crudo = datos as Record<string, unknown>;
  if (crudo.schema_version !== '1') {
    throw new ConfigError(interfaceCopy.configErrors.invalidVersion);
  }
  const cognito = (crudo.cognito ?? {}) as Record<string, unknown>;
  const scopes = cognito.scopes;
  if (!Array.isArray(scopes) || !scopes.every((s) => typeof s === 'string')) {
    throw new ConfigError(interfaceCopy.configErrors.invalidScopes);
  }
  return {
    schema_version: '1',
    api_url: textoHttps(crudo.api_url, 'api_url'),
    gateway_url: textoHttps(crudo.gateway_url, 'gateway_url'),
    cognito: {
      dominio: textoHttps(cognito.dominio, 'cognito.dominio'),
      client_id: texto(cognito.client_id, 'cognito.client_id'),
      scopes: scopes as string[],
    },
    grupos_roles: gruposRoles(crudo.grupos_roles),
    telemetria: telemetriaDeConsola(crudo.telemetria),
  };
}

export async function loadConfig(fetcher: typeof fetch = fetch): Promise<ConsoleConfig> {
  let respuesta: Response;
  try {
    respuesta = await fetcher('/config.json', { cache: 'no-store' });
  } catch {
    throw new ConfigError(interfaceCopy.configErrors.unreadable);
  }
  if (!respuesta.ok) {
    throw new ConfigError(interfaceCopy.configErrors.httpError(respuesta.status));
  }
  let datos: unknown;
  try {
    datos = await respuesta.json();
  } catch {
    throw new ConfigError(interfaceCopy.configErrors.invalidJson);
  }
  return parseConfig(datos);
}

/** Roles de consola de un usuario: unión de los roles de sus grupos (BR6.2). */
export function rolesDeGrupos(grupos: string[], mapeo: Record<string, string>): RolConsola[] {
  const roles = new Set<RolConsola>();
  for (const grupo of grupos) {
    const rol = mapeo[grupo];
    if ((ROLES_CONSOLA as readonly string[]).includes(rol)) {
      roles.add(rol as RolConsola);
    }
  }
  return ROLES_CONSOLA.filter((rol) => roles.has(rol));
}
