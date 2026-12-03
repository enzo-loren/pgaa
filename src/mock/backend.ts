// Standalone demo transport: all requests are handled in memory; never calls fetch.
import type { Agente, ToolAgente, LiveFlowEvent, AprobacionSolicitud, Credencial, LimiteAgente, VersionReglasAgente } from '../api/tipos';

const iso = (minutes = 0) => new Date(Date.now() + minutes * 60000).toISOString();
const modelIds = ['claude-sonnet-demo', 'gpt-4o-mini-demo', 'nova-pro-demo'];
const names = ['Customer Support', 'Order Assistant', 'Finance Analyst', 'Knowledge Search', 'IT Operations', 'Document Reviewer'];
const owners = ['Customer Experience', 'Commerce', 'Finance', 'Knowledge', 'Technology', 'Compliance'];
let agents: Agente[] = [];
let tools: Record<string, ToolAgente[]> = {};
let credentials: Record<string, Credencial[]> = {};
let limits: Record<string, LimiteAgente[]> = {};
let rules: Record<string, VersionReglasAgente[]> = {};
let approvals: AprobacionSolicitud[] = [];
let events: LiveFlowEvent[] = [];
let history: Record<string, Record<string, unknown>[]> = {};
let tariffs: Record<string, Record<string, unknown>[]> = {};
let sequence = 100;
const nextId = (prefix: string) => prefix + '-' + (++sequence);
const evidence = { estado_copia: 'copiado', objeto_s3: 'demo/evidence.json', objeto_s3_version_id: 'mock-v1', retencion_hasta: iso(525600) };
const page = <T,>(items: T[]) => ({ items, total: items.length, next_cursor: null });
const schema = { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'integer' } }, required: ['query'] };

