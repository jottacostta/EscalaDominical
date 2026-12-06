import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import fs from 'node:fs/promises';
function getConfig(txt){
 let obj;
 try {obj=JSON.parse(txt.slice(txt.indexOf('{'),txt.lastIndexOf('}')+1))} catch{obj=Object.fromEntries(txt.split('\n').map(l=>l.match(/^([A-Z_]+)=["']?(.*?)["']?$/)).filter(Boolean).map(([,k,v])=>[k,v]))}
 const cfg={url:obj.API_URL??obj.SUPABASE_URL, db:obj.DB_URL, key:obj.PUBLISHABLE_KEY??obj.ANON_KEY, service:obj.SERVICE_ROLE_KEY??obj.SECRET_KEY};
 if(!/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(cfg.url)||!/^postgres(?:ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):/.test(cfg.db)||!cfg.key||!cfg.service)throw new Error('Apenas instâncias locais e independentes são permitidas: '+Object.keys(obj).join(','));
 return cfg;
}
const [e,v]=await Promise.all(['escala-env','validade-env'].map(async f=>getConfig(await fs.readFile(process.env.HOMOLOG_TMP+'/'+f,'utf8'))));
assert.notEqual(e.url,v.url);
const edb=new pg.Client({connectionString:e.db}),vdb=new pg.Client({connectionString:v.db});
const bridgeSecret=(await fs.readFile(process.env.HOMOLOG_TMP+'/local-hmac','utf8')).trim();
const baseHeaders=(cfg,key=cfg.key,token)=>({'apikey':key,'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})});
async function call(cfg,path,{method='POST',body,key,token}={}) {
 const r=await fetch(cfg.url+path,{method,headers:baseHeaders(cfg,key,token),body:body===undefined?undefined:JSON.stringify(body)});
 const j=await r.json().catch(()=>null);
 return [r.status,j];
}
function valid(result, code, label) {assert.equal(result[0],code,label+' : '+(result[1]?.message??result[1]?.error??result[1]?.msg??''));return result[1];}
async function add(fixt,papel){
 const email=fixt+'@example.com',password='Z7#'+randomBytes(16).toString('hex');
 const user=valid(await call(v,'/auth/v1/admin/users',{key:v.service,token:v.service,body:{email,password,email_confirm:true}}),200,'Criar conta fictícia');
 await vdb.query('insert into public.perfis(id,papel) values($1,$2) on conflict(id) do update set papel=excluded.papel',[user.id,papel]);
 return valid(await call(v,'/auth/v1/token?grant_type=password',{body:{email,password}}),200,'Login fictício').access_token;
}
const rpc=(n,body,token)=>call(e,'/rest/v1/rpc/'+n,{body,token});
const ep = new URL(process.env.HOMOLOG_FUNCTION_URL);
assert.ok(ep.protocol==='http:' && ['127.0.0.1','localhost'].includes(ep.hostname) && ep.pathname==='/functions/v1/codigos-setores');
const issue=(body,token)=>call({...v,url:ep.origin},ep.pathname,{body,token});
const same=(r,s,name)=>assert.equal(valid(r,200,name)?.status,s,name);
try{
 await edb.connect();await vdb.connect();
 await edb.query('insert into private.escala_ponte_validade(segredo_hex) values($1) on conflict(id) do update set segredo_hex=excluded.segredo_hex',[bridgeSecret]);
 const admin=await add('admin-integracao','admin');
 const oper=await add('operador-integracao','operador');
 valid(await issue({acao:'emitir',filial:'05'},oper),403,'Operador não emite');
 valid(await issue({acao:'emitir',filial:'05'}),401,'Sem login não emite');
 const filiais={};
 for(const [f,mat] of [['05','90050001'],['01','90010001']]){
   const issued=valid(await issue({acao:'emitir',filial:f},admin),200,'Emitir código da filial '+f);
   assert.equal(issued.status,'valido');assert.match(issued.codigo,/^[0-9a-f]{32}$/);
   assert.ok(Math.abs(Date.parse(issued.expira_em)-Date.now()-3600_000)<8000,'Vencimento em 1 hora');
   const sign=await call(e,'/auth/v1/signup',{body:{data:{}}}); assert.ok([200,201].includes(sign[0]),'Criar sessão: '+(sign[1]?.msg??''));
   const token=sign[1].access_token; assert.equal(sign[1].user.is_anonymous,true);
   const filial=f.replace(/^0+/,'');
   const other=filial==='5'?'1':'5';
   same(await rpc('resgatar_codigo_setores',{p_escopo:other,p_codigo:issued.codigo},token),'codigo-invalido','Não aceitar código na filial errada');
   same(await rpc('resgatar_codigo_setores',{p_escopo:filial,p_codigo:issued.codigo},token),'valido','Vincular código à filial certa');
   same(await rpc('estado_fpre815_setores',{p_filial:f},token),'primeiro-historico','Primeiro histórico');
   same(await rpc('iniciar_fpre815_setores',{p_filial:f,p_matriculas:[mat],p_confirmado:false},token),'nao-confirmado','Recusa fica offline');
   same(await rpc('estado_fpre815_setores',{p_filial:f},token),'primeiro-historico','Recusa não cria base');
   const init=valid(await rpc('iniciar_fpre815_setores',{p_filial:f,p_matriculas:[mat],p_confirmado:true},token),200,'Criação confirmada');
   assert.equal(init?.status,'valido');
   const payload={system:'SETORES',config:{filialFPRE:f,setor:'Teste fictício',ano:2026,mes:11},equipe:{atual:[{matricula:mat}]}};
   same(await rpc('salvar_escala_setores',{p_id:'setores|'+init.loja_id+'|Teste fictício|2026-12',p_loja_id:init.loja_id,p_app:'setores',p_setor:'Teste fictício',p_ano:2026,p_mes:12,p_payload:payload},token),'criado','Salvar histórico e auditoria');
   filiais[f]={token,id:init.loja_id,code:issued.codigo,mat};
 }
 for(const [f,other] of [['05','01'],['01','05']]){
   const a=filiais[f],b=filiais[other];
   const visible=valid(await call(e,'/rest/v1/escala_historico?select=loja_id',{method:'GET',token:a.token}),200,'Ler histórico visível');
   assert.deepEqual(visible,[{loja_id:a.id}]);
   const audit=valid(await call(e,'/rest/v1/escala_historico_audit?select=loja_id',{method:'GET',token:a.token}),200,'Ler auditoria visível');
   assert.deepEqual(audit,[{loja_id:a.id}]);
   same(await rpc('validar_fpre815_setores',{p_filial:f,p_matriculas:[b.mat]},a.token),'filial-invalida','Matrículas de outra filial não validam');
   const list=()=>call(e,'/rest/v1/escala_historico?select=loja_id',{method:'GET',token:a.token});
   assert.deepEqual(valid(await list(),200,'Arquivo incompatível perde acesso ao histórico'),[]);
   same(await rpc('resgatar_codigo_setores',{p_escopo:f.replace(/^0+/,''),p_codigo:a.code},a.token),'valido','Nova autorização do código');
   assert.deepEqual(valid(await list(),200,'Código sozinho não libera arquivo'),[]);
   same(await rpc('validar_fpre815_setores',{p_filial:f,p_matriculas:[a.mat]},a.token),'valido','Revalidar arquivo da filial');
   assert.deepEqual(valid(await list(),200,'Histórico após revalidação'),[{loja_id:a.id}]);
 }
 const replaced=valid(await issue({acao:'emitir',filial:'05'},admin),200,'Renovar código da filial 05');
 assert.notEqual(replaced.codigo,filiais['05'].code);
 const token=filiais['05'].token;
 same(await rpc('resgatar_codigo_setores',{p_escopo:'5',p_codigo:filiais['05'].code},token),'codigo-invalido','Rotação invalida código anterior');
 same(await rpc('resgatar_codigo_setores',{p_escopo:'5',p_codigo:replaced.codigo},token),'valido','Aceitar novo código');
 same(await rpc('validar_fpre815_setores',{p_filial:'05',p_matriculas:[filiais['05'].mat]},token),'valido','Validar FPRE com código renovado');
 await edb.query("update private.escala_codigo set expira_em=now()-interval '1 second' where escopo='5'");
 same(await rpc('resgatar_codigo_setores',{p_escopo:'5',p_codigo:replaced.codigo},token),'codigo-invalido','Código expirado');
 assert.deepEqual(valid(await call(e,'/rest/v1/escala_historico?select=loja_id',{method:'GET',token}),200,'Leitura após expiração'),[]);
 console.log('PASSOU: emissão admin, não admin recusado, duas filiais isoladas, arquivo trocado recusado, aceite/recusa inicial, auditoria, validade de 1h, rotação e expiração.');
}finally{await edb.end().catch(()=>{});await vdb.end().catch(()=>{});}
