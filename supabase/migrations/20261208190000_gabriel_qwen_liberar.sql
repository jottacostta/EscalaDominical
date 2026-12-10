-- V381 [Claude] — Gabriel pede ajuda à IA do PC (Qwen): quem pode usar e quantas vezes.
-- A função gabriel-interpretar (Edge Function) chama gabriel_qwen_liberar() com o token de quem pergunta.
-- Só libera o aparelho que já entrou com o código do setor (sessão em private.escala_codigo_sessao)
-- nos últimos 30 dias, e no máximo 20 perguntas por hora por aparelho. Não grava o texto das perguntas.
-- Assinado: Claude.
begin;

create table if not exists private.gabriel_qwen_uso (
  usuario uuid primary key references auth.users(id) on delete cascade,
  janela timestamptz not null,
  perguntas integer not null
);
alter table private.gabriel_qwen_uso enable row level security;
revoke all on private.gabriel_qwen_uso from public, anon, authenticated;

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
    select 1 from private.escala_codigo_sessao s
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

revoke all on function public.gabriel_qwen_liberar() from public, anon;
grant execute on function public.gabriel_qwen_liberar() to authenticated;

commit;
