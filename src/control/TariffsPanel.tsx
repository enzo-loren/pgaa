// #ai-dlc-gov
import { interfaceCopy } from '../format/interfaceCopy';
import { useState, type ReactNode } from 'react';
import { Alert, Button, Container, FormField, Header, Input } from '../ui/legacy-primitives';
import { ListSkeleton } from '../ui';
import type { TarifaModelo } from '../api/tipos';
import { useConsola } from '../app/contexto';

export function TariffsPanel({
  modelos,
  items,
  puedeEditar,
  onSaved,
}: {
  modelos: string[];
  items: TarifaModelo[] | null;
  puedeEditar: boolean;
  onSaved: () => void;
}): ReactNode {
  const { api } = useConsola();
  const [seleccionado, setModelo] = useState('');
  const modelo = modelos.includes(seleccionado) ? seleccionado : (modelos[0] ?? '');
  const [entrada, setEntrada] = useState('');
  const [salida, setSalida] = useState('');
  const [vigencia, setVigencia] = useState('');
  const [error, setError] = useState('');
  const versiones = items?.filter((tarifa) => tarifa.modelo_id === modelo) ?? [];
  const guardar = async (): Promise<void> => {
    const fecha = new Date(`${vigencia}Z`);
    if (
      !modelo ||
      !entrada.trim() ||
      !salida.trim() ||
      !Number.isFinite(Number(entrada)) ||
      Number(entrada) < 0 ||
      !Number.isFinite(Number(salida)) ||
      Number(salida) < 0 ||
      !Number.isFinite(fecha.getTime()) ||
      fecha <= new Date()
    ) {
      setError(interfaceCopy.tariffs.invalidRate);
      return;
    }
    const esperada = versiones[0]?.version_tarifa ?? 'sin_tarifa';
    try {
      await api.editarTarifaModelo(modelo, {
        vigente_desde: fecha.toISOString(),
        entrada_usd_1000: Number(entrada),
        salida_usd_1000: Number(salida),
        version_esperada: esperada,
      });
      setError('');
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : interfaceCopy.tariffs.saveFailed);
    }
  };
  return (
    <Container
      data-testid="tariffs-panel"
      header={<Header variant="h3">{interfaceCopy.tariffs.modelRates}</Header>}
    >
      {modelos.length ? (
        items === null ? (
          <ListSkeleton rows={2} label="Loading model rates..." />
        ) : items.length ? (
          <ul className="gov-control__list">
            {items.map((tarifa) => (
              <li key={`${tarifa.modelo_id}-${tarifa.version_tarifa}`} className="gov-control__list-item">
                <div className="gov-control__list-main">
                  <strong>{tarifa.modelo_id}</strong> · {tarifa.entrada_usd_1000} / {tarifa.salida_usd_1000}
                  {interfaceCopy.tariffs.usdPer1000TokensEffective}
                  {tarifa.vigente_desde} · {tarifa.version_tarifa}
                </div>
              </li>
            ))}
          </ul>
        ) : null
      ) : (
        <p className="small muted">{interfaceCopy.tariffs.noAllowedModelsAreAvailableForRate}</p>
      )}
      {puedeEditar && modelos.length ? (
        <div className="gov-control__tariff-section">
          {items?.length ? <div className="separator" /> : null}
          <Header variant="h3">{interfaceCopy.tariffs.scheduleARate}</Header>
          <div className="gov-control__tariff-form">
            <FormField label={interfaceCopy.tariffs.model}>
              <select
                aria-label={interfaceCopy.tariffs.model}
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
              >
                {modelos.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </FormField>
            <FormField label={interfaceCopy.tariffs.inputUsdPer1000Tokens}>
              <Input
                aria-label={interfaceCopy.tariffs.inputUsdPer1000Tokens}
                type="number"
                min="0"
                step="any"
                value={entrada}
                onChange={(e) => setEntrada(e.detail.value)}
              />
            </FormField>
            <FormField label={interfaceCopy.tariffs.outputUsdPer1000Tokens}>
              <Input
                aria-label={interfaceCopy.tariffs.outputUsdPer1000Tokens}
                type="number"
                min="0"
                step="any"
                value={salida}
                onChange={(e) => setSalida(e.detail.value)}
              />
            </FormField>
            <FormField label={interfaceCopy.tariffs.effectiveDateUtc}>
              <Input
                aria-label={interfaceCopy.tariffs.effectiveDateUtc}
                type="datetime-local"
                value={vigencia}
                onChange={(e) => setVigencia(e.detail.value)}
              />
            </FormField>
          </div>
          {error ? <Alert type="error">{error}</Alert> : null}
          <div className="gov-control__actions">
            <Button onClick={() => void guardar()}>{interfaceCopy.tariffs.saveFutureRate}</Button>
          </div>
          <p className="small muted gov-control__note">
            {interfaceCopy.tariffs.theRateAppliesToFutureRequestsHistory}
          </p>
        </div>
      ) : null}
    </Container>
  );
}
