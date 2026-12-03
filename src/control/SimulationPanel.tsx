// #ai-dlc-gov
// Visual Policy Preset selector with inline impact simulation and explicit confirmation.
import { useState, type ReactNode } from 'react';
import { ApiError } from '../api/client';
import type { Agente, ResultadoSimulacionPreset } from '../api/tipos';
import { useConsola } from '../app/contexto';
import { interfaceCopy } from '../format/interfaceCopy';
import { Alert, Button, Container, Header } from '../ui/legacy-primitives';

interface PolicyPresetInfo {
  id: '1' | '2' | '3';
  name: string;
  subtitle: string;
  summary: string;
}

const POLICY_PRESETS: readonly PolicyPresetInfo[] = [
  {
    id: '1',
    name: 'Safe start',
    subtitle: 'Allow approved read and write actions.',
    summary: 'Approved read and write tools can proceed while critical or unclassified tools are blocked.',
  },
  {
    id: '2',
    name: 'Role-based',
    subtitle: 'Require user roles and critical-action review.',
    summary: 'Write actions require verified user roles and critical tools require second-person approval.',
  },
  {
    id: '3',
    name: 'Strict',
    subtitle: 'Deny unless a rule explicitly permits the action.',
    summary: 'Default deny with explicitly configured permissions for each action.',
  },
];

function CheckCircleIcon(): ReactNode {
  return (
    <svg
      className="icon"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.2 2.3 2.3 4.7-5" />
    </svg>
  );
}

