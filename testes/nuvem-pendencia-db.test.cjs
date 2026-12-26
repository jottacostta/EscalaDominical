'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const {pgcrypto}=require('@electric-sql/pglite/contrib/pgcrypto');

test('Postgres: pendência exige autorização e confirmação sem dar acesso ao histórico',async()=>{
 const db=await PGlite.create({extensions:{pgcrypto}});
 try{
  await db.exec(`
   create role anon; create role authenticated;
   create schema auth; create schema extensions;
   create extension pgcrypto schema extensions;
   create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as
     $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create function auth.jwt() returns jsonb language sql stable as
     $$select '{"is_anonymous":true}'::jsonb$$;
   grant usage on schema auth to anon,authenticated;
  `);
  const mig=path.join(__dirname,'../supabase/migrations');
  for(const f of fs.readdirSync(mig).filter(x=>x.endsWith('.sql')).sort()){
   await db.exec(fs.readFileSync(path.join(mig,f),'utf8'));
  }
  const uid='00000000-0000-0000-0000-000000000005';
  const outra='00000000-0000-0000-0000-000000000001';
  await db.query('insert into auth.users values ($1),($2)',[uid,outra]);
  await db.exec(`
   insert into public.loja(nome,codigo) values('Teste A','05'),('Teste B','01');
   insert into private.escala_fpre815_base(loja_id,matricula)
    select id,'500' from public.loja where codigo='05'
    union all select id,'100' from public.loja where codigo='01';
   insert into private.escala_codigo(escopo,hash,expira_em) values ('5','\\x00',now()+interval '1 hour');
  `);
  await db.query(`insert into private.escala_codigo_sessao(usuario,escopo,geracao,vence_em)
    select $1,escopo,geracao,now()+interval '1 hour' from private.escala_codigo`,[uid]);
  const payload=(filial,ids)=>({schema:'guanabara-escala-project',system:'SETORES',config:{filialFPRE:filial,setor:'Padaria',ano:'2026',mes:'11'},
    equipe:{atual:ids.map(matricula=>({matricula})),todas:[]},resultado:{}});
  const call=async(filial='05',ids=['0500','0501'],confirma=true,p=payload(filial,ids))=>
   (await db.query('select public.salvar_pendencia_setores($1,$2,$3,$4) as r',[filial,ids,p,confirma])).rows[0].r;
  const abrir=async(filial='05',ids=['501','500'],id=null)=>
   (await db.query('select public.abrir_pendencias_setores($1,$2,$3) as r',[filial,ids,id])).rows[0].r;
 const role=async(user)=>{
   await db.exec('reset role');
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
   await db.exec('set role authenticated');
  };
  await db.exec('set role anon');
  await assert.rejects(call(),/permission denied/);
  await role(outra);
  assert.equal((await call()).status,'nao-enviada');
  await role(uid);
  assert.equal((await call('01',['100','101'])).status,'nao-enviada');
  assert.equal((await call('05',['500','501'],false)).status,'nao-enviada');
  assert.equal((await call('05',['100','101'])).status,'nao-enviada');
  assert.equal((await call('05',['500','100'])).status,'nao-enviada','matrícula só de outra filial é bloqueada');
  assert.equal((await call('05',['500','501'],true,payload('01',['500','501']))).status,'nao-enviada');
  assert.equal((await call('05',['500','501'],true,payload('05',['500','502']))).status,'nao-enviada');
  const salvo=await call();
  assert.equal(salvo.status,'pendente');
  assert.ok(salvo.id);
  assert.equal((await call()).id,salvo.id);
  assert.deepEqual((await abrir()).itens.map(x=>x.id),[salvo.id]);
  assert.deepEqual((await abrir('05',['500','501'],salvo.id)).payload,payload('05',['0500','0501']));
  assert.equal((await abrir('05',['500','502'],salvo.id)).payload,null);
  assert.equal((await abrir('01',['100'],salvo.id)).status,'sem-acesso');
  await assert.rejects(db.query('select * from private.escala_setores_pendencia'),/permission denied/);
  await role(outra);
  assert.equal((await abrir('05',['500','501'],salvo.id)).status,'sem-acesso');
  await db.exec('reset role');
  await db.query(`insert into private.escala_codigo_sessao(usuario,escopo,geracao,vence_em)
    select $1,escopo,geracao,now()+interval '1 hour' from private.escala_codigo`,[outra]);
  await role(outra);
  assert.equal((await abrir('05',['0500','0501'],salvo.id)).payload.config.filialFPRE,'05');
  await db.exec('reset role');
  const {rows:[estado]}=await db.query(`select
    (select count(*)::int from private.escala_setores_pendencia) as pendencias,
    (select count(*)::int from public.escala_historico) as historicos,
    (select count(*)::int from private.escala_fpre815_base) as matriculas,
    (select count(*)::int from private.escala_codigo_sessao where fpre_validada_loja is not null) as validacoes`);
  assert.deepEqual(estado,{pendencias:1,historicos:0,matriculas:2,validacoes:0});
  // V437: PDF-only new matrícula can be saved as pending against the original FPRE hash.
  const moaviPayload=(ids)=>({...payload('05',ids),resultado:{estadoFinalMes:{moavi:{schema:1,filial:'05',setor:'Padaria',mes:'2026-12',pessoas:ids.map(matricula=>({matricula})),original:ids.map(matricula=>({matricula}))}}}});
  const salvarMoavi=async(ids,confirmado=true,filial='05',p=moaviPayload(ids))=>(await db.query('select public.salvar_pendencia_moavi_setores($1,$2,$3,$4) as r',[filial,['500'],p,confirmado])).rows[0].r;
  await role(uid);
  assert.equal((await salvarMoavi(['500','100'])).status,'nao-enviada','PDF com matrícula exclusiva de outra filial não pode ser enviado');
  assert.equal((await salvarMoavi(['500','502'],false)).status,'nao-enviada');
  const moavi=await salvarMoavi(['500','502']);
  assert.equal(moavi.status,'pendente');
  assert.equal((await abrir('05',['500'],moavi.id)).payload.resultado.estadoFinalMes.moavi.pessoas[1].matricula,'502');
  assert.equal((await abrir('05',['500','502'],moavi.id)).payload,null,'o hash continua sendo o da FPRE original');
  await role('00000000-0000-0000-0000-000000000009');
  assert.equal((await salvarMoavi(['500','502'])).status,'nao-enviada');
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int as n from private.escala_fpre815_base')).rows[0].n,2);
  await db.exec("update private.escala_codigo set ativo=false");
  await role(uid);
  assert.equal((await call()).status,'nao-enviada');
 }finally{await db.close();}
});

