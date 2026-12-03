import { ApiClient } from './api/client';
import { ContextoConsola, type Consola } from './app/contexto';
import { AppShell } from './components/AppShell';
import { mockFetch, resetDemo } from './mock/backend';

const config: Consola['config'] = {
  schema_version: '1',
  api_url: 'https://api.demo.invalid',
  gateway_url: 'https://gateway.demo.invalid',
  cognito: { dominio: 'https://auth.demo.invalid', client_id: 'demo-only', scopes: [] },
  grupos_roles: {},
};
const session = {
  getAccessToken: async () => 'mock-only',
  refresh: async () => 'mock-only',
};
const consola: Consola = {
  config,
  api: new ApiClient(config.api_url, session, () => undefined, mockFetch),
  principal: { nombre: 'Demo operator', roles: ['operador_plataforma', 'aprobador', 'auditor'] },
  salir: () => {
    resetDemo();
    window.location.hash = '#/catalog';
    window.location.reload();
  },
};
export function ConsoleApp() {
  return (
    <ContextoConsola.Provider value={consola}>
      <AppShell />
      <div role="note" style={{position:'fixed',bottom:12,right:16,zIndex:50,padding:'6px 12px',borderRadius:8,background:'#172554',color:'#fff',fontSize:12,boxShadow:'0 2px 8px #0003',pointerEvents:'none'}}>
        DEMO · Synthetic data
      </div>
    </ContextoConsola.Provider>
  );
}
