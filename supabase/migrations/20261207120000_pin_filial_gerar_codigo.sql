-- Frente 1a: PIN de admin por filial + o Gabriel gera o código único de 1h.
-- Objetivo: destravar a geração do código dentro do app, SEM pôr o segredo HMAC no cliente.
--   - O app (login anônimo) chama gerar_codigo_setores(filial, PIN); o servidor confere o PIN
--     (hash bcrypt, com trava anti-força-bruta) e, se bater, emite o código normal de 1 hora.
--   - O PIN é um segredo de menor valor: só emite um código de 1h e tem trava. A chave HMAC
--     continua exclusivamente no servidor.
--   - Gestão do PIN (definir/trocar/revogar) é feita SÓ pela ferramenta "validade", por um
--     caminho assinado por HMAC (igual à ponte do código). O app nunca define nem lê o PIN.
-- NÃO inclui uso único do código: essa mudança mexe no núcleo do resgate e vai junto da V372
-- (senão quebraria a gravação manual, que hoje re-pede o código). Aqui só a parte segura e
-- independente. Assinado: Claude.
begin;

-- 1) PIN por filial, guardado SÓ como hash (bcrypt). Nunca em claro, nunca lido pelo app.
create table if not exists private.escala_admin_pin (
  escopo text primary key check (escopo ~ '^[1-9][0-9]{0,5}$'),
  pin_hash text not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
revoke all on private.escala_admin_pin from public, anon, authenticated;
alter table private.escala_admin_pin enable row level security;

-- 2) Trava anti-força-bruta do PIN, por usuário (mesmo molde do resgate do código).
create table if not exists private.escala_pin_tentativa (
  usuario uuid primary key,
  janela timestamptz not null default now(),
  tentativas integer not null default 0
);
revoke all on private.escala_pin_tentativa from public, anon, authenticated;
alter table private.escala_pin_tentativa enable row level security;

-- 3) O Gabriel gera o código: confere o PIN no servidor, trava, e emite o código de 1h.
create or replace function public.gerar_codigo_setores(p_filial text, p_pin text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_filial text := ltrim(btrim(coalesce(p_filial,'')),'0');
  v_pin text := btrim(coalesce(p_pin,''));
  v_hash text;
  v_count integer;
begin
  -- Só o app (login anônimo) chama; mesma porta do resgate do código.
  if v_uid is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
    return jsonb_build_object('status','sem-autorizacao');
  end if;
  if v_filial !~ '^[1-9][0-9]{0,5}$' then
    return jsonb_build_object('status','filial-invalida');
  end if;
  if length(v_pin) < 6 then
    return jsonb_build_object('status','pin-invalido');
  end if;

  -- Trava: até 8 tentativas por janela de 15 min, por usuário.
  insert into private.escala_pin_tentativa(usuario,janela,tentativas) values(v_uid,now(),1)
    on conflict(usuario) do update set
      tentativas=case when escala_pin_tentativa.janela<=now()-interval '15 minutes' then 1 else least(escala_pin_tentativa.tentativas+1,9) end,
      janela=case when escala_pin_tentativa.janela<=now()-interval '15 minutes' then now() else escala_pin_tentativa.janela end
    returning tentativas into v_count;
  if v_count>8 then return jsonb_build_object('status','aguarde'); end if;

  select pin_hash into v_hash from private.escala_admin_pin where escopo=v_filial;
  if v_hash is null then
    return jsonb_build_object('status','sem-pin');
  end if;
  if extensions.crypt(v_pin, v_hash) is distinct from v_hash then
    return jsonb_build_object('status','pin-invalido');
  end if;

  -- PIN certo: limpa a trava e emite o código (devolve status/codigo/expira_em).
  delete from private.escala_pin_tentativa where usuario=v_uid;
  return private.admin_codigos_setores('emitir', v_filial);
end;
$$;
revoke all on function public.gerar_codigo_setores(text,text) from public, anon;
grant execute on function public.gerar_codigo_setores(text,text) to authenticated;

-- 4) Caminho assinado p/ a ferramenta "validade" definir/revogar o PIN (igual à ponte do código).
-- Conteúdo canônico assinado (o "validade" precisa montar IGUAL antes de assinar):
--   'setores-pin-v1|' || acao || '|' || filial || '|' || pin || '|' || ator || '|' || ts || '|' || nonce
--   onde: filial = só dígitos, sem zeros à esquerda; pin = aparado (btrim); revogar usa pin vazio.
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
     (p_acao='definir' and length(v_pin) < 6)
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
