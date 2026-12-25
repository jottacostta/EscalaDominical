begin;
-- PDF pode trazer matrículas novas; guardar como pendência sem cadastrá-las.
-- A abertura continua usando o hash da FPRE815 original, não exige o PDF outra vez.
create function public.salvar_pendencia_moavi_setores(p_filial text,p_matriculas text[],p_payload jsonb,p_confirmado boolean)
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
  if not found or (v_base.conhecidas>=cardinality(v_base.matriculas) and not exists(select 1 from unnest(v_pdf) m where not m=any(v_base.matriculas))) then return jsonb_build_object('status','nao-enviada'); end if;
  if jsonb_array_length(p_payload#>'{equipe,atual}')=0 or exists (
    select 1 from jsonb_array_elements((p_payload#>'{equipe,atual}')||coalesce(p_payload#>'{equipe,todas}','[]'::jsonb)||coalesce(p_payload#>'{loja,quadro}','[]'::jsonb)) t(pessoa)
    where (ltrim(btrim(pessoa->>'matricula'),'0')=any(v_uniao.matriculas)) is distinct from true
  ) then return jsonb_build_object('status','nao-enviada'); end if;
  insert into private.escala_setores_pendencia(loja_id,fpre_hash,enviado_por,setor,ano,mes,payload)
    values(v_base.loja,v_base.igualdade,auth.uid(),v_setor,v_ano::int,v_mes::int+1,p_payload-'historico')
    on conflict(loja_id,fpre_hash,setor,ano,mes) do update
    set payload=excluded.payload,enviado_por=excluded.enviado_por,atualizado_em=now()
    returning id into v_id;
  return jsonb_build_object('status','pendente','id',v_id);
end;
$$;
revoke all on function public.salvar_pendencia_moavi_setores(text,text[],jsonb,boolean) from public,anon,authenticated;
grant execute on function public.salvar_pendencia_moavi_setores(text,text[],jsonb,boolean) to authenticated;
commit;
