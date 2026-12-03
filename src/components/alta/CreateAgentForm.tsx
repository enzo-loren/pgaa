// #ai-dlc-gov
// Formulario de alta (F2, BR3.2). Valida en la consola lo mismo que la API, pero decide la API. Bloquea el envío
// mientras espera la respuesta y conserva lo escrito ante un error o una sesión que vence (F6).
import { interfaceCopy } from '../../format/interfaceCopy';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Box as Box } from '../../ui/legacy-primitives';
import { Button as Button } from '../../ui/legacy-primitives';
import { Form as Form } from '../../ui/legacy-primitives';
import { FormField as FormField } from '../../ui/legacy-primitives';
import { Input as Input } from '../../ui/legacy-primitives';
import { Modal as Modal } from '../../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../../ui/legacy-primitives';
import { ApiError } from '../../api/client';
import type { AgenteAlta, AltaCreada, OpcionesAltaAgente } from '../../api/tipos';
import { SkeletonLine, SkeletonRegion } from '../../ui';

export const LARGOS = { nombre: 80, descripcion: 500, version: 40 } as const;
const CLAVE_BORRADOR = 'gov.borrador.alta';

type Campo = keyof typeof LARGOS;
type Valores = Record<Campo, string>;
type Errores = Partial<Record<Campo | 'responsable', string>>;

const VACIO: Valores = { nombre: '', descripcion: '', version: '' };

function leerBorrador(almacen: Storage): Valores {
  try {
    const datos = JSON.parse(almacen.getItem(CLAVE_BORRADOR) ?? 'null') as Partial<Valores> | null;
    if (!datos) return VACIO;
    return {
      nombre: String(datos.nombre ?? ''),
      descripcion: String(datos.descripcion ?? ''),
      version: String(datos.version ?? ''),
    };
  } catch {
    return VACIO;
  }
}

export function validar(valores: Valores, responsable = ''): Errores {
  const errores: Errores = {};
  const nombre = valores.nombre.trim();
  if (!nombre) errores.nombre = interfaceCopy.createAgentFormLabels.nameRequired;
  else if (nombre.length > LARGOS.nombre)
    errores.nombre = interfaceCopy.createAgentFormLabels.nameTooLong(LARGOS.nombre);
  if (valores.descripcion.trim().length > LARGOS.descripcion) {
    errores.descripcion = interfaceCopy.createAgentFormLabels.descriptionTooLong(LARGOS.descripcion);
  }
  if (valores.version.trim().length > LARGOS.version) {
    errores.version = interfaceCopy.createAgentFormLabels.versionTooLong(LARGOS.version);
  }
  if (responsable.trim().length > 200) errores.responsable = interfaceCopy.createAgentFormLabels.ownerTooLong;
  return errores;
}

function cuerpo(
  valores: Valores,
  ajustes: Omit<AgenteAlta, 'nombre' | 'descripcion' | 'version'>,
): AgenteAlta {
  const alta: AgenteAlta = { nombre: valores.nombre.trim() };
  if (valores.descripcion.trim()) alta.descripcion = valores.descripcion.trim();
  if (valores.version.trim()) alta.version = valores.version.trim();
  return { ...alta, ...ajustes };
}

export interface CreateAgentInitialData {
  nombre?: string;
  descripcion?: string;
  aws_resource_arn?: string;
  aws_origen_tipo?: string;
}

export interface CreateAgentFormProps {
  crear: (alta: AgenteAlta) => Promise<AltaCreada>;
  cargarOpciones: () => Promise<OpcionesAltaAgente>;
  onCreado: (alta: AltaCreada) => void;
  onCancelar: () => void;
  almacen?: Storage;
  initialData?: CreateAgentInitialData;
}

