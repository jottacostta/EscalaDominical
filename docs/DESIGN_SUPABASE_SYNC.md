# Design — Sync do histórico no Supabase (Opção A: offline-first)

> **Status:** proposta para aprovação do Jonatas. **Nada é construído antes do aval.**
> Data: 02/12/2026 · Autor: Claude (Encarregado) · Padrão reaproveitado do projeto `validade`.
> **Não commitado ainda** — arquivo de trabalho para revisão.

## 1. Intenção e porquê
Hoje o histórico das escalas (Setores e Encarregados) vive só em `localStorage` + arquivos `Historico_*.json` no aparelho. Se o aparelho quebra ou troca, o histórico se perde, e não dá pra abrir a escala em outro aparelho. Queremos um **backend em Supabase** que faça **backup e sincronização** do histórico entre aparelhos do mesmo gestor — **mantendo o app offline-first** (funciona igual sem internet).

## 2. Objetivos
- Backup automático do histórico mensal no Supabase quando houver internet.
- Restaurar o histórico num aparelho novo após login.
- Sincronizar entre aparelhos do mesmo gestor.
- **Login por gestor** (Supabase Auth, e-mail+senha) com **RLS por loja**.
- Zero mudança no uso offline: sem internet, o app funciona exatamente como hoje.

## 3. Não-objetivos / anti-objetivos (v1)
- **Não** virar online (o local continua a fonte de verdade; Supabase é backup/sync).
- **Não** colaboração em tempo real nem multiusuário editando a mesma escala junto.
- **Não** migrar dados do validade nem reusar o banco dele (projeto novo, isolado).
- **Não** mexer no motor da escala, na auditoria nem na geração.
- **Não** exigir login pra usar o app (login é opcional, habilita o sync).
- **Não** remover nem mudar o histórico em JSON: o **"guardar histórico" / "abrir histórico guardado"** (`Historico_*.json`) continua **igual**. O Supabase é **adicional** e guarda o mesmo conteúdo — o app passa a ter **duas formas** de preservar o histórico: arquivo JSON manual (offline, como hoje) **e** nuvem automática (Supabase).

## 4. Restrições
- App é HTML único editado em camadas de versão (sem build como o validade) → o Supabase entra como **uma camada nova** (`<script>` que carrega `@supabase/supabase-js` por CDN e faz o sync). `supaUrl` + chave anônima (pública, protegida por RLS) ficam numa config no topo da camada.
- **Privacidade/LGPD:** o payload tem **matrícula e nome** (dado pessoal). RLS garante que só membros da loja leem; Supabase cifra em repouso; **nunca** PII no repositório/testes/logs (usar dados fictícios). Definir região do projeto e política de retenção.
- **Governança (regra do validade/EscalaDominical):** projeto Supabase do Jonatas; migrations versionadas; **nenhuma migration de produção nem merge sem autorização explícita** dele; autorização validada no servidor (RLS/RPC), não só na tela.

## 5. Abordagens consideradas
- **A — offline-first + Supabase de sync (ESCOLHIDA).** App igual hoje; Supabase faz backup/sync por trás. Baixo risco, preserva o offline. 
- B — online completo (como o validade): redesenho total, login obrigatório, tudo no banco. Descartada por ora (muito trabalho, perde o puro offline).
- Reusar o banco do validade: descartada — acopla e arrisca a produção do validade. Projeto novo isolado.

## 6. Desenho decidido

### 6.1 Auth
- Supabase Auth (e-mail + senha). Tela de login simples na camada nova; o app segue usável sem login.
- Tabela de associação `membro` (user_id → loja_id, papel) + helpers `private.membro_da(loja_id)` / `private.tem_escopo_global()` — **copiados do validade** (`matriz_papeis_ownership_rls`).

### 6.2 Modelo de dados (projeto novo)
- `public.loja` (id uuid, nome, codigo).
- `public.membro` (user_id, loja_id, papel, ativo).
- `public.escala_historico`:
  - `id text` (gerado no cliente: `app|loja|setor|ano-mes`), **PK**;
  - `loja_id uuid`, `app text` ('setores'|'encarregados'), `setor text` (nulo no Encarregados),
  - `ano int`, `mes int`, `payload jsonb` (o conteúdo do `Historico_*.json`),
  - `versao_app text`, `device_id text`, `created_by uuid`, `updated_by uuid`, `updated_at timestamptz`;
  - **UNIQUE** (app, loja_id, setor, ano, mes).
- `public.escala_historico_audit` (quem salvou qual versão e quando) — rastreabilidade.
- **RLS:** `select/insert/update` só quando `private.membro_da(loja_id)`; `grant` só a `authenticated`.

### 6.3 Sync (RPC idempotente, padrão validade)
- **Gravar:** RPC `salvar_escala(p_id, p_loja_id, p_app, p_setor, p_ano, p_mes, p_payload, p_versao, p_device)`:
  - exige `auth.uid()` e `membro_da(p_loja_id)`; `pg_advisory_xact_lock` no `p_id`;
  - se não existe → insere; se existe e **conteúdo igual** → retorna ok (idempotente);
  - se existe e difere → **last-write-wins por `updated_at`**, gravando a versão anterior no `audit`.
- **Puxar:** `select` em `escala_historico` das lojas do gestor → restaura local, **sem sobrescrever silenciosamente** um local mais novo (mantém a regra atual de histórico).

### 6.4 Camada cliente (nova versão, nos 2 apps)
- Carrega `@supabase/supabase-js` (CDN, versão fixa). Objetos `SESS` (uid, lojaId) e `SYNC` (fila offline em `localStorage`, contador de pendentes) — padrão do validade.
- No **"guardar histórico"** atual: além de salvar local, **enfileira um upsert** idempotente. Com rede → envia; sem rede → guarda e avisa "sincroniza ao reconectar"; esvazia a fila ao reconectar.
- No login/abertura: **puxa** o histórico do gestor e oferece restaurar.
- Card "Conta e sincronização" com estado (logado, pendentes).

## 7. Privacidade/LGPD (resumo)
PII só no `payload`, lido apenas por membros da loja (RLS). Chave anônima é pública por design. Sem PII no repo/testes/logs. Definir região e retenção; logout invalida sessão e limpa estado sensível (regra do validade).

## 8. O que fica a cargo da implementação
- Criar o projeto Supabase (Jonatas autoriza) e as migrations (copiando os padrões do validade).
- Escrever a camada cliente como nova versão (Setores V364+ / Encarregados V236+), com testes de dados fictícios.
- Decidir a granularidade do "membro/loja" para o cenário de setores (uma loja, vários setores).
- Fluxo do projeto: branch dedicada, testes antes/depois, PASSAGEM/CHANGELOG, assinatura, **sem merge/migration de produção sem aval**.

## 9. Riscos
- Conflito de versões entre aparelhos → mitigado por `updated_at` + audit (last-write-wins) na v1.
- Vazamento de PII → mitigado por RLS + sem dados reais em repo/testes.
- Escopo crescer pra "online completo" → manter os não-objetivos; isso seria a Opção B, decisão à parte.
