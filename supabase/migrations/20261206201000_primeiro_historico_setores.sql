begin;

-- Filiais do Setores são atribuídas ao RH/gerência no app_metadata pelo administrador.
-- A planilha e o cadastro self-service legado não podem conceder esse acesso.
create or replace function private.filial_setores_autorizada(p_codigo text)
returns boolean language sql stable security definer set search_path=''
as $$
  select coalesce((
    select (u.raw_app_meta_data->'escala_setores_filiais') ? p_codigo
    from auth.users u where u.id=auth.uid()
  ),false);
$$;
revoke all on function private.filial_setores_autorizada(text) from public, anon, authenticated;

create or replace function private.acesso_historico_setores(p_loja uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(select 1 from public.loja l where l.id=p_loja
    and private.filial_setores_autorizada(ltrim(l.codigo,'0'))
    and exists(select 1 from private.escala_fpre815_base b where b.loja_id=l.id));
$$;
revoke all on function private.acesso_historico_setores(uuid) from public, anon;
grant execute on function private.acesso_historico_setores(uuid) to authenticated;

-- As políticas restritivas também cobrem acesso direto à API; Encarregados não muda.
create policy setores_vinculo_historico on public.escala_historico
  as restrictive for all to authenticated
  using (app <> 'setores' or private.acesso_historico_setores(loja_id))
  with check (app <> 'setores' or private.acesso_historico_setores(loja_id));
create policy setores_vinculo_auditoria on public.escala_historico_audit
  as restrictive for all to authenticated
  using (app <> 'setores' or private.acesso_historico_setores(loja_id))
  with check (app <> 'setores' or private.acesso_historico_setores(loja_id));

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
  if not private.filial_setores_autorizada(v_codigo) then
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
  insert into public.membro(user_id,loja_id,papel,ativo) values(auth.uid(),v_loja,'gestor',true)
    on conflict(user_id,loja_id) do update set ativo=true;
  insert into private.escala_fpre815_base(loja_id,matricula)
    select distinct v_loja,ltrim(btrim(m),'0') from unnest(p_matriculas) as t(m);
  insert into private.escala_setores_inicio(loja_id,criado_por) values(v_loja,auth.uid());
  return jsonb_build_object('status','valido','loja_id',v_loja);
end;
$$;
revoke all on function public.iniciar_fpre815_setores(text,text[],boolean) from public, anon;
grant execute on function public.iniciar_fpre815_setores(text,text[],boolean) to authenticated;

-- Preserva a validação de matrículas original, mas exige também a autorização administrativa.
alter function public.validar_fpre815_setores(text,text[]) set schema private;
revoke all on function private.validar_fpre815_setores(text,text[]) from public, anon, authenticated;
create function public.validar_fpre815_setores(p_filial text,p_matriculas text[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_estado jsonb; v_loja uuid;
begin
  v_estado:=public.estado_fpre815_setores(p_filial);
  if v_estado->>'status'<>'base-existente' then return v_estado; end if;
  select id into v_loja from public.loja where codigo ~ '^[0-9]{1,6}$' and ltrim(codigo,'0')=ltrim(btrim(p_filial),'0');
  -- A primeira matrícula já foi conferida na inscrição da filial; novos membros
  -- recebem acesso por administração, nunca pela edição de uma planilha.
  if not private.membro_da(v_loja) then return jsonb_build_object('status','sem-autorizacao'); end if;
  return private.validar_fpre815_setores(p_filial,p_matriculas);
end;
$$;
revoke all on function public.validar_fpre815_setores(text,text[]) from public, anon;
grant execute on function public.validar_fpre815_setores(text,text[]) to authenticated;

commit;