export function CreateAgentForm({
  crear,
  cargarOpciones,
  onCreado,
  onCancelar,
  almacen = window.sessionStorage,
  initialData,
}: CreateAgentFormProps): ReactNode {
  const [valores, setValores] = useState<Valores>(() => {
    if (initialData) {
      return {
        nombre: initialData.nombre ?? '',
        descripcion: initialData.descripcion ?? '',
        version: '',
      };
    }
    return leerBorrador(almacen);
  });
  const [opciones, setOpciones] = useState<OpcionesAltaAgente | null>(null);
  const [errorOpciones, setErrorOpciones] = useState<string | null>(null);
  const [responsable, setResponsable] = useState('');
  const [preset, setPreset] = useState<'1' | '2' | '3'>('1');
  const [modelos, setModelos] = useState<string[]>([]);
  const [estilo, setEstilo] = useState<'mensaje' | 'error_http'>('mensaje');
  const [guardrail, setGuardrail] = useState<'bloquear' | 'sombra'>('bloquear');
  const [tokenInvalido, setTokenInvalido] = useState<'rechazar' | 'degradar'>('degradar');
  const [clientes, setClientes] = useState('');
  const [usuariosHumanos, setUsuariosHumanos] = useState(true);
  const [errores, setErrores] = useState<Errores>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    void cargarOpciones()
      .then((respuesta) => {
        if (!vigente) return;
        setOpciones(respuesta);
        const defaults = respuesta.valores_por_defecto;
        setResponsable(defaults.responsable ?? '');
        setPreset(defaults.preset ?? '1');
        setModelos(defaults.modelos_permitidos ?? []);
        setEstilo(defaults.estilo_bloqueo ?? 'mensaje');
        setGuardrail(defaults.guardrail_en_descubrimiento ?? 'bloquear');
        setTokenInvalido(defaults.token_usuario_invalido ?? 'degradar');
        setClientes(defaults.clientes_usuario_aceptados?.join(', ') ?? '');
        setUsuariosHumanos(defaults.tiene_usuarios_humanos ?? true);
      })
      .catch((error: unknown) => {
        if (vigente)
          setErrorOpciones(
            error instanceof Error ? error.message : interfaceCopy.createAgentFormLabels.modelsLoadFailed,
          );
      });
    return () => {
      vigente = false;
    };
  }, [cargarOpciones]);

  const cambiar = (campo: Campo, valor: string): void => {
    const nuevos = { ...valores, [campo]: valor };
    setValores(nuevos);
    if (!initialData) almacen.setItem(CLAVE_BORRADOR, JSON.stringify(nuevos));
  };

  const enviar = async (evento?: FormEvent): Promise<void> => {
    evento?.preventDefault();
    if (enviando) return;
    const locales = validar(valores, responsable);
    setErrores(locales);
    setErrorGeneral(null);
    if (Object.keys(locales).length > 0) return;
    setEnviando(true);
    try {
      const creado = await crear(
        cuerpo(valores, {
          responsable: responsable.trim(),
          preset,
          modelos_permitidos: modelos,
          estilo_bloqueo: estilo,
          guardrail_en_descubrimiento: guardrail,
          token_usuario_invalido: tokenInvalido,
          clientes_usuario_aceptados: clientes
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          tiene_usuarios_humanos: usuariosHumanos,
          ...(initialData?.aws_resource_arn ? { aws_resource_arn: initialData.aws_resource_arn } : {}),
          ...(initialData?.aws_origen_tipo ? { aws_origen_tipo: initialData.aws_origen_tipo } : {}),
        }),
      );
      if (!initialData) almacen.removeItem(CLAVE_BORRADOR);
      onCreado(creado);
    } catch (error) {
      setEnviando(false);
      if (
        error instanceof ApiError &&
        error.campo &&
        (error.campo in LARGOS || error.campo === 'responsable')
      ) {
        setErrores({ [error.campo]: error.message });
      } else if (error instanceof ApiError && error.status === 409) {
        setErrorGeneral(interfaceCopy.createAgentFormLabels.duplicateName);
      } else if (error instanceof ApiError) {
        setErrorGeneral(error.message);
      } else {
        setErrorGeneral(interfaceCopy.createAgentFormLabels.createFailed);
      }
    }
  };

  return (
    <Modal
      visible
      header={interfaceCopy.createAgentFormLabels.createAnAgent}
      data-testid="create-agent-dialog"
      showCloseButton={false}
      onDismiss={() => {
        if (!enviando) onCancelar();
      }}
      footer={
        <SpaceBetween direction="horizontal" size="xs">
          <Button data-testid="create-agent-cancel-button" type="button" variant="link" onClick={onCancelar}>
            {interfaceCopy.createAgentFormLabels.cancel}
          </Button>
          <Button
            data-testid="create-agent-submit-button"
            type="submit"
            form="create-agent-form"
            variant="primary"
            loading={enviando}
            disabled={enviando || !opciones || opciones.items.length === 0 || !!errorOpciones}
          >
            {interfaceCopy.createAgentFormLabels.submit}
          </Button>
        </SpaceBetween>
      }
    >
      <Form
        id="create-agent-form"
        onSubmit={(evento) => void enviar(evento)}
        data-testid="create-agent-form"
        noValidate
      >
        <SpaceBetween size="m">
          <div role="alert">
            {errorGeneral ? (
              <Box color="text-status-error" fontWeight="bold">
                <span data-testid="create-agent-error">{errorGeneral}</span>
              </Box>
            ) : null}
          </div>
          <FormField
            label={interfaceCopy.createAgentFormLabels.name}
            description={interfaceCopy.createAgentFormLabels.uniqueAcrossThePlatform}
            errorText={errores.nombre}
          >
            <Input
              value={valores.nombre}
              autoFocus
              onChange={({ detail }) => cambiar('nombre', detail.value)}
              nativeInputAttributes={{
                'data-testid': 'create-agent-name-input',
                maxLength: LARGOS.nombre + 20,
              }}
            />
          </FormField>
          <FormField label={interfaceCopy.createAgentFormLabels.owner} errorText={errores.responsable}>
            <Input
              value={responsable}
              onChange={({ detail }) => setResponsable(detail.value)}
              nativeInputAttributes={{ 'data-testid': 'create-agent-owner-input', maxLength: 220 }}
            />
          </FormField>
          <FormField
            label={interfaceCopy.createAgentFormLabels.descriptionOptional}
            errorText={errores.descripcion}
          >
            <Input
              value={valores.descripcion}
              onChange={({ detail }) => cambiar('descripcion', detail.value)}
              nativeInputAttributes={{ 'data-testid': 'create-agent-description-input' }}
            />
          </FormField>
          <FormField label={interfaceCopy.createAgentFormLabels.versionOptional} errorText={errores.version}>
            <Input
              value={valores.version}
              onChange={({ detail }) => cambiar('version', detail.value)}
              nativeInputAttributes={{ 'data-testid': 'create-agent-version-input' }}
            />
          </FormField>
          <div style={{ minHeight: 28 }}>
            {errorOpciones ? (
              <div role="alert" data-testid="create-agent-options-error">
                {errorOpciones}
              </div>
            ) : !opciones ? (
              <SkeletonRegion
                testId="create-agent-options-loading"
                label={interfaceCopy.createAgentFormLabels.loadingModels}
              >
                <SkeletonLine size="lg" />
              </SkeletonRegion>
            ) : opciones.items.length === 0 ? (
              <div role="status">{interfaceCopy.createAgentFormLabels.noModels}</div>
            ) : null}
          </div>
          <details className="gov-agent-alta__advanced" data-testid="create-agent-settings">
            <summary>{interfaceCopy.createAgentFormLabels.additionalSettings}</summary>
            <div className="gov-agent-alta__advanced-fields">
              <FormField label={interfaceCopy.createAgentFormLabels.initialPolicy}>
                <select
                  className="gov-ui-input"
                  name="preset"
                  value={preset}
                  onChange={(e) => setPreset(e.target.value as '1' | '2' | '3')}
                >
                  <option value="1">{interfaceCopy.createAgentFormLabels.preset1}</option>
                  <option value="2">{interfaceCopy.createAgentFormLabels.preset2}</option>
                  <option value="3">{interfaceCopy.createAgentFormLabels.preset3}</option>
                </select>
              </FormField>
              <p>{interfaceCopy.createAgentFormLabels.budgetsCanBeConfiguredAfterTheAgent}</p>
              <fieldset className="gov-agent-alta__models">
                <legend>{interfaceCopy.createAgentFormLabels.allowedModels}</legend>
                {opciones?.items.map(({ id }) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      name="modelos_permitidos"
                      value={id}
                      checked={modelos.includes(id)}
                      onChange={(event) =>
                        setModelos((actuales) =>
                          event.target.checked ? [...actuales, id] : actuales.filter((x) => x !== id),
                        )
                      }
                    />
                    {id}
                  </label>
                ))}
              </fieldset>
              <FormField label={interfaceCopy.createAgentFormLabels.responseForBlockedTools}>
                <select
                  className="gov-ui-input"
                  name="estilo_bloqueo"
                  value={estilo}
                  onChange={(e) => setEstilo(e.target.value as 'mensaje' | 'error_http')}
                >
                  <option value="mensaje">{interfaceCopy.createAgentFormLabels.modelMessage}</option>
                  <option value="error_http">{interfaceCopy.createAgentFormLabels.httpError}</option>
                </select>
              </FormField>
              <FormField label={interfaceCopy.createAgentFormLabels.protectionInObserveMode}>
                <select
                  className="gov-ui-input"
                  name="guardrail_en_descubrimiento"
                  value={guardrail}
                  onChange={(e) => setGuardrail(e.target.value as 'bloquear' | 'sombra')}
                >
                  <option value="bloquear">{interfaceCopy.createAgentFormLabels.blockHarmfulContent}</option>
                  <option value="sombra">{interfaceCopy.createAgentFormLabels.observeOnly}</option>
                </select>
              </FormField>
              <FormField label={interfaceCopy.createAgentFormLabels.invalidUserToken}>
                <select
                  className="gov-ui-input"
                  name="token_usuario_invalido"
                  value={tokenInvalido}
                  onChange={(e) => setTokenInvalido(e.target.value as 'rechazar' | 'degradar')}
                >
                  <option value="rechazar">{interfaceCopy.createAgentFormLabels.rejectTheRequest}</option>
                  <option value="degradar">{interfaceCopy.createAgentFormLabels.continueAsTheAgent}</option>
                </select>
              </FormField>
              <FormField label={interfaceCopy.createAgentFormLabels.acceptedOidcClientIdsOptional}>
                <Input
                  nativeInputAttributes={{
                    name: 'clientes_usuario_aceptados',
                    'data-testid': 'create-agent-clients-input',
                    placeholder: 'Comma-separated IDs',
                    value: clientes,
                    onChange: (event) => setClientes(event.currentTarget.value),
                  }}
                />
              </FormField>
              <label className="gov-agent-alta__checkbox">
                <input
                  type="checkbox"
                  name="tiene_usuarios_humanos"
                  checked={usuariosHumanos}
                  onChange={(event) => setUsuariosHumanos(event.target.checked)}
                />
                {interfaceCopy.createAgentFormLabels.servesUsers}
              </label>
            </div>
          </details>
        </SpaceBetween>
      </Form>
    </Modal>
  );
}