function makeTools(id: string): ToolAgente[] {
  return ['search_records', 'update_record', 'delete_record'].map((nombre,i) => ({
    agent_id: id, tool_id: id+'-tool-'+(i+1), nombre,
    clase: i===0?'lectura':i===1?'escritura':'destructiva_o_critica',
    clase_origen:'regla_nombre', clase_confirmada:i!==2, estado_aprobacion:i===2?'pendiente_revision':'aprobada',
    supervision:i===2?'requiere_aprobacion':i===1?'notificar':'autonoma', centralizada:i!==2,
    version_esquema:'mock-schema-v1', esquema_cambiado:i===2, esquema:schema,
    versiones:[{schema_version_id:'mock-schema-v1',hash:'mock-hash',detectada_en:iso(-1440),esquema:schema}],
    descubierta_en:iso(-1440), ultimo_uso:iso(-15),
  }));
}
function makeVersion(a: Agente, numero=1, payload: Record<string, any>={}): VersionReglasAgente {
  return {policy_set_version_id:a.agent_id+':rules:'+numero,numero,preset_id:a.preset,
    texto:'permit(principal, action, resource);',texto_personalizado:payload.texto_cedar??'',
    reglas_visuales:payload.reglas_visuales??[],autor:'Demo operator',creada_en:iso()};
}
function issue(id: string) {
  const credential_id=nextId('cred');
  const prefijo='mock_'+credential_id;
  const emitida_en=iso();
  (credentials[id]??=[]).push({credential_id,prefijo,emitida_en,estado:'vigente',revocada_en:null});
  return {credential_id,prefijo,emitida_en,agent_token:prefijo+'_DEMO_NOT_A_REAL_TOKEN'};
}
function initialize(a: Agente) {
  tools[a.agent_id]=makeTools(a.agent_id); credentials[a.agent_id]=[];
  limits[a.agent_id]=[{agent_id:a.agent_id,tipo:'presupuesto',periodo:'dia',valor:20,accion:'solo_alerta',consumo_actual:4.25}];
  rules[a.agent_id]=[makeVersion(a)]; history[a.agent_id]=[]; issue(a.agent_id);
}
export function resetDemo() {
  sequence=100; tools={}; credentials={}; limits={}; rules={}; history={}; tariffs={};
  agents=names.map((nombre,i)=>({
    agent_id:'demo-agent-'+(i+1),nombre,descripcion:'Synthetic '+nombre.toLowerCase()+' agent for demonstrations.',
    responsable:owners[i],version:'1.0.0',modo:i===2?'descubrimiento':i===5?'suspendido':'activo',
    preset:i===2?'1':'2',version_config:'demo-agent-'+(i+1)+':v1',creado_en:iso(-14400),
    modelos_permitidos:[modelIds[i%3]],indice:[.83,.72,.35,.91,.63,.48][i],maximo:.95,
    conexiones:{A:true,B:{centralizadas:2, declaradas:3},C:{con_usuario_valido:42+i,solicitudes:50+i}},costo_mes:23.5+i*12.3,
  }));
  agents.forEach(initialize);
  events=Array.from({length:28},(_,i)=>{
    const a=agents[i%agents.length];
    const estado: LiveFlowEvent['estado'] = (['permitido','permitido','en_sombra','denegado','filtrado','pendiente','limitado'] as const)[i%7];
    return {registro_id:'mock-record-'+(i+1),trace_id:'mock-trace-'+(i+1),hora:iso(-i*4),version:iso(-i*4),
      agente:{agent_id:a.agent_id,nombre:a.nombre},usuario:i%3?'demo-user-'+(i%5+1):'sin_usuario',
      canal:i%4?'inferencia':'mcp',modelo:modelIds[i%3],estado,subtipo:null,
      frase:estado==='permitido'?'Request allowed by demo policy':'Synthetic governance decision: '+estado,
      conexiones:{A:true,B:i%4===0,C:i%3!==0},costo:{valor:(.002+i*.0005).toFixed(5),es_estimado:true},
      estado_registro:'cerrado',http_status:estado==='denegado'?403:200,evidencia:evidence};
  });
  approvals=[0,1,2].map((i)=>({approval_id:'mock-approval-'+(i+1),agent_id:agents[i].agent_id,agent_nombre:agents[i].nombre,
    user_id:'demo-requester',originador_id:'demo-requester',modalidad:'manual',tool_id:tools[agents[i].agent_id][2].tool_id,
    tool_nombre:'delete_record',tool_clase:'destructiva_o_critica',argumentos_enmascarados:'{"record":"demo-***"}',
    trace_id:events[i].trace_id!,registro_id:events[i].registro_id,estado:i===2?'APROBADA':'PENDIENTE',
    creada_en:iso(-15-i*10),vence_en:iso(1440),...(i===2?{resuelta_en:iso(-5),resuelta_por:'Demo reviewer'}:{})}));
  for(const id of modelIds) tariffs[id]=[{modelo_id:id,version_tarifa:'mock-tariff-v1',vigente_desde:iso(-14400),entrada_usd_1000:.003,salida_usd_1000:.015}];
}
resetDemo();

