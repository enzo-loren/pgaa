// #ai-dlc-gov
import { interfaceCopy } from '../format/interfaceCopy';
import { limitActions, limitPeriods, limitTypes } from '../format/english';
import { useState, type ReactNode } from 'react';
import { Alert, Button, Container, FormField, Header, Input, Modal } from '../ui/legacy-primitives';
import type { LimiteAgente } from '../api/tipos';
import { useConsola } from '../app/contexto';

export function LimitsPanel({
  agentId,
  items,
  puedeEditar,
  onSaved,
}: {
  agentId: string;
  items: LimiteAgente[] | null;
  puedeEditar: boolean;
  onSaved: () => void;
}): ReactNode {
  const { api } = useConsola();
  const [open, setOpen] = useState(false);
  const [tipo, setTipo] = useState<LimiteAgente['tipo']>('solicitudes');
  const [periodo, setPeriodo] = useState<LimiteAgente['periodo']>('minuto');
  const [valor, setValor] = useState('');
  const [accion, setAccion] = useState<LimiteAgente['accion']>('bloqueo');
  const [error, setError] = useState('');
  const [editando, setEditando] = useState(false);
  const abrir = (limite?: LimiteAgente) => {
    setTipo(limite?.tipo ?? 'solicitudes');
    setPeriodo(limite?.periodo ?? 'minuto');
    setValor(limite ? String(limite.valor) : '');
    setAccion(limite?.accion ?? 'bloqueo');
    setError('');
    setEditando(Boolean(limite));
    setOpen(true);
  };
  const guardar = async (): Promise<void> => {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero <= 0 || (tipo !== 'presupuesto' && !Number.isInteger(numero))) {
      setError(interfaceCopy.limits.invalidValue);
      return;
    }
    try {
      await api.fijarLimite(agentId, { tipo, periodo, valor: numero, accion });
      setOpen(false);
      setValor('');
      setError('');
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : interfaceCopy.limits.saveFailed);
    }
  };
  return (
    <Container
      data-testid="limits-panel"
      header={
        <Header
          variant="h3"
          actions={
            puedeEditar ? (
              <Button data-testid="add-limit" onClick={() => abrir()}>
                {interfaceCopy.limits.addLimit}
              </Button>
            ) : undefined
          }
        >
          {interfaceCopy.limits.usageLimits}
        </Header>
      }
    >
      {!items?.length ? (
        <p className="small muted">{interfaceCopy.limits.noLimitConfigured}</p>
      ) : (
        <ul className="gov-control__list">
          {items.map((item) => (
            <li key={`${item.tipo}-${item.periodo}-${item.user_id ?? ''}`} className="gov-control__list-item">
              <div className="gov-control__list-main">
                <strong>{limitTypes[item.tipo]}</strong> · {limitPeriods[item.periodo]}:{' '}
                {item.consumo_actual === 'no_disponible' ? (
                  <span className="muted">{interfaceCopy.limits.usageUncertain}</span>
                ) : (
                  <span>
                    {item.consumo_actual ?? 0}
                    {interfaceCopy.limits.of}
                    {item.valor}
                  </span>
                )}{' '}
                · <span className="pill mini pill-outlined">{limitActions[item.accion]}</span>
                <div className="micro muted" style={{ marginTop: 4 }}>
                  {limitActions[item.accion]} above{' '}
                  {item.tipo === 'presupuesto' ? `$${item.valor}` : item.valor}{' '}
                  {limitTypes[item.tipo].toLowerCase()} per {limitPeriods[item.periodo].toLowerCase()}
                </div>
              </div>
              {puedeEditar && item.tipo === 'presupuesto' && item.periodo === 'dia' && !item.user_id ? (
                <Button onClick={() => abrir(item)}>{interfaceCopy.limits.changeDailyBudget}</Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {items?.some((item) => item.consumo_actual === 'no_disponible') ? (
        <Alert type="warning" announce={false}>
          {interfaceCopy.limits.usageIsUncertainAndIsNotShown}
        </Alert>
      ) : null}
      <p className="small muted gov-control__note">{interfaceCopy.limits.savingALimitDoesNotResetUsage}</p>
      <Modal
        visible={open}
        header={editando ? interfaceCopy.limits.changeDailyBudget : interfaceCopy.limits.addLimit}
        onDismiss={() => setOpen(false)}
        footer={
          <div className="gov-control__actions">
            <Button onClick={() => setOpen(false)}>{interfaceCopy.limits.cancel}</Button>
            <Button variant="primary" onClick={() => void guardar()}>
              {interfaceCopy.limits.saveLimit}
            </Button>
          </div>
        }
      >
        {open ? (
          <>
            <FormField label={interfaceCopy.limits.limitType}>
              <select
                aria-label={interfaceCopy.limits.limitType}
                disabled={editando}
                value={tipo}
                onChange={(e) => setTipo(e.target.value as LimiteAgente['tipo'])}
              >
                <option value="solicitudes">{limitTypes.solicitudes}</option>
                <option value="tokens">{limitTypes.tokens}</option>
                <option value="presupuesto">{limitTypes.presupuesto}</option>
              </select>
            </FormField>
            <FormField label={interfaceCopy.limits.period}>
              <select
                aria-label={interfaceCopy.limits.period}
                disabled={editando}
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value as LimiteAgente['periodo'])}
              >
                <option value="minuto">{limitPeriods.minuto}</option>
                <option value="dia">
                  {limitPeriods.dia}
                  {interfaceCopy.limits.utc}
                </option>
                <option value="mes">
                  {limitPeriods.mes}
                  {interfaceCopy.limits.utc}
                </option>
              </select>
            </FormField>
            <FormField label={interfaceCopy.limits.limitValue}>
              <Input
                aria-label={interfaceCopy.limits.limitValue}
                type="number"
                min="0"
                value={valor}
                onChange={(e) => setValor(e.detail.value)}
              />
            </FormField>
            <FormField label={interfaceCopy.limits.actionWhenExceeded}>
              <select
                aria-label={interfaceCopy.limits.actionWhenExceeded}
                value={accion}
                onChange={(e) => setAccion(e.target.value as LimiteAgente['accion'])}
              >
                <option value="bloqueo">{limitActions.bloqueo}</option>
                <option value="throttle">{limitActions.throttle}</option>
                <option value="solo_alerta">{limitActions.solo_alerta}</option>
              </select>
            </FormField>
            {error ? <Alert type="error">{error}</Alert> : null}
          </>
        ) : null}
      </Modal>
    </Container>
  );
}
