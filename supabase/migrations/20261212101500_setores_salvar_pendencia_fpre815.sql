-- Rascunhos enviados com divergência não alteram o cadastro nem o histórico publicado.
create table private.escala_setores_pendencia (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.loja(id),
  enviado_por uuid not null references auth.users(id) on delete cascade,
  setor text not null,
  ano int not null,
  mes int not null check (mes between 1 and 12),
  payload jsonb not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique(loja_id,enviado_por,setor,ano,mes)
);
alter table private.escala_setores_pendencia enable row level security;
revoke all on private.escala_setores_pendencia from public, anon, authenticated;

create function public.salvar_pendencia_setores(p_filial text,p_matriculas text[],p_payload jsonb,p_confirmado boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_codigo text := ltrim(btrim(p_filial),'0'); v_loja uuid; v_id uuid;
  v_uid uuid := auth.uid();
  v_setor text := btrim(p_payload#>>'{config,setor}');
  v_ano text := p_payload#>>'{config,ano}'; v_mes text := p_payload#>>'{config,mes}';
  v_mat text[]; v_total int; v_conhecidas int; v_equipe jsonb;
begin
  if p_confirmado is distinct from true or v_uid is null or
     (public.estado_fpre815_setores(p_filial)->>'status') is distinct from 'base-existente' then
    return jsonb_build_object('status','nao-enviada');
  end if;
  select id into strict v_loja from public.loja where codigo ~ '^[0-9]{1,6}$' and ltrim(codigo,'0')=v_codigo;
  if coalesce(cardinality(p_matriculas),0) not between 2 and 10000 or exists (
    select 1 from unnest(p_matriculas) t(m) where m is null or btrim(m) !~ '^[0-9]{1,20}$' or btrim(m) ~ '^0+$'
  ) then return jsonb_build_object('status','nao-enviada'); end if;
  select array_agg(distinct ltrim(btrim(m),'0')) into v_mat from unnest(p_matriculas) t(m);
  v_total:=cardinality(v_mat);
  select count(*) into v_conhecidas from private.escala_fpre815_base where loja_id=v_loja and matricula=any(v_mat);
  if v_conhecidas=0 or v_conhecidas>=v_total or exists (
    select 1 from private.escala_fpre815_base outra
      where outra.loja_id<>v_loja and outra.matricula=any(v_mat) and not exists (
        select 1 from private.escala_fpre815_base atual where atual.loja_id=v_loja and atual.matricula=outra.matricula
      )
  ) then return jsonb_build_object('status','nao-enviada'); end if;
  if p_payload->>'system' is distinct from 'SETORES' or length(p_payload::text)>3000000
    or ltrim(p_payload#>>'{config,filialFPRE}','0') is distinct from v_codigo
    or v_setor is null or length(v_setor) not between 1 and 200
    or v_ano is null or v_ano !~ '^[0-9]{4}$' or v_mes is null or v_mes !~ '^([0-9]|1[01])$'
    or jsonb_typeof(p_payload#>'{equipe,atual}') is distinct from 'array'
    or coalesce(jsonb_typeof(p_payload#>'{equipe,todas}'),'array') <> 'array'
  then return jsonb_build_object('status','nao-enviada'); end if;
  v_equipe:=(p_payload#>'{equipe,atual}')||coalesce(p_payload#>'{equipe,todas}','[]'::jsonb);
  if jsonb_array_length(p_payload#>'{equipe,atual}')=0 or exists (
    select 1 from jsonb_array_elements(v_equipe) t(pessoa)
    where nullif(ltrim(btrim(pessoa->>'matricula'),'0'),'') is null
      or not (ltrim(btrim(pessoa->>'matricula'),'0')=any(v_mat))
  ) or not private.codigo_setores_ativo(v_codigo)
  then return jsonb_build_object('status','nao-enviada'); end if;
  insert into private.escala_setores_pendencia(loja_id,enviado_por,setor,ano,mes,payload)
    values(v_loja,v_uid,v_setor,v_ano::int,v_mes::int+1,p_payload)
    on conflict(loja_id,enviado_por,setor,ano,mes) do update
      set payload=excluded.payload,atualizado_em=now()
    returning id into v_id;
  return jsonb_build_object('status','pendente','id',v_id);
end;
$$;
revoke all on function public.salvar_pendencia_setores(text,text[],jsonb,boolean) from public, anon, authenticated;
grant execute on function public.salvar_pendencia_setores(text,text[],jsonb,boolean) to authenticated;