export function SimulationPanel({
  agentId,
  agente,
  puedeEditar,
  onApplied,
}: {
  agentId: string;
  agente: Agente;
  puedeEditar: boolean;
  onApplied: () => void;
}): ReactNode {
  const { api } = useConsola();
  const [candidato, setCandidato] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoSimulacionPreset | null>(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [riskConfirmed, setRiskConfirmed] = useState(false);

  const activePreset = POLICY_PRESETS.find((p) => p.id === agente.preset) ?? POLICY_PRESETS[0];
  const selectedId = candidato ?? agente.preset;
  const selectedPreset = POLICY_PRESETS.find((p) => p.id === selectedId) ?? activePreset;
  const isPreviewing = puedeEditar && candidato !== null && candidato !== agente.preset;

  const elegirPreset = (presetId: string): void => {
    if (!puedeEditar || enviando) return;
    setError('');
    setResultado(null);
    setRiskConfirmed(false);
    setCandidato(presetId === agente.preset ? null : presetId);
  };

  const cancelarPreview = (): void => {
    setCandidato(null);
    setResultado(null);
    setRiskConfirmed(false);
    setError('');
  };

  const calcular = async (): Promise<void> => {
    if (!candidato || enviando) return;
    setError('');
    setResultado(null);
    setRiskConfirmed(false);
    setEnviando(true);
    try {
      setResultado(await api.simularPreset(agentId, candidato));
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? interfaceCopy.simulation.rulesChanged
          : cause instanceof Error
            ? cause.message
            : interfaceCopy.simulation.calculationFailed,
      );
    } finally {
      setEnviando(false);
    }
  };

  const aplicar = async (): Promise<void> => {
    if (!resultado || enviando) return;
    setError('');
    setEnviando(true);
    try {
      await api.editarAgente(
        agentId,
        { preset: resultado.preset_candidato },
        { ifMatch: resultado.version_config, expectedRulesVersion: resultado.version_reglas },
      );
      setCandidato(null);
      setResultado(null);
      onApplied();
    } catch (cause) {
      setResultado(null);
      setError(
        cause instanceof ApiError && cause.status === 409
          ? interfaceCopy.simulation.staleResult
          : interfaceCopy.simulation.unconfirmed,
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Container
      data-testid="simulation-panel"
      header={
        <Header
          variant="h3"
          description={
            puedeEditar
              ? 'Select a preset to preview its impact on recorded requests before applying.'
              : `${interfaceCopy.simulation.currentPreset}${agente.preset}.`
          }
        >
          Policy preset
        </Header>
      }
    >
      <div className="policy-grid" role="group" aria-label="Policy presets">
        {POLICY_PRESETS.map((preset) => {
          const isActive = agente.preset === preset.id;
          const isSelected = selectedId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              id={`policy-preset-${agentId}-${preset.id}`}
              data-testid={`policy-preset-${preset.id}`}
              className={`policy-card ${isSelected ? 'selected' : ''} ${isActive ? 'active' : ''}`}
              aria-pressed={isSelected}
              disabled={!puedeEditar}
              onClick={() => elegirPreset(preset.id)}
            >
              <span className="policy-num">PRESET {preset.id}</span>
              {isActive ? <span className="policy-active-label">Active</span> : null}
              {isSelected ? (
                <span className="chosen">
                  <CheckCircleIcon />
                </span>
              ) : null}
              <h3>{preset.name}</h3>
              <p>{preset.subtitle}</p>
            </button>
          );
        })}
      </div>

      {selectedId === '2' && (agente.conexiones?.C.con_usuario_valido ?? 0) === 0 ? (
        <Alert type="warning" data-testid="preset2-no-c-warning">
          Connection C (user identity) is not connected. Preset 2 will deny all write tools until Connection C
          is enabled.
        </Alert>
      ) : null}

      {isPreviewing ? (
        <section
          className="policy-preview gov-preset-preview"
          aria-live="polite"
          data-testid="preset-preview"
        >
          <div className="gov-preset-preview__top">
            <div className="policy-preview-info">
              <strong>
                Previewing {selectedPreset.name} (Preset {selectedPreset.id})
              </strong>
              <p>
                {selectedPreset.summary} Current policy: {activePreset.name} (Preset {activePreset.id}). No
                changes have been applied.
              </p>
            </div>
            <div className="policy-preview-actions">
              <Button disabled={enviando} onClick={cancelarPreview}>
                Cancel preview
              </Button>
              <Button
                variant={resultado ? 'normal' : 'primary'}
                loading={enviando}
                data-testid="run-simulation-button"
                onClick={() => void calcular()}
              >
                {interfaceCopy.simulation.runSimulation}
              </Button>
            </div>
          </div>

          {error ? <Alert type="error">{error}</Alert> : null}

          {resultado ? (
            <div className="gov-preset-result" data-testid="simulation-result">
              <div className="gov-preset-result__metrics">
                <div className="detail-metric">
                  <strong>{resultado.evaluadas}</strong>
                  <span>Evaluated</span>
                </div>
                <div className="detail-metric">
                  <strong>{resultado.cambiadas}</strong>
                  <span>Decisions changed</span>
                </div>
                <div className="detail-metric">
                  <strong>{resultado.omitidas}</strong>
                  <span>Omitted</span>
                </div>
              </div>

              <p className="micro muted gov-preset-result__meta">
                {interfaceCopy.simulation.window}
                {resultado.inicio_utc}
                {interfaceCopy.simulation.to}
                {resultado.fin_utc} · {interfaceCopy.simulation.versionsConfiguration}
                {resultado.version_config}
                {interfaceCopy.simulation.rules}
                {resultado.version_reglas}
              </p>

              {resultado.omitidas ? (
                <Alert type="warning" announce={false}>
                  {resultado.omitidas}
                  {interfaceCopy.simulation.contextsOmittedIncompleteContext}{' '}
                  {resultado.completa ? '' : interfaceCopy.simulation.incomplete}
                </Alert>
              ) : null}

              {resultado.inicio_utc && resultado.fin_utc && resultado.inicio_utc === resultado.fin_utc ? (
                <Alert type="warning" announce={false} data-testid="simulation-zero-window-warning">
                  Simulation window has 0 seconds duration ({resultado.inicio_utc} to {resultado.fin_utc}).
                  Not enough recorded traffic in this window to validate policy impact.
                </Alert>
              ) : null}

              {resultado.muestra?.length ? (
                <ul className="gov-control__list">
                  {resultado.muestra.map((fila, i) => (
                    <li
                      key={`${String(fila.registro_id ?? 'muestra')}-${i}`}
                      className="gov-control__list-item"
                    >
                      <span className="mono small">
                        {String(fila.registro_id ?? interfaceCopy.simulation.record)}
                      </span>
                      <span className="small muted">{interfaceCopy.simulation.decisionChanged}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {(() => {
                const missingConnectionC =
                  resultado.preset_candidato === '2' &&
                  agente.conexiones !== undefined &&
                  (agente.conexiones.C?.con_usuario_valido ?? 0) === 0;
                const incompleteCoverage = !resultado.completa || resultado.omitidas > 0;
                const zeroDurationWindow = Boolean(
                  resultado.inicio_utc && resultado.fin_utc && resultado.inicio_utc === resultado.fin_utc,
                );
                const hasRiskGuard = missingConnectionC || incompleteCoverage || zeroDurationWindow;
                return (
                  <>
                    {hasRiskGuard ? (
                      <div className="simulation-risk-box" data-testid="simulation-risk-guard">
                        <p className="small" style={{ margin: 0 }}>
                          Applying Preset {resultado.preset_candidato} now carries operational risk due to
                          incomplete simulation coverage or missing Connection C.
                        </p>
                        <label>
                          <input
                            type="checkbox"
                            data-testid="simulation-risk-confirm"
                            checked={riskConfirmed}
                            onChange={(e) => setRiskConfirmed(e.target.checked)}
                          />
                          <span>
                            I understand the simulation warnings and want to apply Preset{' '}
                            {resultado.preset_candidato} anyway.
                          </span>
                        </label>
                      </div>
                    ) : null}
                    <div className="gov-control__actions">
                      <Button
                        variant={hasRiskGuard ? 'normal' : 'primary'}
                        loading={enviando}
                        disabled={hasRiskGuard && !riskConfirmed}
                        onClick={() => void aplicar()}
                      >
                        {interfaceCopy.simulation.applyPreset}
                        {resultado.preset_candidato}
                      </Button>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : null}
        </section>
      ) : null}
    </Container>
  );
}
