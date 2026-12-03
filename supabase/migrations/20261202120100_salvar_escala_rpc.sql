-- RPC idempotente de gravação do histórico (padrão offline-first do `validade`).
-- O retry da fila offline não duplica: payload idêntico → sucesso sem reescrever;
-- conteúdo diferente → last-write-wins (guarda a versão anterior na auditoria).
-- Autor e autorização verificados no servidor (auth.uid() + private.membro_da).

create or replace function public.salvar_escala(
  p_id text, p_loja_id uuid, p_app text, p_setor text,
  p_ano int, p_mes int, p_payload jsonb, p_versao text default null, p_device text default null
) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_exist public.escala_historico%rowtype; v_setor text; v_id text;
begin
  if auth.uid() is null then raise exception 'Autenticação obrigatória'; end if;
  v_id := btrim(coalesce(p_id,''));
  if v_id = '' or p_loja_id is null or p_payload is null then
    raise exception 'Informe identificador, loja e conteúdo';
  end if;
  if p_app is null or p_app not in ('setores','encarregados') then raise exception 'App inválido'; end if;
  if p_ano is null or p_mes is null or p_mes < 1 or p_mes > 12 then raise exception 'Ano/mês inválidos'; end if;
  if not private.membro_da(p_loja_id) then raise exception 'Sem acesso a esta loja'; end if;
  v_setor := nullif(btrim(coalesce(p_setor,'')), '');

  -- Serializa retries do mesmo ID antes de consultar/gravar.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('salvar_escala|'||v_id, 0));
  select * into v_exist from public.escala_historico where id = v_id for update;

  if found then
    -- idempotência: mesmo conteúdo → sucesso sem reescrever
    if v_exist.loja_id = p_loja_id and v_exist.app = p_app and v_exist.ano = p_ano and v_exist.mes = p_mes
       and coalesce(v_exist.setor,'') = coalesce(v_setor,'') and v_exist.payload = p_payload then
      return jsonb_build_object('id', v_exist.id, 'status', 'sem-mudanca', 'updated_at', v_exist.updated_at);
    end if;
    -- conteúdo diferente → guarda a versão anterior e sobrescreve (last-write-wins)
    insert into public.escala_historico_audit(escala_id,loja_id,app,setor,ano,mes,payload,versao_app,device_id,actor,acao)
      values(v_exist.id,v_exist.loja_id,v_exist.app,v_exist.setor,v_exist.ano,v_exist.mes,v_exist.payload,v_exist.versao_app,v_exist.device_id,auth.uid(),'substituido');
    update public.escala_historico
      set payload=p_payload, versao_app=p_versao, device_id=p_device,
          loja_id=p_loja_id, app=p_app, setor=v_setor, ano=p_ano, mes=p_mes
      where id = v_id;
    return jsonb_build_object('id', v_id, 'status', 'atualizado');
  end if;

  insert into public.escala_historico(id,loja_id,app,setor,ano,mes,payload,versao_app,device_id)
    values(v_id,p_loja_id,p_app,v_setor,p_ano,p_mes,p_payload,p_versao,p_device);
  insert into public.escala_historico_audit(escala_id,loja_id,app,setor,ano,mes,payload,versao_app,device_id,actor,acao)
    values(v_id,p_loja_id,p_app,v_setor,p_ano,p_mes,p_payload,p_versao,p_device,auth.uid(),'criado');
  return jsonb_build_object('id', v_id, 'status', 'criado');
end;
$$;
revoke all on function public.salvar_escala(text,uuid,text,text,int,int,jsonb,text,text) from public, anon;
grant execute on function public.salvar_escala(text,uuid,text,text,int,int,jsonb,text,text) to authenticated;