function consumption(a: Agente, periodo: string) {
  const index=agents.indexOf(a)+1, factor=periodo==='mes'?20:1;
  const costo=Number((index*1.21*factor).toFixed(2));
  return {agent_id:a.agent_id,periodo,fecha:iso().slice(0,periodo==='mes'?7:10),inicio_utc:iso(-1440*factor),fin_utc:iso(),
    tokens_entrada:12000*index*factor,tokens_salida:4000*index*factor,costo,solicitudes:48*index*factor,sin_costo:0,
    por_modelo:[{modelo:a.modelos_permitidos?.[0]??modelIds[0],solicitudes:48*index*factor,costo,tokens_entrada:12000*index*factor,tokens_salida:4000*index*factor}],
    latencia_gobierno:{inferencia:{p50_ms:42,p95_ms:180,muestras:48*index},mcp:{p50_ms:12,p95_ms:44,muestras:18}},actualizado_hasta:iso()};
}
const json=(body: unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const missing=()=>json({error:{code:'gov_not_found',message:'Demo item not found'}},404);
function filteredEvents(q: URLSearchParams) {
  return events.filter(e=>{
    for(const [key,value] of [['agent_id',e.agente.agent_id],['usuario',e.usuario],['estado',e.estado],['canal',e.canal],['modelo',e.modelo],['trace_id',e.trace_id],['registros',e.registro_id]]){
      const filter=q.get(key??''); if(filter&&!filter.split(',').includes(value??''))return false;
    }
    if(q.get('from')&&e.hora<q.get('from')!)return false;
    if(q.get('to')&&e.hora>q.get('to')!)return false;
    return true;
  });
}
function transaction(e: LiveFlowEvent) {
  return {trace_id:e.trace_id,tipo_correlacion:'exacta',pasos:[{registro_id:e.registro_id,inicio:e.hora,fin:e.hora,
    decision_final:e.estado==='permitido'?'ALLOW':'DENY',canal:e.canal,agente:e.agente,
    principal:{tipo:'usuario',user_id:e.usuario,roles:['demo'],conexiones_presentes:['A']},
    modelo:{modelo:e.modelo,proveedor:'Demo'},contenido:{input:'Synthetic request',output:'Synthetic response'},decisiones:[],evidencia:e.evidencia}],
    tool_calls:[],versiones_reglas:{},versiones_config:{},cambios_administrativos:[]};
}
function updateAgent(a: Agente, body: Record<string, any>) {
  const before={...a};
  Object.assign(a,body,{version_config:a.agent_id+':v'+(++sequence)});
  if(body.modo==='reactivar')a.modo='activo';
  history[a.agent_id].unshift({registro_id:nextId('change'),accion:'update_agent',objeto:a.agent_id,hora:iso(),actor:'Demo operator',antes:before,despues:{...a}});
  return a;
}
const discovered=()=>({escaneado_en:iso(),conectores:[{conector:'Bedrock',estado:'ok',motivo:'Simulated inventory',cantidad:2}],
  items:['Demo research agent','Demo orchestration agent'].map((nombre,i)=>({aws_resource_arn:'arn:aws:bedrock:us-east-1:000000000000:agent/DEMO'+i,nombre,aws_origen_tipo:'bedrock',fuente:'Bedrock',estado_aws:'ACTIVE',estado_gobierno:'descubierto',agent_id:null,modo:null})),
  resumen:{total:2,descubiertos:2,gobernados:0}});

export const mockFetch: typeof fetch = async (input, init) => {
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
  if(url.origin!=='https://api.demo.invalid')return missing();
  const method=init?.method??'GET', q=url.searchParams;
  const [section,id,sub,extra]=url.pathname.replace(/^\/v1\//,'').split('/').map(decodeURIComponent);
  const body: Record<string, any>=typeof init?.body==='string'?JSON.parse(init.body):{};
  if(section==='agentes'){
    if(!id||id==='opciones'){
      if(method==='POST'&&!id){
        const agent_id=nextId('demo-agent');
        const a: Agente={...body,agent_id,nombre:body.nombre??'New demo agent',modo:'descubrimiento',preset:body.preset??'1',version_config:agent_id+':v1',creado_en:iso(),indice:'sin_datos',maximo:.95};
        agents.push(a);initialize(a);credentials[agent_id]=[];return json({agente:a,credencial:issue(agent_id)},201);
      }
      let result=agents.filter(a=>!q.get('q')||(a.nombre+' '+a.responsable).toLowerCase().includes(q.get('q')!.toLowerCase()));
      if(q.get('orden')==='nombre')result=[...result].sort((a,b)=>a.nombre.localeCompare(b.nombre));
      if(q.get('orden')==='estado')result=[...result].sort((a,b)=>a.modo.localeCompare(b.modo));
      if(q.get('vista')==='gasto'){
        const rows=result.map(a=>({agent_id:a.agent_id,nombre:a.nombre,responsable:a.responsable??null,consumo:consumption(a,'dia'),limite_diario:20}));
        rows.sort((a,b)=>q.get('orden')==='solicitudes'?b.consumo.solicitudes-a.consumo.solicitudes:b.consumo.costo-a.consumo.costo);
        return json(page(rows));
      }
      return json(page(id==='opciones'?result.map(a=>({agent_id:a.agent_id,nombre:a.nombre})):result));
    }
    const a=agents.find(a=>a.agent_id===id);if(!a)return missing();
    if(!sub&&method==='PATCH')return json(updateAgent(a,body));
    if(!sub)return json({...a,credenciales:credentials[id],impacto_sombra:{denegadas:3,retenidas:2,por_motivo:{'Demo policy':3}}});
    if(sub==='control')return json(updateAgent(a,body));
    if(sub==='tools'){
      if(extra){const t=tools[id].find(t=>t.tool_id===extra);if(!t)return missing();Object.assign(t,body,{clase_confirmada:true,esquema_cambiado:false,revisada_en:iso(),revisada_por:'Demo operator'});return json(t);}
      return json(page(tools[id]));
    }
    if(sub==='consumo')return json(consumption(a,q.get('periodo')??'dia'));
    if(sub==='tarjeta')return json({...a,ventana:{dias:7,desde:iso(-10080),hasta:iso()},calculado_en:iso(),sin_datos:false,mensaje:null,leyenda:'Synthetic governance assessment',estados:['Identity','Model access','Tool policy','Audit evidence'].map((ctrl_id,i)=>({ctrl_id,estado:i===2?'parcial':'activo',disponibilidad:1,frase:'Demo control',cobertura:.8})),siguiente_paso:null,conexiones:a.conexiones??{A:false,B:{centralizadas:0,declaradas:0},C:{con_usuario_valido:0,solicitudes:0}}});
    if(sub==='credenciales'){
      if(method==='POST')return json(issue(id),201);
      if(method==='DELETE'){const c=credentials[id].find(c=>c.credential_id===extra);if(c){c.estado='revocada';c.revocada_en=iso();}return new Response(null,{status:204});}
    }
    if(sub==='limites'){
      if(method==='PUT'){const limit={...body,agent_id:id} as LimiteAgente;limits[id]=limits[id].filter(l=>l.tipo!==limit.tipo||l.periodo!==limit.periodo||l.user_id!==limit.user_id);limits[id].push(limit);return json(limit);}
      return json(page(limits[id]));
    }
    if(sub==='historial')return json(page(history[id]));
    if(sub==='simulaciones-preset')return json({agent_id:id,preset_candidato:body.preset_candidato,inicio_utc:iso(-1440),fin_utc:iso(),version_config:a.version_config,version_reglas:rules[id][0].policy_set_version_id,evaluadas:120,omitidas:0,cambiadas:8,completa:true,motivos_omision:{},muestra:[]});
    if(sub==='reglas'){
      if(extra==='validar')return json({valida:true,errores:[],texto_cedar:body.texto_cedar??'permit(principal, action, resource);'});
      if(method==='PUT'){const v=makeVersion(a,rules[id].length+1,body);rules[id].unshift(v);return json({version:v});}
      const v=rules[id][0];return json({agent_id:id,preset:a.preset,version_vigente:v,texto_preset:v.texto,texto_personalizado:v.texto_personalizado,reglas_visuales:v.reglas_visuales,versiones:rules[id],tools_esquema:tools[id].map(t=>({tool_id:t.tool_id,nombre:t.nombre,clase:t.clase,parametros:[{nombre:'query',tipo:'string'},{nombre:'limit',tipo:'integer'}]}))});
    }
  }
  if(section==='modelos'){
    if(id&&sub==='tarifa'){
      if(method==='PUT'){const tariff={...body,modelo_id:id,version_tarifa:nextId('tariff')};(tariffs[id]??=[]).unshift(tariff);return json(tariff);}
      return json(page(tariffs[id]??[]));
    }
    return json({items:modelIds.map(id=>({id})),valores_por_defecto:{preset:'1',modelos_permitidos:[modelIds[0]],estilo_bloqueo:'mensaje',guardrail_en_descubrimiento:'bloquear',token_usuario_invalido:'degradar',clientes_usuario_aceptados:[],tiene_usuarios_humanos:true}});
  }
  if(section==='tools')return json(page(agents.flatMap(a=>tools[a.agent_id].map(tool=>({tool,agente:a})))));
  if(section==='flujo-en-vivo')return json({...page(filteredEvents(q).slice(0,Number(q.get('limit')??50))),salto:false});
  if(section==='descubrimiento')return json(discovered());
  if(section==='alertas')return json(page(agents.filter(a=>!q.get('agent_id')||a.agent_id===q.get('agent_id')).slice(0,3).map(a=>({alert_id:'alert-'+a.agent_id,agent_id:a.agent_id,tipo:'presupuesto',umbral:80,periodo:'dia',version_config:a.version_config,creada_en:iso(-30),mensaje:'Demo budget threshold reached'}))));
  if(section==='registros'||section==='transacciones'){
    const e=events.find(e=>section==='registros'?e.registro_id===id:e.trace_id===id);if(!e)return missing();
    if(section==='transacciones')return json(transaction(e));
    return json({registro_id:e.registro_id,estado:e.estado,subtipo:null,frase:e.frase,decisiones:[{componente:'autenticacion',estado:'ok',resultado:'ALLOW',sombra:false,motivo:null,regla:'sin regla en esta versión'}],contexto_evaluado:{demo:true},evidencia:e.evidencia,transaccion:transaction(e),registro:{registro_id:e.registro_id,trace_id:e.trace_id,canal:e.canal,datos_personales:{tipos:[],cantidad:0,enmascarado:true}}});
  }
  if(section==='auditoria'){
    if(id==='transacciones'){const rows=filteredEvents(q).map(e=>({...e,inicio:e.hora,fin:e.hora,tools:[],decision_final:e.estado==='permitido'?'ALLOW':'DENY'}));return json({...page(rows),duracion_ms:12});}
    if(id==='versiones'&&sub==='reglas'){const v=Object.values(rules).flat().find(v=>v.policy_set_version_id===extra);return v?json({...v,agent_id:extra?.split(':')[0]}):missing();}
    if(id==='versiones'&&sub==='agente'){const a=agents.find(a=>a.version_config===extra);return a?json({config_version_id:extra,agent_id:a.agent_id,numero:1,creada_en:a.creado_en,contenido:a}):missing();}
  }
  if(section==='evidencia')return json({registro_id:id,objeto_s3:evidence.objeto_s3,objeto_s3_version_id:evidence.objeto_s3_version_id,modo_retencion:'COMPLIANCE',retencion_hasta:evidence.retencion_hasta,borrado_rechazado:true,codigo_error_s3:'AccessDenied',mensaje_s3:'Synthetic immutability check',objeto_persiste:true,probado_en:iso(),registro_auditoria_id:nextId('mock-audit')});
  if(section==='aprobaciones'){
    if(!id)return json(page(approvals.filter(a=>!q.get('estado')||a.estado===q.get('estado'))));
    const a=approvals.find(a=>a.approval_id===id);if(!a)return missing();
    if(method==='POST'&&(sub==='aprobar'||sub==='rechazar'))Object.assign(a,{estado:sub==='aprobar'?'APROBADA':'RECHAZADA',resuelta_en:iso(),resuelta_por:'Demo operator',comentario:body.comentario??''});
    return json(a);
  }
  return missing();
};
