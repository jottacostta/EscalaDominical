begin;
create table private.escala_setores_pendencia (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.loja(id),
  fpre_hash bytea not null,
  enviado_por uuid not null,
  setor text not null,
  ano int not null,
  mes int not null check (mes between 1 and 12),
  payload jsonb not null,
  atualizado_em timestamptz not null default now(),
  unique(loja_id,fpre_hash,setor,ano,mes)
);
alter table private.escala_setores_pendencia enable row level security;
revoke all on private.escala_setores_pendencia from public,anon,authenticated;

-- A pendência não habilita leituras do histórico confirmado nem cadastra matrículas.
create function private.escopo_pendencia_setores(p_filial text,p_matriculas text[])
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
revoke all on function private.escopo_pendencia_setores(text,text[]) from public,anon,authenticated;

create function public.salvar_pendencia_setores(p_filial text,p_matriculas text[],p_payload jsonb,p_confirmado boolean)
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
  if not found or v_escopo.conhecidas>=cardinality(v_escopo.matriculas) then return jsonb_build_object('status','nao-enviada'); end if;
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
  insert into private.escala_setores_pendencia(loja_id,fpre_hash,enviado_por,setor,ano,mes,payload)
    values(v_escopo.loja,v_escopo.igualdade,auth.uid(),v_setor,v_ano::int,v_mes::int+1,p_payload-'historico')
    on conflict(loja_id,fpre_hash,setor,ano,mes) do update
      set payload=excluded.payload,enviado_por=excluded.enviado_por,atualizado_em=now()
    returning id into v_id;
  return jsonb_build_object('status','pendente','id',v_id);
end;
$$;
revoke all on function public.salvar_pendencia_setores(text,text[],jsonb,boolean) from public,anon,authenticated;
grant execute on function public.salvar_pendencia_setores(text,text[],jsonb,boolean) to authenticated;

create function public.abrir_pendencias_setores(p_filial text,p_matriculas text[],p_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_escopo record; v_payload jsonb; v_itens jsonb;
begin
  select * into v_escopo from private.escopo_pendencia_setores(p_filial,p_matriculas);
  if not found then return jsonb_build_object('status','sem-acesso'); end if;
  if p_id is not null then
    select r.payload into v_payload from private.escala_setores_pendencia r
      where r.id=p_id and r.loja_id=v_escopo.loja and r.fpre_hash=v_escopo.igualdade;
    return jsonb_build_object('status','ok','payload',v_payload);
  end if;
  select coalesce(jsonb_agg(to_jsonb(r) order by r.ano desc,r.mes desc,r.setor),'[]'::jsonb) into v_itens
  from (select p.id,p.setor,p.ano,p.mes,true as pendente from private.escala_setores_pendencia p
    where p.loja_id=v_escopo.loja and p.fpre_hash=v_escopo.igualdade
    order by p.ano desc,p.mes desc,p.setor limit 100) r;
  return jsonb_build_object('status','ok','itens',v_itens);
end;
$$;
revoke all on function public.abrir_pendencias_setores(text,text[],uuid) from public,anon,authenticated;
grant execute on function public.abrir_pendencias_setores(text,text[],uuid) to authenticated;
commit;
