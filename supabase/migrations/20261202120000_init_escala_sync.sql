-- EscalaDominical — sync do histórico no Supabase (Opção A: offline-first).
-- Espelha os padrões do projeto `validade`: schema `private`, helpers SECURITY DEFINER,
-- RLS por loja, SEM delete físico (o histórico é preservado) e auditoria server-side.
-- NÃO aplicar em produção sem autorização explícita de JottaCostta
-- (ver docs/DESIGN_SUPABASE_SYNC.md e AGENTS.md).

create extension if not exists pgcrypto;  -- gen_random_uuid()

create schema if not exists private;
grant usage on schema private to authenticated;

-- Lojas atendidas pela gestão.
create table if not exists public.loja (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  codigo text unique,
  created_at timestamptz not null default now()
);

-- Vínculo gestor → loja. papel 'gestor' (loja) ou 'admin' (escopo global).
create table if not exists public.membro (
  user_id uuid not null references auth.users(id) on delete cascade,
  loja_id uuid not null references public.loja(id) on delete cascade,
  papel text not null default 'gestor' check (papel in ('gestor','admin')),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, loja_id)
);

-- Helpers de autorização (definidos no servidor; não confiar no payload do cliente).
create or replace function private.eh_admin()
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.membro m where m.user_id=auth.uid() and m.papel='admin' and m.ativo);
$$;
revoke all on function private.eh_admin() from public, anon;
grant execute on function private.eh_admin() to authenticated;

create or replace function private.membro_da(loja uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.eh_admin() or exists(
    select 1 from public.membro m where m.loja_id=loja and m.user_id=auth.uid() and m.ativo
  );
$$;
revoke all on function private.membro_da(uuid) from public, anon;
grant execute on function private.membro_da(uuid) to authenticated;

-- Histórico mensal por app/loja/setor/ano/mês (o mesmo conteúdo do Historico_*.json).
create table if not exists public.escala_historico (
  id text primary key,                       -- gerado no cliente: app|loja|setor|ano-mes
  loja_id uuid not null references public.loja(id) on delete cascade,
  app text not null check (app in ('setores','encarregados')),
  setor text,                                -- nulo no Encarregados
  ano int not null,
  mes int not null check (mes between 1 and 12),
  payload jsonb not null,
  versao_app text,
  device_id text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- UNIQUE tratando setor nulo (Encarregados) como '' para não duplicar o mês.
create unique index if not exists escala_historico_chave
  on public.escala_historico (app, loja_id, coalesce(setor,''), ano, mes);
create index if not exists escala_historico_loja on public.escala_historico (loja_id);

-- Auditoria: guarda a versão anterior a cada gravação (rastreabilidade).
create table if not exists public.escala_historico_audit (
  id bigint generated always as identity primary key,
  escala_id text,
  loja_id uuid,
  app text, setor text, ano int, mes int,
  payload jsonb,
  versao_app text, device_id text,
  actor uuid,
  acao text,
  at timestamptz not null default now()
);

alter table public.loja enable row level security;
alter table public.membro enable row level security;
alter table public.escala_historico enable row level security;
alter table public.escala_historico_audit enable row level security;

-- Loja: membro/admin lê.
drop policy if exists loja_sel on public.loja;
create policy loja_sel on public.loja for select to authenticated
  using (private.membro_da(id));

-- Membro: o próprio vínculo; admin vê todos. Escrita de vínculo só por admin.
drop policy if exists membro_sel on public.membro;
create policy membro_sel on public.membro for select to authenticated
  using (user_id = auth.uid() or private.eh_admin());
drop policy if exists membro_ins on public.membro;
create policy membro_ins on public.membro for insert to authenticated with check (private.eh_admin());
drop policy if exists membro_upd on public.membro;
create policy membro_upd on public.membro for update to authenticated
  using (private.eh_admin()) with check (private.eh_admin());

-- Histórico: só membros da loja (ou admin). Sem DELETE físico.
drop policy if exists escala_sel on public.escala_historico;
create policy escala_sel on public.escala_historico for select to authenticated
  using (private.membro_da(loja_id));
drop policy if exists escala_ins on public.escala_historico;
create policy escala_ins on public.escala_historico for insert to authenticated
  with check (private.membro_da(loja_id));
drop policy if exists escala_upd on public.escala_historico;
create policy escala_upd on public.escala_historico for update to authenticated
  using (private.membro_da(loja_id)) with check (private.membro_da(loja_id));
revoke delete on public.escala_historico from authenticated;

-- Auditoria: membro da loja lê; escrita é server-side (RPC).
drop policy if exists escala_audit_sel on public.escala_historico_audit;
create policy escala_audit_sel on public.escala_historico_audit for select to authenticated
  using (private.membro_da(loja_id));

grant select on public.loja to authenticated;
grant select on public.membro to authenticated;
grant select, insert, update on public.escala_historico to authenticated;
grant select on public.escala_historico_audit to authenticated;

-- Carimba autoria/updated no servidor (o cliente não define isso).
create or replace function private.escala_stamp()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.updated_by := coalesce(auth.uid(), new.updated_by);
    new.created_at := now(); new.updated_at := now();
  elsif tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_by := coalesce(auth.uid(), new.updated_by);
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function private.escala_stamp() from public, anon, authenticated;
drop trigger if exists escala_stamp_tg on public.escala_historico;
create trigger escala_stamp_tg before insert or update on public.escala_historico
  for each row execute function private.escala_stamp();
