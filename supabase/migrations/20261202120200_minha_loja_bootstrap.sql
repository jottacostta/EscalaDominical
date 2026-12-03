-- Bootstrap self-service da loja do gestor (offline-first sync).
-- Um gestor recém-cadastrado no Auth não tem vínculo em `membro`, e a RLS de
-- `membro` só deixa admin inserir. Este RPC (SECURITY DEFINER) permite que o
-- próprio usuário autenticado crie a SUA primeira loja e vire gestor dela.
-- Idempotente: se já tem vínculo ativo, só devolve a loja atual (não cria outra).
-- Autor e autorização verificados no servidor (auth.uid()).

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

  -- Sem vínculo → cria a loja e vincula como gestor.
  v_nome := nullif(btrim(coalesce(p_nome,'')), '');
  if v_nome is null then raise exception 'Informe um nome para a loja'; end if;
  v_codigo := nullif(btrim(coalesce(p_codigo,'')), '');

  insert into public.loja(nome, codigo) values (v_nome, v_codigo) returning * into v_loja;
  insert into public.membro(user_id, loja_id, papel, ativo) values (auth.uid(), v_loja.id, 'gestor', true);

  return jsonb_build_object('id', v_loja.id, 'nome', v_loja.nome, 'codigo', v_loja.codigo, 'novo', true);
end;
$$;
revoke all on function public.minha_loja(text,text) from public, anon;
grant execute on function public.minha_loja(text,text) to authenticated;
