-- V382 [Claude] — "Não era isso? Me ensine": o Gabriel guarda frases que não entendeu, para o dono ensiná-lo depois.
-- Quem envia: só o aparelho que entrou com o código do setor nos últimos 30 dias (mesma regra de gabriel_qwen_liberar).
-- O app troca nomes e matrículas da equipe por [pessoa] e [matrícula] ANTES de enviar. Nada de PIN, código ou escala.
-- Limite: 20 envios em 24 h por aparelho. Guarda por 180 dias (a própria função apaga o que passou disso).
-- Assinado: Claude.
begin;

create table if not exists private.gabriel_ensino (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  usuario uuid not null references auth.users(id) on delete cascade,
  escopo text,
  frase text not null,
  queria text,
  resposta text,
  versao text
);
create index if not exists gabriel_ensino_usuario_criado on private.gabriel_ensino (usuario, criado_em);
alter table private.gabriel_ensino enable row level security;
revoke all on private.gabriel_ensino from public, anon, authenticated;

create or replace function public.gabriel_ensinar(p_frase text, p_queria text, p_resposta text, p_versao text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_escopo text;
begin
  if v_uid is null then
    return 'sem-codigo';
  end if;
  select s.escopo into v_escopo
    from private.escala_codigo_sessao s
   where s.usuario = v_uid and s.vence_em > now() - interval '30 days'
   order by s.vence_em desc
   limit 1;
  if not found then
    return 'sem-codigo';
  end if;
  if coalesce(btrim(p_frase), '') = ''
     or length(p_frase) > 200
     or length(coalesce(p_queria, '')) > 200
     or length(coalesce(p_resposta, '')) > 300
     or length(coalesce(p_versao, '')) > 40 then
    return 'invalido';
  end if;
  if (select count(*) from private.gabriel_ensino e
       where e.usuario = v_uid and e.criado_em > now() - interval '24 hours') >= 20 then
    return 'limite';
  end if;
  delete from private.gabriel_ensino where criado_em < now() - interval '180 days';
  insert into private.gabriel_ensino (usuario, escopo, frase, queria, resposta, versao)
    values (v_uid, v_escopo, btrim(p_frase), nullif(btrim(coalesce(p_queria, '')), ''), p_resposta, p_versao);
  return 'ok';
end;
$$;

revoke all on function public.gabriel_ensinar(text, text, text, text) from public, anon;
grant execute on function public.gabriel_ensinar(text, text, text, text) to authenticated;

commit;
