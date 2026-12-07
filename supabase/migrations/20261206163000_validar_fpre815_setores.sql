-- Setores: a autorização vem da sessão; a planilha só indica a filial.
-- A base é carregada por processo administrativo confiável, nunca pelo importador.
begin;

create table if not exists private.escala_fpre815_base (
  loja_id uuid not null references public.loja(id) on delete cascade,
  matricula text not null check (matricula ~ '^[1-9][0-9]{0,19}$'),
  primary key (loja_id, matricula)
);
revoke all on private.escala_fpre815_base from public, anon, authenticated;
alter table private.escala_fpre815_base enable row level security;

create or replace function public.validar_fpre815_setores(
  p_filial text, p_matriculas text[]
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_codigo text;
  v_loja uuid;
  v_candidatas uuid[];
  v_total integer;
  v_conhecidas integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('status','sem-autorizacao');
  end if;
  if p_filial is null or btrim(p_filial) !~ '^[0-9]{1,6}$' or btrim(p_filial) ~ '^0+$' then
    return jsonb_build_object('status','filial-invalida');
  end if;
  v_codigo := ltrim(btrim(p_filial),'0');
  select array_agg(l.id) into v_candidatas
  from public.loja l
  where l.codigo ~ '^[0-9]{1,6}$'
    and ltrim(l.codigo,'0') = v_codigo
    and private.membro_da(l.id);
  if coalesce(cardinality(v_candidatas),0) <> 1 then
    return jsonb_build_object('status','sem-autorizacao');
  end if;
  v_loja := v_candidatas[1];

  if coalesce(cardinality(p_matriculas),0) not between 1 and 10000
    or exists(select 1 from unnest(p_matriculas) as m(matricula)
              where m.matricula is null or btrim(m.matricula) !~ '^[0-9]{1,20}$'
                 or btrim(m.matricula) ~ '^0+$') then
    return jsonb_build_object('status','arquivo-invalido');
  end if;
  if not exists(select 1 from private.escala_fpre815_base b where b.loja_id=v_loja) then
    return jsonb_build_object('status','revisao-necessaria');
  end if;

  select count(*), count(b.matricula) into v_total, v_conhecidas
  from (select distinct ltrim(btrim(m),'0') as matricula from unnest(p_matriculas) as t(m)) a
  left join private.escala_fpre815_base b on b.loja_id=v_loja and b.matricula=a.matricula;

  -- Não consulta outras filiais nem devolve nomes, matrículas ou quantidades.
  if v_conhecidas=0 then
    return jsonb_build_object('status','filial-invalida');
  elsif v_conhecidas<v_total then
    return jsonb_build_object('status','revisao-necessaria');
  end if;
  return jsonb_build_object('status','valido','loja_id',v_loja);
end;
$$;
revoke all on function public.validar_fpre815_setores(text,text[]) from public, anon;
grant execute on function public.validar_fpre815_setores(text,text[]) to authenticated;
commit;
