// #ai-dlc-gov
import { interfaceCopy } from '../format/interfaceCopy';
import { workspaceLabels } from '../format/english';
import { carryAgentScope } from '../app/agentScope';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { WorkspaceIcon } from '../ui';
import { ContextoGuarda, type GuardaDeNavegacion, useConsola } from '../app/contexto';
import { LeaveConfirmModal } from './alta/LeaveConfirmModal';
import { WorkspacePreferences } from './WorkspacePreferences';
import { canonicalWorkspaceHash, workspaceRoute, WORKSPACE_LINKS } from '../app/workspaceRoute';
import { TraceSamplingNotice } from './TraceSamplingNotice';
import { OverviewPage } from './OverviewPage';
import { AgentsPage } from './AgentsPage';
import { ModelsCatalogPage } from './ModelsCatalogPage';
import { LiveFlowPage } from './LiveFlowPage';
import { ControlWorkspacePage } from '../control/ControlWorkspacePage';
import { AgentSheet } from './alta/AgentSheet';
import { ToolsCatalogPage } from './ToolsCatalogPage';
import { AuditPage } from '../audit/AuditPage';
import { ApprovalsPage } from '../approvals/ApprovalsPage';

export function AppShell(): ReactNode {
  const { api, principal, salir, config } = useConsola();
  const [hash, setHash] = useState(() => canonicalWorkspaceHash(window.location.hash));
  const [navOpen, setNavOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const [panel, setPanel] = useState<'settings' | 'help' | 'rules' | 'spending' | null>(null);
  const [referencePending, setReferencePending] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [activeAgentName, setActiveAgentName] = useState<string | null>(null);
  const referenceHash = useRef(canonicalWorkspaceHash(window.location.hash));
  const guardaActual = useRef<(() => boolean) | null>(null);

  useEffect(() => {
    const onApprovalsUpdated = (event: Event): void => {
      const count = (event as CustomEvent<{ pendingCount?: number }>).detail?.pendingCount;
      if (typeof count === 'number') setPendingApprovals(count);
    };
    window.addEventListener('gov:approvals-updated', onApprovalsUpdated);
    return () => window.removeEventListener('gov:approvals-updated', onApprovalsUpdated);
  }, []);

  useEffect(() => {
    if (!navOpen) return undefined;
    const sidebar = sidebarRef.current;
    if (!sidebar) return undefined;
    const focusables = sidebar.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusables[0]?.focus();
    const trapFocus = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setNavOpen(false);
        menuButton.current?.focus();
        return;
      }
      if (event.key !== 'Tab' || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', trapFocus);
    return () => window.removeEventListener('keydown', trapFocus);
  }, [navOpen]);

  useEffect(() => {
    if (typeof api?.listarAprobaciones !== 'function') return undefined;
    let activo = true;
    void api
      .listarAprobaciones('PENDIENTE', 50)
      .then((res) => {
        if (activo) setPendingApprovals(res.items.length);
      })
      .catch(() => {
        // Keep silent if approvals endpoint is unavailable for this role.
      });
    return () => {
      activo = false;
    };
  }, [api, hash]);

  const guarda = useMemo<GuardaDeNavegacion>(
    () => ({
      registrar: (nueva) => {
        guardaActual.current = nueva;
      },
    }),
    [],
  );

  useEffect(() => {
    const interceptarEnlace = (evento: MouseEvent): void => {
      if (
        evento.defaultPrevented ||
        evento.button !== 0 ||
        evento.metaKey ||
        evento.ctrlKey ||
        evento.shiftKey ||
        evento.altKey
      )
        return;
      const enlace = evento.target instanceof Element ? evento.target.closest('a[href^="#/"]') : null;
      if (!enlace || !document.getElementById('app')?.contains(enlace)) return;
      const href = enlace.getAttribute('href');
      if (!href) return;
      const destino = carryAgentScope(canonicalWorkspaceHash(href), window.location.hash);
      if (destino === window.location.hash) {
        if (destino !== href) evento.preventDefault();
        return;
      }
      if (guardaActual.current?.()) {
        evento.preventDefault();
        evento.stopPropagation();
        setReferencePending(destino);
      } else if (destino !== href) {
        evento.preventDefault();
        window.location.hash = destino;
      }
    };
    document.addEventListener('click', interceptarEnlace, true);
    return () => document.removeEventListener('click', interceptarEnlace, true);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const raw = window.location.hash;
      const destination = canonicalWorkspaceHash(raw);
      if (destination !== referenceHash.current && guardaActual.current?.()) {
        setReferencePending(destination);
        window.history.replaceState(null, '', referenceHash.current || '#/catalog');
        return;
      }
      if (destination !== raw) window.history.replaceState(window.history.state, '', destination);
      referenceHash.current = destination;
      setHash(destination);
      setNavOpen(false);
      setAccountMenuOpen(false);
      setPanel(null);
    };
    const initial = canonicalWorkspaceHash(window.location.hash);
    if (initial !== window.location.hash) window.history.replaceState(window.history.state, '', initial);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const route = workspaceRoute(hash);
  const view = route.view;
  const agentNameForCrumb = view === 'agent' ? activeAgentName : null;
  const content = (
    <>
      {view === 'overview' ? <OverviewPage /> : null}
      {view === 'catalog' ? (
        <AgentsPage
          referencia
          onAbrirAgente={(agentId) => {
            window.location.hash = `#/agent/${encodeURIComponent(agentId)}`;
          }}
        />
      ) : null}
      {view === 'models' ? <ModelsCatalogPage key={hash} /> : null}
      {view === 'activity' ? <LiveFlowPage referencia /> : null}
      {view === 'spending' ? <ControlWorkspacePage key={hash} area="spending" /> : null}
      {view === 'rules' ? <ControlWorkspacePage key={hash} area="rules" /> : null}
      {view === 'approvals' ? <ApprovalsPage key={hash} /> : null}
      {view === 'audit' ? (
        <AuditPage key={hash} initialAgentId={route.agentId} initialTraceId={route.traceId} />
      ) : null}
      {view === 'tools' ? <ToolsCatalogPage key={hash} /> : null}
      {view === 'agent' ? (
        <AgentSheet
          key={hash}
          agentId={route.agentId}
          initialSection={route.section}
          gatewayUrl={config.gateway_url}
          referencia
          onAgentLoaded={(name) => setActiveAgentName(name)}
          onCerrar={() => {
            window.location.hash = '#/catalog';
          }}
        />
      ) : null}
      {view === 'unavailable' ? (
        <section className="page-heading">
          <h1>{interfaceCopy.shell.comingSoon}</h1>
          <p>{interfaceCopy.shell.thisFunctionIsNotAvailableYet}</p>
        </section>
      ) : null}
    </>
  );
  const etiquetaRol = principal.roles.includes('operador_plataforma')
    ? interfaceCopy.shell.operator
    : principal.roles.includes('aprobador')
      ? interfaceCopy.shell.approver
      : interfaceCopy.shell.auditor;

  return (
    <ContextoGuarda.Provider value={guarda}>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        {interfaceCopy.shell.skipToContent}
      </a>
      <div id="app" data-testid="reference-app">
        <div
          className={`app-shell ${navOpen ? 'nav-open' : ''}`}
          data-testid="app-shell"
          onKeyDown={(event) => {
            if (!navOpen || event.key !== 'Escape') return;
            setNavOpen(false);
            menuButton.current?.focus();
          }}
        >
          <aside
            ref={sidebarRef}
            className="sidebar"
            id="sidebar"
            aria-label={interfaceCopy.shell.primaryNavigation}
          >
            <a
              className="sidebar-brand"
              href="#/home"
              aria-label={interfaceCopy.shell.morrisOpazoAgentGovernanceHome}
            >
              <img
                className="brand-wordmark"
                src={`${import.meta.env.BASE_URL}governance-wordmark.png`}
                alt={interfaceCopy.shell.morrisOpazo}
                width="531"
                height="77"
              />
              <span className="brand-product-name">{interfaceCopy.shell.agentGovernance}</span>
            </a>
            <nav className="nav-section" aria-label={interfaceCopy.shell.workspace}>
              <div className="nav-group-label">WORKSPACE</div>
              {WORKSPACE_LINKS.map(({ id, label, testId }) => (
                <a
                  href={`#/${id}`}
                  key={id}
                  className="nav-link"
                  data-testid={testId}
                  aria-current={'nav' in route && route.nav === id ? 'page' : undefined}
                  onClick={() => setNavOpen(false)}
                >
                  <span className="nav-icon">
                    <WorkspaceIcon name={id} />
                  </span>
                  <span>{label}</span>
                  {id === 'approvals' && pendingApprovals > 0 ? (
                    <span className="nav-badge" data-testid="nav-approvals-badge">
                      {pendingApprovals}
                    </span>
                  ) : null}
                </a>
              ))}
            </nav>
            <div className="sidebar-end">
              <div className="sidebar-divider" />
              <button
                type="button"
                className="nav-link"
                data-action="open-settings"
                aria-haspopup="dialog"
                onClick={() => {
                  setNavOpen(false);
                  setAccountMenuOpen(false);
                  setPanel('settings');
                }}
              >
                <span className="nav-icon">
                  <WorkspaceIcon name="settings" />
                </span>
                {interfaceCopy.shell.settings}
              </button>
            </div>
          </aside>
          {navOpen ? (
            <button
              className="nav-backdrop"
              onClick={() => setNavOpen(false)}
              aria-label={interfaceCopy.shell.closeNavigation}
            />
          ) : null}
          <div className="main-area">
            <header className="topbar">
              <button
                type="button"
                ref={menuButton}
                className="icon-btn menu-btn"
                aria-controls="sidebar"
                aria-expanded={navOpen}
                aria-label={interfaceCopy.shell.openMenu}
                onClick={() => setNavOpen((open) => !open)}
              >
                <WorkspaceIcon name="menu" />
              </button>
              <a href="#/home" className="mobile-brand" aria-label={interfaceCopy.shell.agentGovernanceHome}>
                <img src={`${import.meta.env.BASE_URL}governance-mark.png`} width="29" height="29" alt="" />
              </a>
              <span className="crumb">
                {interfaceCopy.shell.breadcrumbPrefix}
                {agentNameForCrumb ? (
                  <>
                    <a className="text-link" href="#/catalog">
                      {workspaceLabels.catalog}
                    </a>
                    {' / '}
                    <strong>{agentNameForCrumb}</strong>
                  </>
                ) : (
                  <strong>{route.label}</strong>
                )}
              </span>
              <div className="topbar-right">
                <div className="reference-session-menu-anchor">
                  <button
                    type="button"
                    className="role-indicator reference-session-trigger"
                    aria-label={interfaceCopy.shell.currentRole(etiquetaRol)}
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="true"
                    onClick={() => setAccountMenuOpen((open) => !open)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') setAccountMenuOpen(false);
                    }}
                  >
                    {etiquetaRol}
                  </button>
                  {accountMenuOpen ? (
                    <div className="reference-user-menu" data-testid="user-menu">
                      <span className="reference-user-name" data-testid="user-name">
                        {principal.nombre}
                      </span>
                      <button className="btn tiny" data-testid="logout-button" onClick={salir}>
                        {interfaceCopy.shell.signOut}
                      </button>
                    </div>
                  ) : null}
                </div>
                <div id="reference-notice-root">
                  <TraceSamplingNotice tasa={config.telemetria?.tasa_muestreo_trazas} />
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={interfaceCopy.shell.help}
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setPanel('help');
                  }}
                >
                  <WorkspaceIcon name="help" />
                </button>
              </div>
            </header>
            <main
              id="main"
              tabIndex={-1}
              className="page-content"
              onClick={(event) => {
                const target =
                  event.target instanceof Element
                    ? event.target.closest('[data-action="open-explainer"]')
                    : null;
                const topic = target?.getAttribute('data-topic');
                if (topic === 'rules' || topic === 'spending') {
                  setAccountMenuOpen(false);
                  setPanel(topic);
                }
              }}
            >
              <div id="reference-react-root">{content}</div>
            </main>
          </div>
        </div>
      </div>
      <WorkspacePreferences panel={panel} onClose={() => setPanel(null)} />
      <LeaveConfirmModal
        visible={referencePending !== null}
        onQuedarse={() => setReferencePending(null)}
        onSalir={() => {
          const destino = referencePending;
          setReferencePending(null);
          guardaActual.current = null;
          if (destino) window.location.hash = destino;
        }}
      />
    </ContextoGuarda.Provider>
  );
}