test('V446: validação integral, pendência legítima, código canônico e revogação',async()=>{
 const db=await PGlite.create({extensions:{pgcrypto}});
 try{
  await db.exec(`
   create role anon; create role authenticated;
   create schema auth; create schema extensions;
   create extension pgcrypto schema extensions;
   create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as
     $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create function auth.jwt() returns jsonb language sql stable as
     $$select '{"is_anonymous":true}'::jsonb$$;
   grant usage on schema auth to anon,authenticated;
  `);
  const mig=path.join(__dirname,'../supabase/migrations');
  for(const f of fs.readdirSync(mig).filter(x=>x.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(mig,f),'utf8'));
  const uid='00000000-0000-0000-0000-000000000005';
  await db.query('insert into auth.users values ($1)',[uid]);
  await db.exec(`
   insert into public.loja(nome,codigo) values('Teste A','05'),('Teste B','01');
   insert into private.escala_fpre815_base(loja_id,matricula)
    select id,m from public.loja cross join unnest(array['500','501','502','503']) t(m) where codigo='05'
    union all select id,'100' from public.loja where codigo='01';
   insert into private.escala_codigo(escopo,hash,expira_em) values ('5','\\x00',now()+interval '1 hour');
  `);
  const loja=(await db.query("select id from public.loja where codigo='05'")).rows[0].id;
  await db.query(`insert into private.escala_codigo_sessao(usuario,escopo,geracao,vence_em)
    select $1,escopo,geracao,now()+interval '1 hour' from private.escala_codigo`,[uid]);
  await assert.rejects(db.exec("insert into public.loja(nome,codigo) values('Teste duplicado','005')"),/Filial já cadastrada/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);
  await db.exec('set role authenticated');
  await assert.rejects(db.query("select public.minha_loja('Teste','99')"),/Cadastre a filial pelo fluxo autorizado/);
  const v=async(ids)=>(await db.query("select public.validar_fpre815_setores('05',$1) as r",[ids])).rows[0].r;
  const payload=ids=>({schema:'guanabara-escala-project',system:'SETORES',config:{filialFPRE:'05',setor:'Padaria',ano:'2027',mes:'0'},equipe:{atual:ids.map(matricula=>({matricula})),todas:[]},resultado:{}});
  const pend=async(ids,p=payload(ids))=>(await db.query("select public.salvar_pendencia_setores('05',$1,$2,true) as r",[ids,p])).rows[0].r;
  const save=async(p)=>(await db.query("select public.salvar_escala_setores($1,$2,'setores','Padaria',2027,1,$3) as r",['setores|'+loja+'|Padaria|2027-1',loja,p])).rows[0].r;
  assert.equal((await v(['500'])).status,'revisao-necessaria');
  assert.equal((await pend(['500'])).status,'pendente','amostra pequena pode ser guardada separadamente');
  assert.equal((await v(['500','504','505','506'])).status,'revisao-necessaria');
  assert.equal((await pend(['500','504','505','506'])).status,'pendente','novas matrículas não bloqueiam a pendência');
  assert.equal((await v(['500','501','100'])).status,'filial-invalida');
  assert.equal((await pend(['500','504'],{...payload(['500','504']),planejamento:{feriasProgramadas:[{matricula:'100'}]}})).status,'nao-enviada');
  assert.equal((await v(['500','501','502','503'])).status,'valido');
  assert.equal((await save({...payload(['500','501']),planejamento:{feriasProgramadas:[{matricula:'502'}]}})).status,'criado');
  await assert.rejects(save({...payload(['500']),loja:{quadro:[{matricula:'100'}]}}),/Histórico contém matrículas não validadas/);
  await assert.rejects(save({...payload(['500']),planejamento:{feriasProgramadas:[{matricula:'100'}]}}),/Histórico contém matrículas não validadas/);
  assert.equal((await db.query("select public.gabriel_qwen_liberar() as r")).rows[0].r,'ok');
  await db.exec('reset role');
  // O limite agregado é compartilhado por filial, independentemente do aparelho.
  await db.exec("insert into private.escala_pin_tentativa_filial(escopo,janela,tentativas) values('5',now(),40)");
  await db.exec('set role authenticated');
  assert.equal((await db.query("select public.gerar_codigo_setores('05','123456') as r")).rows[0].r.status,'aguarde');
  await db.exec('reset role');
  await db.exec("update private.escala_codigo set ativo=false where escopo='5'");
  await db.exec('set role authenticated');
  assert.equal((await db.query("select public.gabriel_qwen_liberar() as r")).rows[0].r,'sem-codigo');
  assert.equal((await db.query("select public.gabriel_ensinar('Olá','Sugestão','Resposta','V446') as r")).rows[0].r,'sem-codigo');
 }finally{await db.close();}
});
