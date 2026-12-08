-- Aplique somente depois de publicar o Setores que reaproveita a sessão ativa.
begin;

alter table private.escala_codigo add column if not exists resgatado_em timestamptz;

-- Se um código ainda em circulação já abriu uma sessão, não permita mais resgates.
update private.escala_codigo c set resgatado_em=now()
  where c.resgatado_em is null and c.ativo and coalesce(c.expira_em,'infinity'::timestamptz)>now()
    and exists(select 1 from private.escala_codigo_sessao s
      where s.escopo=c.escopo and s.geracao=c.geracao);

CREATE OR REPLACE FUNCTION private.emitir_codigo_setores(p_escopo text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_codigo text:=encode(extensions.gen_random_bytes(16),'hex');
begin
  if p_escopo is null or p_escopo !~ '^[1-9][0-9]{0,5}$' then raise exception 'Filial inválida'; end if;
  insert into private.escala_codigo(escopo,hash,expira_em)
    values(p_escopo,extensions.digest(v_codigo,'sha256'),now()+interval '1 hour')
    on conflict(escopo) do update set hash=excluded.hash,geracao=gen_random_uuid(),ativo=true,emitido_em=now(),expira_em=excluded.expira_em,resgatado_em=null;
  return v_codigo;
end;
$function$;

CREATE OR REPLACE FUNCTION public.resgatar_codigo_setores(p_escopo text, p_codigo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  update private.escala_codigo c
    set resgatado_em=now()
    where c.escopo=p_escopo and c.ativo and coalesce(c.expira_em,'infinity'::timestamptz)>now()
      and c.hash=extensions.digest(v_limpo,'sha256') and c.resgatado_em is null
    returning c.geracao,coalesce(c.expira_em,'infinity'::timestamptz) into v_geracao,v_expira;
  if v_geracao is null then return jsonb_build_object('status','codigo-invalido'); end if;
  insert into private.escala_codigo_sessao(usuario,escopo,geracao,vence_em) values(v_uid,p_escopo,v_geracao,v_expira)
    on conflict(usuario,escopo) do update set geracao=excluded.geracao,vence_em=excluded.vence_em,fpre_validada_loja=null;
  delete from private.escala_codigo_tentativa where usuario=v_uid;
  return jsonb_build_object('status','valido');
end;
$function$;

-- A função mantém a checagem da sessão anônima e a trava por usuário.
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
  v_count integer;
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
  select pin_hash into v_hash from private.escala_admin_pin where escopo=v_filial;
  if v_hash is null then
    return jsonb_build_object('status',case when v_count>=8 then 'aguarde' else 'sem-pin' end);
  end if;
  if extensions.crypt(v_pin, v_hash) is distinct from v_hash then
    return jsonb_build_object('status',case when v_count>=8 then 'aguarde' else 'pin-invalido' end);
  end if;
  delete from private.escala_pin_tentativa where usuario=v_uid;
  return private.admin_codigos_setores('emitir', v_filial);
end;
$function$;

create or replace function public.definir_pin_setores(
  p_acao text, p_filial text, p_pin text, p_ator uuid, p_ts bigint, p_nonce uuid, p_assinatura text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_segredo text; v_esperado bytea; v_conteudo text;
  v_filial text := ltrim(btrim(coalesce(p_filial,'')),'0');
  v_pin text := btrim(coalesce(p_pin,''));
begin
  if p_acao is null or p_acao not in ('definir','revogar') or p_ator is null or p_nonce is null or
     p_ts is null or abs(extract(epoch from now())-p_ts)>60 or p_assinatura is null or p_assinatura !~ '^[0-9a-f]{64}$' or
     v_filial !~ '^[1-9][0-9]{0,5}$' or
     (p_acao='definir' and v_pin !~ '^[0-9]{6}$')
  then return jsonb_build_object('status','sem-autorizacao'); end if;

  select segredo_hex into v_segredo from private.escala_ponte_validade where id=true;
  if v_segredo is null then return jsonb_build_object('status','indisponivel'); end if;

  v_conteudo:='setores-pin-v1|'||p_acao||'|'||v_filial||'|'||v_pin||'|'||p_ator||'|'||p_ts||'|'||p_nonce;
  v_esperado:=extensions.hmac(convert_to(v_conteudo,'UTF8'),decode(v_segredo,'hex'),'sha256');
  -- Dupla autenticação com a própria chave antes de comparar; não compara a assinatura bruta.
  if extensions.hmac(v_esperado,decode(v_segredo,'hex'),'sha256') <>
     extensions.hmac(decode(p_assinatura,'hex'),decode(v_segredo,'hex'),'sha256')
  then return jsonb_build_object('status','sem-autorizacao'); end if;

  -- Anti-replay: o mesmo nonce não vale duas vezes (reusa a tabela de eventos da ponte).
  insert into private.escala_ponte_evento(nonce,ator_validade,acao,filial)
    values(p_nonce,p_ator,'pin-'||p_acao,v_filial) on conflict do nothing;
  if not found then return jsonb_build_object('status','sem-autorizacao'); end if;

  if p_acao='definir' then
    insert into private.escala_admin_pin(escopo,pin_hash,atualizado_em,atualizado_por)
      values(v_filial, extensions.crypt(v_pin, extensions.gen_salt('bf')), now(), p_ator)
      on conflict(escopo) do update set pin_hash=excluded.pin_hash, atualizado_em=now(), atualizado_por=excluded.atualizado_por;
    return jsonb_build_object('status','valido');
  end if;

  -- revogar: some com o PIN; gerar_codigo passa a responder 'sem-pin'.
  delete from private.escala_admin_pin where escopo=v_filial;
  return jsonb_build_object('status','valido');
end;
$$;
revoke all on function public.definir_pin_setores(text,text,text,uuid,bigint,uuid,text) from public, authenticated;
grant execute on function public.definir_pin_setores(text,text,text,uuid,bigint,uuid,text) to anon;

commit;
