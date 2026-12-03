import { interfaceCopy } from '../format/interfaceCopy';
import { writeTimeZoneMode } from '../format/formato';
import { useEffect, useState } from 'react';
import { Drawer } from '../ui';
import { useTimeZoneMode } from '../ui/Timestamp';

const palettes = ['forest', 'violet', 'ocean'] as const;
const appearances = ['light', 'dark'] as const;
const storageKey = 'gov-console-appearance';
type Palette = (typeof palettes)[number];
type Appearance = (typeof appearances)[number];

function readPreferences(): { palette: Palette; appearance: Appearance } {
  try {
    const stored = localStorage.getItem(storageKey);
    const previous = stored
      ? undefined
      : JSON.parse(localStorage.getItem('agent-governance-mock-v3') ?? '{}');
    const saved = stored
      ? JSON.parse(stored)
      : { palette: previous?.workspace?.theme, appearance: previous?.workspace?.appearance };
    return {
      palette: palettes.find((palette) => palette === saved.palette) ?? 'forest',
      appearance: appearances.find((appearance) => appearance === saved.appearance) ?? 'light',
    };
  } catch {
    return { palette: 'forest', appearance: 'light' };
  }
}

export function WorkspacePreferences({
  panel,
  onClose,
}: {
  panel: 'settings' | 'help' | 'rules' | 'spending' | null;
  onClose: () => void;
}) {
  const [preferences, setPreferences] = useState(readPreferences);
  const timeZoneMode = useTimeZoneMode();
  useEffect(() => {
    document.documentElement.dataset.theme = preferences.palette;
    document.documentElement.dataset.appearance = preferences.appearance;
    try {
      localStorage.setItem(storageKey, JSON.stringify(preferences));
    } catch {
      // The current session can still use the selected appearance.
    }
  }, [preferences]);

  const title = {
    settings: interfaceCopy.shell.settings,
    help: interfaceCopy.preferences.helpTitle,
    rules: interfaceCopy.preferences.rulesTitle,
    spending: interfaceCopy.preferences.spendingTitle,
  };
  const capitalize = (value: string) => value[0].toUpperCase() + value.slice(1);
  return (
    <Drawer
      visible={panel !== null}
      eyebrow={panel === 'settings' ? 'WORKSPACE' : 'GUIDE'}
      title={panel ? title[panel] : undefined}
      onDismiss={onClose}
      closeAriaLabel={interfaceCopy.preferences.closeDetails}
      footer={
        <button type="button" className="btn primary" onClick={onClose}>
          Done
        </button>
      }
    >
      {panel === 'settings' ? (
        <div className="workspace-settings">
          <section>
            <h3>{interfaceCopy.preferences.timeZone}</h3>
            <div className="flex gap-2" role="group" aria-label={interfaceCopy.preferences.timeZone}>
              {(['utc', 'local'] as const).map((mode) => (
                <button
                  type="button"
                  key={mode}
                  className={`btn ${timeZoneMode === mode ? 'primary' : ''}`}
                  aria-pressed={timeZoneMode === mode}
                  data-testid={`preferences-tz-${mode}`}
                  onClick={() => writeTimeZoneMode(mode)}
                >
                  {mode === 'utc' ? interfaceCopy.preferences.utc : interfaceCopy.preferences.localTime}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3>{interfaceCopy.preferences.appearance}</h3>
            <h4>{interfaceCopy.preferences.colorPalette}</h4>
            <div className="theme-grid" role="group" aria-label={interfaceCopy.preferences.colorPalette}>
              {palettes.map((palette) => (
                <button
                  type="button"
                  key={palette}
                  className={`theme-option ${preferences.palette === palette ? 'active' : ''}`}
                  aria-pressed={preferences.palette === palette}
                  onClick={() => setPreferences({ ...preferences, palette })}
                >
                  <span className={`theme-swatch ${palette}`} aria-hidden="true" />
                  {capitalize(palette)}
                </button>
              ))}
            </div>
            <h4>{interfaceCopy.preferences.colorMode}</h4>
            <div className="flex gap-2" role="group" aria-label={interfaceCopy.preferences.colorMode}>
              {appearances.map((appearance) => (
                <button
                  type="button"
                  key={appearance}
                  className={`btn ${preferences.appearance === appearance ? 'primary' : ''}`}
                  aria-pressed={preferences.appearance === appearance}
                  onClick={() => setPreferences({ ...preferences, appearance })}
                >
                  {capitalize(appearance)}
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : panel === 'help' ? (
        <div className="detail-stack" data-testid="help-panel-guides">
          <p>{interfaceCopy.preferences.openCatalogToFindAnAgentActivity}</p>
          <section className="card card-pad">
            <h3 style={{ marginTop: 0 }}>1. Register &amp; connect an agent</h3>
            <p className="small muted">
              Add an agent or scan your AWS account in Catalog, copy the one-time token, and point your OpenAI
              SDK to the gateway URL.
            </p>
            <a className="text-link small" href="#/catalog" onClick={onClose}>
              Go to Catalog →
            </a>
          </section>
          <section className="card card-pad">
            <h3 style={{ marginTop: 0 }}>2. Manage rules &amp; human approvals</h3>
            <p className="small muted">
              Simulate policy presets before switching to Enforce, and review pending tool executions in the
              Approvals queue.
            </p>
            <a className="text-link small" href="#/approvals" onClick={onClose}>
              Go to Approvals →
            </a>
          </section>
          <section className="card card-pad">
            <h3 style={{ marginTop: 0 }}>3. Investigate decisions in Audit</h3>
            <p className="small muted">
              Search by Trace ID, inspect the determining Cedar rule or guardrail, and verify immutable S3
              evidence seals.
            </p>
            <a className="text-link small" href="#/audit" onClick={onClose}>
              Go to Audit →
            </a>
          </section>
        </div>
      ) : panel === 'rules' ? (
        <p>{interfaceCopy.preferences.rulesConfigureWhatEachAgentCanDo}</p>
      ) : panel === 'spending' ? (
        <p>{interfaceCopy.preferences.spendingReportsModelRequestCostsAndUsage}</p>
      ) : null}
    </Drawer>
  );
}
