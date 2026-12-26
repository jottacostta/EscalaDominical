-- V446: reforço defensivo do isolamento de filial e dos registros de escala.
-- Não aplica nem corrige cadastros existentes; conflitos legados exigem revisão administrativa.
begin;

create or replace function private.validar_codigo_canonico_loja()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_codigo text;
begin
  if tg_op='UPDATE' and new.codigo is not distinct from old.codigo then return new; end if;
  if new.codigo is null or new.codigo !~ '^[0-9]{1,6}$' then return new; end if;
  v_codigo:=ltrim(new.codigo,'0');
  if v_codigo='' then raise exception 'Filial inválida'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('loja-canonica|'||v_codigo,0));
  if exists(select 1 from public.loja l where l.id<>new.id and l.codigo ~ '^[0-9]{1,6}$'
    and ltrim(l.codigo,'0')=v_codigo) then raise exception 'Filial já cadastrada'; end if;
  return new;
end;
$$;
revoke all on function private.validar_codigo_canonico_loja() from public,anon,authenticated;
create trigger escala_loja_codigo_canonico before insert or update of codigo on public.loja
for each row execute function private.validar_codigo_canonico_loja();

-- Matrículas em qualquer bloco persistido são verificadas, não só equipe.atual.
-- Referências legadas vazias ou nulas não identificam funcionário.
create function private.matriculas_payload_setores(p_payload jsonb)
returns table(matricula text) language sql immutable set search_path='' as $$
 select distinct ltrim(btrim(v #>> '{}'),'0')
 from pg_catalog.jsonb_path_query(p_payload,'lax $.**.matricula') as x(v)
 where v <> 'null'::jsonb and coalesce(btrim(v #>> '{}'),'') <> '';
$$;
revoke all on function private.matriculas_payload_setores(jsonb) from public,anon,authenticated;

create function private.payload_matriculas_da_filial(p_payload jsonb,p_loja uuid,p_matriculas text[] default null)
returns boolean language sql stable set search_path='' as $$
 select not exists(
   select 1 from private.matriculas_payload_setores(p_payload) p
   where p.matricula !~ '^[0-9]{1,20}$' or not (
     exists(select 1 from private.escala_fpre815_base b where b.loja_id=p_loja and b.matricula=p.matricula)
     or (coalesce(p.matricula=any(p_matriculas),false) and not exists(
       select 1 from private.escala_fpre815_base outra where outra.loja_id<>p_loja and outra.matricula=p.matricula
     ))
   )
 );
$$;
revoke all on function private.payload_matriculas_da_filial(jsonb,uuid,text[]) from public,anon,authenticated;

create table private.escala_pin_tentativa_filial (
  escopo text primary key check (escopo ~ '^[1-9][0-9]{0,5}$'),
  janela timestamptz not null, tentativas integer not null check(tentativas>=0)
);
alter table private.escala_pin_tentativa_filial enable row level security;
revoke all on private.escala_pin_tentativa_filial from public,anon,authenticated;


create or replace function public.minha_loja(p_nome text default null, p_codigo text default null)
returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_loja public.loja%rowtype; v_nome text; v_codigo text;
begin
  if auth.uid() is null then raise exception 'Autenticação obrigatória'; end if;

  -- Já é membro de alguma loja? Devolve a primeira (não cria nova).
  select l.* into v_loja
    from public.membro m join public.loja l on l.id = m.loja_id
    where m.user_id = auth.uid() and m.ativo
    order by m.created_at asc
    limit 1;
  if found then
    return jsonb_build_object('id', v_loja.id, 'nome', v_loja.nome, 'codigo', v_loja.codigo, 'novo', false);
  end if;

  -- O cadastro antigo não cria lojas a partir de sessão anônima.
  if coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Cadastre a filial pelo fluxo autorizado'; end if;

  -- Sem vínculo → cria a loja e vincula como gestor.
  v_nome := nullif(btrim(coalesce(p_nome,'')), '');
  if v_nome is null then raise exception 'Informe um nome para a loja'; end if;
  v_codigo := nullif(btrim(coalesce(p_codigo,'')), '');

  insert into public.loja(nome, codigo) values (v_nome, v_codigo) returning * into v_loja;
  insert into public.membro(user_id, loja_id, papel, ativo) values (auth.uid(), v_loja.id, 'gestor', true);

  return jsonb_build_object('id', v_loja.id, 'nome', v_loja.nome, 'codigo', v_loja.codigo, 'novo', true);
end;
$$;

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
  if exists(select 1 from private.escala_fpre815_base b
     where b.matricula in (select ltrim(btrim(m),'0') from unnest(p_matriculas) t(m))
       and b.loja_id is distinct from v_loja) then return jsonb_build_object('status','filial-invalida'); end if;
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

create or replace function public.validar_fpre815_setores(p_filial text,p_matriculas text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_estado jsonb; v_loja uuid; v_total integer; v_conhecidas integer; v_codigo text; v_minimo integer;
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
  if v_conhecidas=0 or exists(
    select 1 from private.escala_fpre815_base b where b.loja_id<>v_loja
      and b.matricula in (select ltrim(btrim(m),'0') from unnest(p_matriculas) t(m))
      and not exists(select 1 from private.escala_fpre815_base a where a.loja_id=v_loja and a.matricula=b.matricula)
  ) then return jsonb_build_object('status','filial-invalida'); end if;
  select least(3,count(*))::int into v_minimo from private.escala_fpre815_base where loja_id=v_loja;
  -- Evidência insuficiente ou matrícula nova: pendência explicitamente confirmada,
  -- nunca liberar histórico confirmado com uma amostra insuficiente.
  if v_conhecidas<v_total or v_conhecidas<v_minimo then return jsonb_build_object('status','revisao-necessaria'); end if;
  update private.escala_codigo_sessao set fpre_validada_loja=v_loja
    where usuario=auth.uid() and escopo=v_codigo and private.codigo_setores_ativo(v_codigo);
  return jsonb_build_object('status','valido','loja_id',v_loja);
end;
$$;

create or replace function public.salvar_escala_setores(p_id text,p_loja_id uuid,p_app text,p_setor text,p_ano int,p_mes int,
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
  if not private.payload_matriculas_da_filial(p_payload,p_loja_id) then
    raise exception 'Histórico contém matrículas não validadas para a filial';
  end if;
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

create or replace function private.escopo_pendencia_setores(p_filial text,p_matriculas text[])
returns table(loja uuid,matriculas text[],igualdade bytea,conhecidas bigint)
language plpgsql stable security definer set search_path='' as $$
declare
  v_codigo text := ltrim(btrim(p_filial),'0');
  v_loja uuid;
  v_mat text[];
  v_conhecidas bigint;
begin
  if auth.uid() is null or v_codigo is null or v_codigo !~ '^[1-9][0-9]{0,5}$'
    or not private.codigo_setores_ativo(v_codigo)
    or coalesce(cardinality(p_matriculas),0) not between 1 and 10000
    or exists(select 1 from unnest(p_matriculas) t(m) where m is null or btrim(m) !~ '^[0-9]{1,20}$' or btrim(m) ~ '^0+$')
  then return; end if;
  if (select count(*) from public.loja where codigo ~ '^[0-9]{1,6}$' and ltrim(codigo,'0')=v_codigo)<>1 then return; end if;
  select id into v_loja from public.loja where codigo ~ '^[0-9]{1,6}$' and ltrim(codigo,'0')=v_codigo;
  if v_loja is null then return; end if;
  select array_agg(distinct ltrim(btrim(m),'0') order by ltrim(btrim(m),'0')) into v_mat from unnest(p_matriculas) t(m);
  select count(*) into v_conhecidas from private.escala_fpre815_base b where b.loja_id=v_loja and b.matricula=any(v_mat);
  if v_conhecidas=0 or exists (
    select 1 from private.escala_fpre815_base outra
      where outra.loja_id<>v_loja and outra.matricula=any(v_mat) and not exists (
        select 1 from private.escala_fpre815_base atual where atual.loja_id=v_loja and atual.matricula=outra.matricula
      )
  ) then return; end if;
  return query select v_loja,v_mat,extensions.digest(array_to_string(v_mat,','),'sha256'),v_conhecidas;
end;
$$;

create or replace function public.salvar_pendencia_setores(p_filial text,p_matriculas text[],p_payload jsonb,p_confirmado boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_escopo record;
  v_id uuid;
  v_setor text := btrim(p_payload#>>'{config,setor}');
  v_ano text := p_payload#>>'{config,ano}';
  v_mes text := p_payload#>>'{config,mes}';
begin
  if p_confirmado is distinct from true then return jsonb_build_object('status','nao-enviada'); end if;
  select * into v_escopo from private.escopo_pendencia_setores(p_filial,p_matriculas);
  if not found then return jsonb_build_object('status','nao-enviada'); end if;
  if v_escopo.conhecidas>=cardinality(v_escopo.matriculas) and v_escopo.conhecidas>=
    (select least(3,count(*)) from private.escala_fpre815_base where loja_id=v_escopo.loja)
  then return jsonb_build_object('status','nao-enviada'); end if;
  if p_payload->>'system' is distinct from 'SETORES'
    or p_payload->>'schema' is distinct from 'guanabara-escala-project'
    or length(p_payload::text)>3000000
    or ltrim(p_payload#>>'{config,filialFPRE}','0') is distinct from ltrim(btrim(p_filial),'0')
    or v_setor is null or length(v_setor) not between 1 and 200
    or v_ano is null or v_ano !~ '^[0-9]{4}$' or v_mes is null or v_mes !~ '^([0-9]|1[01])$'
    or jsonb_typeof(p_payload#>'{equipe,atual}') is distinct from 'array'
    or coalesce(jsonb_typeof(p_payload#>'{equipe,todas}'),'array') <> 'array'
    or coalesce(jsonb_typeof(p_payload#>'{loja,quadro}'),'array') <> 'array'
  then return jsonb_build_object('status','nao-enviada'); end if;
  if jsonb_array_length(p_payload#>'{equipe,atual}')=0 or exists (
    select 1 from jsonb_array_elements((p_payload#>'{equipe,atual}')
      ||coalesce(p_payload#>'{equipe,todas}','[]'::jsonb)
      ||coalesce(p_payload#>'{loja,quadro}','[]'::jsonb)) t(pessoa)
    where (ltrim(btrim(pessoa->>'matricula'),'0')=any(v_escopo.matriculas)) is distinct from true
  ) then return jsonb_build_object('status','nao-enviada'); end if;
  if not private.payload_matriculas_da_filial(p_payload-'historico',v_escopo.loja,v_escopo.matriculas) then return jsonb_build_object('status','nao-enviada'); end if;
  insert into private.escala_setores_pendencia(loja_id,fpre_hash,enviado_por,setor,ano,mes,payload)
    values(v_escopo.loja,v_escopo.igualdade,auth.uid(),v_setor,v_ano::int,v_mes::int+1,p_payload-'historico')
    on conflict(loja_id,fpre_hash,setor,ano,mes) do update
      set payload=excluded.payload,enviado_por=excluded.enviado_por,atualizado_em=now()
    returning id into v_id;
  return jsonb_build_object('status','pendente','id',v_id);
end;
$$;

create or replace function public.salvar_pendencia_moavi_setores(p_filial text,p_matriculas text[],p_payload jsonb,p_confirmado boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_base record; v_uniao record; v_id uuid; v_pdf text[];
  v_setor text := btrim(p_payload#>>'{config,setor}');
  v_ano text := p_payload#>>'{config,ano}';
  v_mes text := p_payload#>>'{config,mes}';
  v_h jsonb := p_payload#>'{resultado,estadoFinalMes,moavi}';
begin
  if p_confirmado is distinct from true then return jsonb_build_object('status','nao-enviada'); end if;
  select * into v_base from private.escopo_pendencia_setores(p_filial,p_matriculas);
  if not found then return jsonb_build_object('status','nao-enviada'); end if;
  if p_payload->>'system' is distinct from 'SETORES'
    or p_payload->>'schema' is distinct from 'guanabara-escala-project'
    or length(p_payload::text)>3000000
    or ltrim(p_payload#>>'{config,filialFPRE}','0') is distinct from ltrim(btrim(p_filial),'0')
    or v_setor is null or length(v_setor) not between 1 and 200
    or v_ano is null or v_ano !~ '^[0-9]{4}$' or v_mes is null or v_mes !~ '^([0-9]|1[01])$'
    or v_h->>'schema' is distinct from '1'
    or ltrim(v_h->>'filial','0') is distinct from ltrim(btrim(p_filial),'0')
    or v_h->>'setor' is distinct from v_setor
    or v_h->>'mes' is distinct from v_ano||'-'||lpad((v_mes::int+1)::text,2,'0')
    or jsonb_typeof(v_h->'pessoas') is distinct from 'array'
    or jsonb_typeof(v_h->'original') is distinct from 'array'
    or jsonb_typeof(p_payload#>'{equipe,atual}') is distinct from 'array'
    or coalesce(jsonb_typeof(p_payload#>'{equipe,todas}'),'array')<>'array'
    or coalesce(jsonb_typeof(p_payload#>'{loja,quadro}'),'array')<>'array'
  then return jsonb_build_object('status','nao-enviada'); end if;
  if jsonb_array_length(v_h->'pessoas')=0
    or exists(select 1 from jsonb_array_elements(v_h->'pessoas') t(p) where p->>'matricula' is null or p->>'matricula' !~ '^[0-9]{1,20}$' or p->>'matricula' ~ '^0+$')
    or exists(select 1 from jsonb_array_elements(v_h->'original') t(p) where p->>'matricula' is null or p->>'matricula' !~ '^[0-9]{1,20}$' or p->>'matricula' ~ '^0+$')
  then return jsonb_build_object('status','nao-enviada'); end if;
  select array_agg(distinct ltrim(p->>'matricula','0')) into v_pdf from jsonb_array_elements(v_h->'pessoas') t(p);
  if exists(select 1 from jsonb_array_elements(v_h->'original') t(p) where not ltrim(p->>'matricula','0')=any(v_pdf))
    or exists(select 1 from unnest(v_pdf) m where not exists(select 1 from jsonb_array_elements(v_h->'original') t(p) where ltrim(p->>'matricula','0')=m))
  then return jsonb_build_object('status','nao-enviada'); end if;
  -- A autorização da filial vem da FPRE original e do código; a união também
  -- rejeita qualquer matrícula registrada exclusivamente em outra filial.
  select * into v_uniao from private.escopo_pendencia_setores(p_filial,p_matriculas||v_pdf);
  if not found or (v_base.conhecidas>=cardinality(v_base.matriculas) and v_base.conhecidas>=(select least(3,count(*)) from private.escala_fpre815_base where loja_id=v_base.loja) and not exists(select 1 from unnest(v_pdf) m where not m=any(v_base.matriculas))) then return jsonb_build_object('status','nao-enviada'); end if;
  if jsonb_array_length(p_payload#>'{equipe,atual}')=0 or exists (
    select 1 from jsonb_array_elements((p_payload#>'{equipe,atual}')||coalesce(p_payload#>'{equipe,todas}','[]'::jsonb)||coalesce(p_payload#>'{loja,quadro}','[]'::jsonb)) t(pessoa)
    where (ltrim(btrim(pessoa->>'matricula'),'0')=any(v_uniao.matriculas)) is distinct from true
  ) then return jsonb_build_object('status','nao-enviada'); end if;
  if not private.payload_matriculas_da_filial(p_payload-'historico',v_base.loja,v_uniao.matriculas) then return jsonb_build_object('status','nao-enviada'); end if;
  insert into private.escala_setores_pendencia(loja_id,fpre_hash,enviado_por,setor,ano,mes,payload)
    values(v_base.loja,v_base.igualdade,auth.uid(),v_setor,v_ano::int,v_mes::int+1,p_payload-'historico')
    on conflict(loja_id,fpre_hash,setor,ano,mes) do update
    set payload=excluded.payload,enviado_por=excluded.enviado_por,atualizado_em=now()
    returning id into v_id;
  return jsonb_build_object('status','pendente','id',v_id);
end;
$$;

CREATE OR REPLACE FUNCTION public.gerar_codigo_setores(p_filial text, p_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_filial text := ltrim(btrim(coalesce(p_filial,'')),'0');
  v_pin text := btrim(coalesce(p_pin,''));
  v_hash text;
  v_count integer; v_count_filial integer;
begin
  if v_uid is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
    return jsonb_build_object('status','sem-autorizacao');
  end if;
  if v_filial !~ '^[1-9][0-9]{0,5}$' then
    return jsonb_build_object('status','filial-invalida');
  end if;
  if v_pin !~ '^[0-9]{6}$' then
    return jsonb_build_object('status','pin-invalido');
  end if;
  insert into private.escala_pin_tentativa(usuario,janela,tentativas) values(v_uid,now(),1)
    on conflict(usuario) do update set
      tentativas=case when escala_pin_tentativa.janela<=now()-interval '15 minutes' then 1 else least(escala_pin_tentativa.tentativas+1,9) end,
      janela=case when escala_pin_tentativa.janela<=now()-interval '15 minutes' then now() else escala_pin_tentativa.janela end
    returning tentativas into v_count;
  if v_count>8 then return jsonb_build_object('status','aguarde'); end if;
  insert into private.escala_pin_tentativa_filial as t(escopo,janela,tentativas) values(v_filial,now(),1)
    on conflict(escopo) do update set
      tentativas=case when t.janela<=now()-interval '15 minutes' then 1 else least(t.tentativas+1,41) end,
      janela=case when t.janela<=now()-interval '15 minutes' then now() else t.janela end
    returning tentativas into v_count_filial;
  if v_count_filial>40 then return jsonb_build_object('status','aguarde'); end if;
  select pin_hash into v_hash from private.escala_admin_pin where escopo=v_filial;
  if v_hash is null then
    return jsonb_build_object('status',case when v_count>=8 then 'aguarde' else 'sem-pin' end);
  end if;
  if extensions.crypt(v_pin, v_hash) is distinct from v_hash then
    return jsonb_build_object('status',case when v_count>=8 then 'aguarde' else 'pin-invalido' end);
  end if;
  delete from private.escala_pin_tentativa where usuario=v_uid;
  delete from private.escala_pin_tentativa_filial where escopo=v_filial;
  return private.admin_codigos_setores('emitir', v_filial);
end;
$function$;

create or replace function public.gabriel_qwen_liberar()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_n integer;
begin
  if v_uid is null then
    return 'sem-codigo';
  end if;
  if not exists (
    select 1 from private.escala_codigo_sessao s join private.escala_codigo c on c.escopo=s.escopo and c.geracao=s.geracao and c.ativo
    where s.usuario = v_uid and s.vence_em > now() - interval '30 days'
  ) then
    return 'sem-codigo';
  end if;
  insert into private.gabriel_qwen_uso as u (usuario, janela, perguntas)
    values (v_uid, now(), 1)
  on conflict (usuario) do update set
    janela = case when u.janela < now() - interval '1 hour' then now() else u.janela end,
    perguntas = case when u.janela < now() - interval '1 hour' then 1 else u.perguntas + 1 end
  returning perguntas into v_n;
  return case when v_n > 20 then 'limite' else 'ok' end;
end;
$$;

create or replace function public.gabriel_ensinar(p_frase text, p_queria text, p_resposta text, p_versao text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_escopo text;
begin
  if v_uid is null then
    return 'sem-codigo';
  end if;
  select s.escopo into v_escopo
    from private.escala_codigo_sessao s join private.escala_codigo c on c.escopo=s.escopo and c.geracao=s.geracao and c.ativo
   where s.usuario = v_uid and s.vence_em > now() - interval '30 days'
   order by s.vence_em desc
   limit 1;
  if not found then
    return 'sem-codigo';
  end if;
  if coalesce(btrim(p_frase), '') = ''
     or length(p_frase) > 200
     or length(coalesce(p_queria, '')) > 200
     or length(coalesce(p_resposta, '')) > 300
     or length(coalesce(p_versao, '')) > 40 then
    return 'invalido';
  end if;
  if (select count(*) from private.gabriel_ensino e
       where e.usuario = v_uid and e.criado_em > now() - interval '24 hours') >= 20 then
    return 'limite';
  end if;
  delete from private.gabriel_ensino where criado_em < now() - interval '180 days';
  insert into private.gabriel_ensino (usuario, escopo, frase, queria, resposta, versao)
    values (v_uid, v_escopo, btrim(p_frase), nullif(btrim(coalesce(p_queria, '')), ''), p_resposta, p_versao);
  return 'ok';
end;
$$;

-- Comprovantes anteriores não comprovam o mínimo novo. O código e o histórico permanecem;
-- a conferência de FPRE deve ser repetida com a sessão ainda vigente.
update private.escala_codigo_sessao set fpre_validada_loja=null where fpre_validada_loja is not null;

commit;
