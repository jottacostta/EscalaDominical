begin;

-- O código nunca é gravado em claro. Admin e filiais têm chaves independentes.
create table private.escala_codigo (
  escopo text primary key check (escopo ~ '^[1-9][0-9]{0,5}$'),
  hash bytea not null, geracao uuid not null default gen_random_uuid(), ativo boolean not null default true,
  emitido_em timestamptz not null default now(), expira_em timestamptz not null
);
create table private.escala_codigo_sessao (
  usuario uuid not null references auth.users(id) on delete cascade,
  escopo text not null references private.escala_codigo(escopo),
  geracao uuid not null, vence_em timestamptz not null,
  fpre_validada_loja uuid references public.loja(id) on delete set null,
  primary key(usuario,escopo)
);
create table private.escala_codigo_tentativa (
  usuario uuid primary key references auth.users(id) on delete cascade,
  janela timestamptz not null, tentativas integer not null
);
alter table private.escala_codigo enable row level security;
alter table private.escala_codigo_sessao enable row level security;
alter table private.escala_codigo_tentativa enable row level security;
revoke all on private.escala_codigo,private.escala_codigo_sessao,private.escala_codigo_tentativa from public,anon,authenticated;

create function private.codigo_setores_ativo(p_escopo text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (select 1 from private.escala_codigo_sessao s
    join private.escala_codigo c using(escopo)
    where s.usuario=auth.uid() and s.escopo=p_escopo and s.geracao=c.geracao and c.ativo and coalesce(c.expira_em,'infinity'::timestamptz)>now() and s.vence_em>now());
$$;
revoke all on function private.codigo_setores_ativo(text) from public,anon,authenticated;

-- Só a ponte assinada do painel de Validade emite códigos.
create function private.emitir_codigo_setores(p_escopo text) returns text
language plpgsql security definer set search_path='' as $$
declare v_codigo text:=encode(extensions.gen_random_bytes(16),'hex');
begin
  if p_escopo is null or p_escopo !~ '^[1-9][0-9]{0,5}$' then raise exception 'Filial inválida'; end if;
  insert into private.escala_codigo(escopo,hash,expira_em)
    values(p_escopo,extensions.digest(v_codigo,'sha256'),now()+interval '1 hour')
    on conflict(escopo) do update set hash=excluded.hash,geracao=gen_random_uuid(),ativo=true,emitido_em=now(),expira_em=excluded.expira_em;
  return v_codigo;
end;
$$;
revoke all on function private.emitir_codigo_setores(text) from public,anon,authenticated;

create function public.resgatar_codigo_setores(p_escopo text,p_codigo text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_count integer; v_geracao uuid; v_expira timestamptz; v_limpo text:=lower(btrim(coalesce(p_codigo,''))); v_uid uuid:=auth.uid();
begin
  if v_uid is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
     or p_escopo is null or p_escopo !~ '^[1-9][0-9]{0,5}$' or v_limpo !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('status','codigo-invalido');
  end if;
  insert into private.escala_codigo_tentativa(usuario,janela,tentativas) values(v_uid,now(),1)
    on conflict(usuario) do update set
      tentativas=case when escala_codigo_tentativa.janela<=now()-interval '15 minutes' then 1 else least(escala_codigo_tentativa.tentativas+1,9) end,
      janela=case when escala_codigo_tentativa.janela<=now()-interval '15 minutes' then now() else escala_codigo_tentativa.janela end
    returning tentativas into v_count;
  if v_count>8 then return jsonb_build_object('status','aguarde'); end if;
  select c.geracao,c.expira_em into v_geracao,v_expira from private.escala_codigo c where c.escopo=p_escopo and c.ativo
    and coalesce(c.expira_em,'infinity'::timestamptz)>now()
    and c.hash=extensions.digest(v_limpo,'sha256');
  if v_geracao is null then return jsonb_build_object('status','codigo-invalido'); end if;
  insert into private.escala_codigo_sessao(usuario,escopo,geracao,vence_em) values(v_uid,p_escopo,v_geracao,v_expira)
    on conflict(usuario,escopo) do update set geracao=excluded.geracao,vence_em=excluded.vence_em,fpre_validada_loja=null;
  delete from private.escala_codigo_tentativa where usuario=v_uid;
  return jsonb_build_object('status','valido');
end;
$$;
revoke all on function public.resgatar_codigo_setores(text,text) from public,anon;
grant execute on function public.resgatar_codigo_setores(text,text) to authenticated;

create function private.admin_codigos_setores(p_acao text,p_filial text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_filial text:=ltrim(btrim(coalesce(p_filial,'')),'0'); v_codigo text; v_expira timestamptz;
begin
  if p_acao='listar' then
    return jsonb_build_object('status','valido','filiais',coalesce((select jsonb_agg(
      jsonb_build_object('filial',c.escopo,'ativo',c.ativo,'emitido_em',c.emitido_em,'expira_em',c.expira_em,'estado',case when not c.ativo then 'revogado' when c.expira_em<=now() then 'expirado' else 'ativo' end) order by c.escopo::integer)
      from private.escala_codigo c),'[]'::jsonb));
  end if;
  if v_filial !~ '^[1-9][0-9]{0,5}$' then return jsonb_build_object('status','filial-invalida'); end if;
  if p_acao='emitir' then
    v_codigo:=private.emitir_codigo_setores(v_filial);
    select expira_em into v_expira from private.escala_codigo where escopo=v_filial;
    return jsonb_build_object('status','valido','codigo',v_codigo,'expira_em',v_expira);
  end if;
  if p_acao='revogar' then
    update private.escala_codigo set ativo=false,geracao=gen_random_uuid() where escopo=v_filial;
    return jsonb_build_object('status','valido');
  end if;
  return jsonb_build_object('status','acao-invalida');
end;
$$;
revoke all on function private.admin_codigos_setores(text,text) from public,anon,authenticated;

-- Segredo HMAC de 32 bytes em hexadecimal, provisionado fora do Git.
-- A função do Validade assina apenas após conferir o perfil admin no servidor.
create table private.escala_ponte_validade (
  id boolean primary key default true check(id), segredo_hex text not null check(segredo_hex ~ '^[0-9a-f]{64}$')
);
create table private.escala_ponte_evento (
  nonce uuid primary key, quando timestamptz not null default now(), ator_validade uuid not null,
  acao text not null, filial text
);
alter table private.escala_ponte_validade enable row level security;
alter table private.escala_ponte_evento enable row level security;
revoke all on private.escala_ponte_validade,private.escala_ponte_evento from public,anon,authenticated;

create function public.ponte_codigos_validade(p_acao text,p_filial text,p_ator uuid,p_ts bigint,p_nonce uuid,p_assinatura text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_segredo text; v_esperado bytea; v_conteudo text;
begin
  if p_acao is null or p_acao not in ('listar','emitir','revogar') or p_ator is null or p_nonce is null or
     p_ts is null or abs(extract(epoch from now())-p_ts)>60 or p_assinatura is null or p_assinatura !~ '^[0-9a-f]{64}$' or
     (p_acao='listar' and p_filial is not null) or
     (p_acao<>'listar' and (p_filial is null or p_filial !~ '^[1-9][0-9]{0,5}$'))
  then return jsonb_build_object('status','sem-autorizacao'); end if;
  select segredo_hex into v_segredo from private.escala_ponte_validade where id=true;
  if v_segredo is null then return jsonb_build_object('status','indisponivel'); end if;
  v_conteudo:='setores-codigos-v1|'||p_acao||'|'||coalesce(p_filial,'')||'|'||p_ator||'|'||p_ts||'|'||p_nonce;
  v_esperado:=extensions.hmac(convert_to(v_conteudo,'UTF8'),decode(v_segredo,'hex'),'sha256');
  -- Dupla autenticação com a própria chave antes da comparação; não compara a assinatura bruta.
  if extensions.hmac(v_esperado,decode(v_segredo,'hex'),'sha256') <>
     extensions.hmac(decode(p_assinatura,'hex'),decode(v_segredo,'hex'),'sha256')
  then return jsonb_build_object('status','sem-autorizacao'); end if;
  insert into private.escala_ponte_evento(nonce,ator_validade,acao,filial) values(p_nonce,p_ator,p_acao,p_filial) on conflict do nothing;
  if not found then return jsonb_build_object('status','sem-autorizacao'); end if;
  return private.admin_codigos_setores(p_acao,p_filial);
end;
$$;
revoke all on function public.ponte_codigos_validade(text,text,uuid,bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.ponte_codigos_validade(text,text,uuid,bigint,uuid,text) to anon;

-- A sessão anônima de um código não vira membro pelo cadastro legado.
alter function public.minha_loja(text,text) set schema private;
revoke all on function private.minha_loja(text,text) from public,anon,authenticated;
create function public.minha_loja(p_nome text default null,p_codigo text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Use o código da filial'; end if;
  return private.minha_loja(p_nome,p_codigo);
end;
$$;
revoke all on function public.minha_loja(text,text) from public,anon;
grant execute on function public.minha_loja(text,text) to authenticated;

create or replace function private.acesso_historico_setores(p_loja uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(select 1 from public.loja l where l.id=p_loja
    and private.codigo_setores_ativo(ltrim(l.codigo,'0'))
    and exists (select 1 from private.escala_codigo_sessao s
      where s.usuario=auth.uid() and s.escopo=ltrim(l.codigo,'0') and s.fpre_validada_loja=l.id)
    and exists(select 1 from private.escala_fpre815_base b where b.loja_id=l.id));
$$;
revoke all on function private.acesso_historico_setores(uuid) from public, anon;
grant execute on function private.acesso_historico_setores(uuid) to authenticated;

-- Encarregados mantém as políticas existentes. Setores lê por código,
-- e só escreve pelo RPC específico, com filial, matrícula e autoria conferidas.
create policy setores_leitura_codigo on public.escala_historico for select to authenticated
  using (app='setores' and private.acesso_historico_setores(loja_id));
create policy setores_vinculo_historico on public.escala_historico as restrictive for select to authenticated
  using (app<>'setores' or private.acesso_historico_setores(loja_id));
create policy setores_escrita_rpc_ins on public.escala_historico as restrictive for insert to authenticated
  with check (app<>'setores');
create policy setores_escrita_rpc_upd on public.escala_historico as restrictive for update to authenticated
  using (app<>'setores') with check (app<>'setores');
create policy setores_leitura_auditoria_codigo on public.escala_historico_audit for select to authenticated
  using (app='setores' and private.acesso_historico_setores(loja_id));
create policy setores_vinculo_auditoria on public.escala_historico_audit as restrictive for all to authenticated
  using (app<>'setores' or private.acesso_historico_setores(loja_id)) with check (app<>'setores');

create table private.escala_setores_inicio (
  loja_id uuid primary key references public.loja(id),
  criado_em timestamptz not null default now(),
  criado_por uuid references auth.users(id) on delete set null
);
alter table private.escala_setores_inicio enable row level security;
revoke all on private.escala_setores_inicio from public, anon, authenticated;

create or replace function public.estado_fpre815_setores(p_filial text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_codigo text; v_loja uuid; v_num integer;
begin
  if p_filial is null or btrim(p_filial) !~ '^[0-9]{1,6}$' or btrim(p_filial) ~ '^0+$' then
    return jsonb_build_object('status','filial-invalida');
  end if;
  v_codigo:=ltrim(btrim(p_filial),'0');
  if not private.codigo_setores_ativo(v_codigo) then
    return jsonb_build_object('status','sem-autorizacao');
  end if;
  select count(*), (array_agg(l.id))[1] into v_num,v_loja from public.loja l
    where l.codigo ~ '^[0-9]{1,6}$' and ltrim(l.codigo,'0')=v_codigo;
  if v_num>1 then return jsonb_build_object('status','revisao-necessaria'); end if;
  if exists(select 1 from private.escala_fpre815_base b where b.loja_id=v_loja) then
    return jsonb_build_object('status','base-existente');
  end if;
  if exists(select 1 from public.escala_historico h where h.loja_id=v_loja and h.app='setores') then
    return jsonb_build_object('status','revisao-necessaria');
  end if;
  return jsonb_build_object('status','primeiro-historico');
end;
$$;
revoke all on function public.estado_fpre815_setores(text) from public, anon;
grant execute on function public.estado_fpre815_setores(text) to authenticated;

create or replace function public.iniciar_fpre815_setores(p_filial text,p_matriculas text[],p_confirmado boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_codigo text; v_loja uuid; v_estado jsonb;
begin
  if p_confirmado is distinct from true then return jsonb_build_object('status','nao-confirmado'); end if;
  v_estado:=public.estado_fpre815_setores(p_filial);
  if v_estado->>'status'<>'primeiro-historico' then return v_estado; end if;
  v_codigo:=ltrim(btrim(p_filial),'0');
  if coalesce(cardinality(p_matriculas),0) not between 1 and 10000
    or exists(select 1 from unnest(p_matriculas) as m(mat)
      where mat is null or btrim(mat) !~ '^[0-9]{1,20}$' or btrim(mat) ~ '^0+$') then
    return jsonb_build_object('status','arquivo-invalido');
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('primeiro-setores|'||v_codigo,0));
  v_estado:=public.estado_fpre815_setores(p_filial);
  if v_estado->>'status'<>'primeiro-historico' then return v_estado; end if;
  select id into v_loja from public.loja where codigo ~ '^[0-9]{1,6}$' and ltrim(codigo,'0')=v_codigo;
  if v_loja is null then
    insert into public.loja(nome,codigo)
      values('Filial '||case when length(v_codigo)=1 then '0'||v_codigo else v_codigo end,
             case when length(v_codigo)=1 then '0'||v_codigo else v_codigo end) returning id into v_loja;
  end if;
  insert into private.escala_fpre815_base(loja_id,matricula)
    select distinct v_loja,ltrim(btrim(m),'0') from unnest(p_matriculas) as t(m);
  insert into private.escala_setores_inicio(loja_id,criado_por) values(v_loja,auth.uid());
  update private.escala_codigo_sessao set fpre_validada_loja=v_loja
    where usuario=auth.uid() and escopo=v_codigo and private.codigo_setores_ativo(v_codigo);
  return jsonb_build_object('status','valido','loja_id',v_loja);
end;
$$;
revoke all on function public.iniciar_fpre815_setores(text,text[],boolean) from public, anon;
grant execute on function public.iniciar_fpre815_setores(text,text[],boolean) to authenticated;

-- O código autoriza consultar a filial, mas um arquivo posterior ainda tem de passar pela conferência.
create or replace function public.validar_fpre815_setores(p_filial text,p_matriculas text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_estado jsonb; v_loja uuid; v_total integer; v_conhecidas integer; v_codigo text;
begin
  v_estado:=public.estado_fpre815_setores(p_filial);
  if v_estado->>'status'<>'base-existente' then return v_estado; end if;
  v_codigo:=ltrim(btrim(p_filial),'0');
  -- Um arquivo rejeitado não pode manter a liberação de um arquivo anterior.
  update private.escala_codigo_sessao set fpre_validada_loja=null
    where usuario=auth.uid() and escopo=v_codigo;
  select id into v_loja from public.loja where codigo ~ '^[0-9]{1,6}$' and ltrim(codigo,'0')=v_codigo;
  if coalesce(cardinality(p_matriculas),0) not between 1 and 10000 or exists(
    select 1 from unnest(p_matriculas) t(m) where m is null or btrim(m) !~ '^[0-9]{1,20}$' or btrim(m) ~ '^0+$'
  ) then return jsonb_build_object('status','arquivo-invalido'); end if;
  select count(*),count(b.matricula) into v_total,v_conhecidas
    from (select distinct ltrim(btrim(m),'0') mat from unnest(p_matriculas) t(m)) p
    left join private.escala_fpre815_base b on b.loja_id=v_loja and b.matricula=p.mat;
  if v_conhecidas=0 then return jsonb_build_object('status','filial-invalida'); end if;
  if v_conhecidas<v_total then return jsonb_build_object('status','revisao-necessaria'); end if;
  update private.escala_codigo_sessao set fpre_validada_loja=v_loja
    where usuario=auth.uid() and escopo=v_codigo and private.codigo_setores_ativo(v_codigo);
  return jsonb_build_object('status','valido','loja_id',v_loja);
end;
$$;
revoke all on function public.validar_fpre815_setores(text,text[]) from public,anon;
grant execute on function public.validar_fpre815_setores(text,text[]) to authenticated;

create function public.salvar_escala_setores(p_id text,p_loja_id uuid,p_app text,p_setor text,p_ano int,p_mes int,
  p_payload jsonb,p_versao text default null,p_device text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_ant public.escala_historico%rowtype; v_id text; v_setor text:=btrim(coalesce(p_setor,'')); v_filial text;
begin
  if p_app is distinct from 'setores' or p_payload->>'system' is distinct from 'SETORES'
     or not private.acesso_historico_setores(p_loja_id) then raise exception 'Sem acesso a esta filial'; end if;
  if p_ano is null or p_mes is null or p_mes not between 1 and 12 or length(v_setor) not between 1 and 200 then
    raise exception 'Informe setor e período'; end if;
  select ltrim(codigo,'0') into v_filial from public.loja where id=p_loja_id;
  if ltrim(p_payload#>>'{config,filialFPRE}','0') is distinct from v_filial
    or nullif(btrim(p_payload#>>'{config,setor}'),'') is distinct from v_setor
    or p_payload#>>'{config,ano}' is distinct from p_ano::text or p_payload#>>'{config,mes}' is distinct from (p_mes-1)::text
    or jsonb_typeof(p_payload#>'{equipe,atual}') is distinct from 'array'
    or coalesce(jsonb_typeof(p_payload#>'{equipe,todas}'),'array')<>'array'
    then raise exception 'Histórico não corresponde à filial, setor e mês'; end if;
  if jsonb_array_length(p_payload#>'{equipe,atual}')=0 or exists (
    select 1 from jsonb_array_elements((p_payload#>'{equipe,atual}')||coalesce(p_payload#>'{equipe,todas}','[]'::jsonb)) t(pessoa)
    where not exists(select 1 from private.escala_fpre815_base b where b.loja_id=p_loja_id
      and b.matricula=ltrim(btrim(pessoa->>'matricula'),'0'))
  ) then raise exception 'Há matrículas não validadas para a filial'; end if;
  v_id:='setores|'||p_loja_id||'|'||v_setor||'|'||p_ano||'-'||p_mes;
  if p_id is distinct from v_id then raise exception 'Identificador inválido'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_id,0));
  select * into v_ant from public.escala_historico where id=v_id for update;
  if found then
    if v_ant.loja_id is distinct from p_loja_id or v_ant.app is distinct from 'setores' or
       v_ant.setor is distinct from v_setor or v_ant.ano is distinct from p_ano or v_ant.mes is distinct from p_mes
    then raise exception 'Histórico não corresponde à filial'; end if;
    if v_ant.payload=p_payload then return jsonb_build_object('id',v_id,'status','sem-mudanca'); end if;
    insert into public.escala_historico_audit(escala_id,loja_id,app,setor,ano,mes,payload,versao_app,device_id,actor,acao)
      values(v_id,p_loja_id,'setores',v_setor,p_ano,p_mes,v_ant.payload,v_ant.versao_app,v_ant.device_id,auth.uid(),'substituido');
    update public.escala_historico set payload=p_payload,versao_app=p_versao,device_id=p_device where id=v_id;
    return jsonb_build_object('id',v_id,'status','atualizado');
  end if;
  insert into public.escala_historico(id,loja_id,app,setor,ano,mes,payload,versao_app,device_id)
    values(v_id,p_loja_id,'setores',v_setor,p_ano,p_mes,p_payload,p_versao,p_device);
  insert into public.escala_historico_audit(escala_id,loja_id,app,setor,ano,mes,payload,versao_app,device_id,actor,acao)
    values(v_id,p_loja_id,'setores',v_setor,p_ano,p_mes,p_payload,p_versao,p_device,auth.uid(),'criado');
  return jsonb_build_object('id',v_id,'status','criado');
end;
$$;
revoke all on function public.salvar_escala_setores(text,uuid,text,text,int,int,jsonb,text,text) from public,anon;
grant execute on function public.salvar_escala_setores(text,uuid,text,text,int,int,jsonb,text,text) to authenticated;

commit;
