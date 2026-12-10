# V382 "Não era isso? Me ensine" — plano de implementação

> **Renumerado para V383 em 10/12/2026:** a V382 virou a das folgas (PR #207). Este desenho continua valendo; onde diz V382, leia V383, em cima da V382 das folgas.


> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** embaixo de cada resposta do Gabriel (Setores), um botão deixa a pessoa enviar, se quiser, a frase e "o que queria saber". Antes de sair do aparelho, os nomes e as matrículas são trocados. O envio vai para uma tabela trancada no Supabase.

**Arquitetura:**
- Uma função SQL `public.gabriel_ensinar` grava em `private.gabriel_ensino`, com a mesma trava de código de `gabriel_qwen_liberar`.
- O app chama essa função pelo cliente supabase-js já existente, com o novo `window.escalaSync.ensinarGabriel`.
- Um bloco `V382` no fim do HTML cuida de mascarar os dados, da fila offline e do formulário.
- O chat V265 ganha só o gancho para desenhar o botão.

**Tecnologia:** HTML+JS de arquivo único (padrão do repo), Supabase (Postgres, RPC), Playwright (`node:test`).

**Spec:** `docs/superpowers/specs/2026-12-09-gabriel-me-ensine-design.md`

## Restrições globais

- **Base:** worktree `C:\Projetos\EscalaDominical-qwen`. Nova branch `claude/gabriel-me-ensine-v382` criada a partir de `claude/gabriel-qwen-v381` (PR #204). O PR novo é empilhado, com base `claude/gabriel-qwen-v381`.
- **Versão:**
  - `Escala_de_Setores_V382.html`, cópia idêntica em `setores/index.html`;
  - V381 vai para `versoes_anteriores/` com `git mv`;
  - título e rodapé "Versão V382 · Gabriel aprende com você";
  - HISTÓRICO "V382 [Claude] — …";
  - no README e no PASSAGEM, trocar **só** o nome do arquivo.
- **Textos da tela (exatos):**
  - botão "🙋 Não era isso? Me ensine";
  - campo "O que você queria saber? (pode deixar em branco)";
  - botões "Enviar" e "Cancelar";
  - agradecimento "Obrigado! Vou aprender essa. 💪";
  - limite atingido: "Já recebi muitas hoje. Obrigado! Amanhã você pode me ensinar mais.";
  - sem código: "Para me ensinar, entre de novo com o código do setor.".
- **Limites:**
  - frase e "queria" com até 200 caracteres; resposta com até 300 caracteres, sem HTML;
  - 20 envios em 24 h por usuário;
  - retenção de 180 dias;
  - fila local com até 10 itens, chave `v382-gabriel-ensino-fila`.
- **Máscaras:** `[pessoa]` e `[matrícula]`.
- **Supabase:**
  - a migração só é aplicada com o "pode" explícito do dono no momento de aplicar;
  - não mexer no Encarregados;
  - não atualizar CHANGELOG, diário do PASSAGEM nem manuais sem perguntar.
- **Assinatura:** "Assinado: Claude" no commit e no PR; título do PR "[Claude] …".
- **CI:** o token não tem o escopo `workflow`. Não editar `.github/workflows`; avisar o dono para incluir o teste novo.

## Pontos de atenção na revisão

1. **Nome curto dentro de outra palavra:** "Ana" dentro de "semana". Só trocar a palavra inteira. Teste na Tarefa 3.
2. **Nome digitado sem acento** ("Joao" para "João") ou em minúsculas: tem que ser trocado. Teste na Tarefa 3.
3. **Nome dentro do HTML da resposta** (`<b>Carlos Simulado</b>`): tirar o HTML antes de mascarar. Teste na Tarefa 3.
4. **Toque duplo em "Enviar":** envia uma vez só. Teste na Tarefa 4.
5. **Resposta que chega depois (IA do PC):** o botão aparece na resposta final, nunca no aviso "Vou pensar melhor…". Teste na Tarefa 4.

---

### Tarefa 1: Migração `gabriel_ensinar`

**Arquivos:**
- Criar: `supabase/migrations/20261209120000_gabriel_ensinar.sql`

**Interfaces:**
- Produz: `public.gabriel_ensinar(p_frase text, p_queria text, p_resposta text, p_versao text) returns text`, com valores `'ok' | 'sem-codigo' | 'limite' | 'invalido'`.

- [ ] **Passo 1: escrever a migração.**
  - Tabela `private.gabriel_ensino`:
    - `id bigint generated always as identity primary key`;
    - `criado_em timestamptz not null default now()`;
    - `usuario uuid not null references auth.users(id) on delete cascade`;
    - `escopo text`;
    - `frase text not null`;
    - `queria text`;
    - `resposta text`;
    - `versao text`.
  - Índice `(usuario, criado_em)`. RLS ligado. `revoke all … from public, anon, authenticated`.
  - Função `plpgsql volatile security definer set search_path = ''`:
    - `auth.uid()` nulo ou sem linha em `private.escala_codigo_sessao` com `vence_em > now() - interval '30 days'` → `'sem-codigo'`;
    - `btrim(p_frase)` vazio, ou algum campo acima de 200, 200, 300 ou 40 caracteres → `'invalido'`;
    - 20 ou mais linhas do usuário nas últimas 24 h → `'limite'`;
    - nos outros casos, `delete … where criado_em < now() - interval '180 days'`, depois `insert` com o `escopo` da sessão mais recente do usuário, e devolve `'ok'`;
    - `revoke … from public, anon`; `grant execute … to authenticated`.
- [ ] **Passo 2:** pedir ao dono o "pode" e aplicar com `apply_migration` (nome `gabriel_ensinar`, sem `begin`/`commit`).
- [ ] **Passo 3: verificar com `execute_sql`.**
  - `select has_function_privilege('anon','public.gabriel_ensinar(text,text,text,text)','execute')` deve dar `false`.
  - `select has_table_privilege('authenticated','private.gabriel_ensino','select')` deve dar `false`.
  - `get_advisors security`: só aparecem os avisos já esperados (`authenticated` executa security definer, e RLS sem policy na tabela privada).
- [ ] **Passo 4:** commit `V382 [Claude] — migração gabriel_ensinar`.

### Tarefa 2: Esqueleto da V382 e chamada no `escalaSync`

**Arquivos:**
- Mover: `Escala_de_Setores_V381.html` para `versoes_anteriores/Escala_de_Setores_V381.html`.
- Criar: `Escala_de_Setores_V382.html` (a partir da V381) e `setores/index.html` (cópia).
- Modificar:
  - `README.md` e `docs/PASSAGEM.md`: só o nome do arquivo;
  - V382: título (linha 16), cabeçalho do HISTÓRICO (por volta da linha 20), rodapé (linha 3169) e `escalaSync`, logo depois de `window.escalaSync.tokenGabriel = tokenGabriel;`.

**Interfaces:**
- Produz: `window.escalaSync.ensinarGabriel({frase, queria, resposta, versao}) → Promise<'ok'|'sem-codigo'|'limite'|'invalido'|'offline'|'erro'>`.
  - Sem internet ou sem `lsGet('escala-setores-codigo-auth')` → `'offline'` ou `'sem-codigo'`.
  - Senão: `carregarSupa()`, depois `c.rpc('gabriel_ensinar',{p_frase,p_queria,p_resposta,p_versao})`.
  - Erro de rede → `'offline'`; outro erro → `'erro'`.
- Produz: `window.escalaSync.temCodigoGabriel() → boolean`, que lê se `lsGet('escala-setores-codigo-auth')` existe.

- [ ] **Passo 1:** fazer as cópias e trocas de versão, seguindo o mesmo padrão da V381 (`git log -1 --stat e9be251` mostra o que mudou).
- [ ] **Passo 2:** `node testes/rodar.js` no CI, ou localmente só as verificações de versão. As verificações de nome e versão do arquivo têm que passar.
- [ ] **Passo 3:** rodar `testes/fpre815*.test.cjs`, porque eles fazem string-replace no início de `window.escalaSync = {`: tem que passar 18/18. Não mexer na abertura do objeto; acrescentar as funções depois, como a V381 fez.
- [ ] **Passo 4:** commit.

### Tarefa 3: Máscara de dados pessoais

**Arquivos:**
- Modificar: `Escala_de_Setores_V382.html`, com o novo bloco `<script>` `/* V382 — ME ENSINE */` antes de `</body>`.
- Testar: `testes/gabriel-ensinar-v382.test.cjs` (criar).

**Interfaces:**
- Produz: `window.v382Ensinar.mascarar(texto: string) → string`.
  - Tira o HTML (troca tags por espaço e decodifica `&amp; &lt; &gt; &quot; &#39;`).
  - Troca, como palavra inteira, sem diferenciar maiúscula nem acento:
    - o nome completo e depois cada parte do nome com 3 letras ou mais de cada pessoa de `equipe` e de `todasEquipes` por `[pessoa]`;
    - cada `matricula` com 3 dígitos ou mais por `[matrícula]`.
  - Usar `\p{L}` nas bordas, não `\b`, porque o `\b` falha com acentos.

- [ ] **Passo 1: escrever o teste.** Usar a mesma montagem de `testes/gabriel-ia-v381.test.cjs` (Padaria com 5 PADEIRO e matrículas 101–105) e acrescentar `106;Ana Simulada;…`, `107;João Simulado;…` e `12345;Rui Teste;…`. Conferir:
  - `mascarar('Por que o Carlos Simulado folgou?')` dá `'Por que o [pessoa] folgou?'`;
  - `mascarar('a ana folga na semana')` dá `'a [pessoa] folga na semana'`, sem mexer em "semana";
  - `mascarar('joao nao veio')` dá `'[pessoa] nao veio'`;
  - `mascarar('<b>Carlos Simulado</b> folga')` dá `'[pessoa] folga'`, com os espaços colapsados;
  - `mascarar('matrícula 12345 do Rui')` dá `'matrícula [matrícula] do [pessoa]'`.
- [ ] **Passo 2:** rodar `node --test testes/gabriel-ensinar-v382.test.cjs`. Deve falhar com `v382Ensinar` indefinido.
- [ ] **Passo 3:** implementar `mascarar`.
- [ ] **Passo 4:** rodar de novo. Deve passar.
- [ ] **Passo 5:** commit.

### Tarefa 4: Botão, formulário, envio e fila offline

**Arquivos:**
- Modificar `Escala_de_Setores_V382.html`:
  - no `perguntar` do V265 (por volta da linha 15298): cada mensagem do bot passa a guardar `p:t`, a pergunta do usuário. No caminho assíncrono, `msg.p` só é preenchido quando a resposta final chega;
  - no `desenhar` do V265 (por volta da linha 15293): depois de cada `m.de==='bot'` que tenha `m.p`, não tenha `m.ensinado` e para o qual `window.v382Ensinar?.pode()` seja verdadeiro, desenhar `<button type="button" class="v382-ensinar" data-i="${índice}">🙋 Não era isso? Me ensine</button>`;
  - em `window.v265Chat`: expor `conversa` e `desenhar` (`interno.conversa`, `interno.desenhar`);
  - no bloco V382: ao tocar no botão, abre o formulário logo abaixo da mensagem, com uma `<input maxlength="200">` e os botões **Enviar** e **Cancelar**. No **Enviar**:
    - desabilitar o botão;
    - montar `{frase:mascarar(m.p).slice(0,200), queria:mascarar(campo).slice(0,200), resposta:mascarar(m.t).slice(0,300), versao:'V382'}`;
    - se `ensinarGabriel` devolver `'offline'`, guardar na fila;
    - marcar `m.ensinado=true` e acrescentar a mensagem do bot com o texto que corresponde ao resultado. `'ok'` e `'offline'` dão "Obrigado!…". Essa mensagem nunca leva `p`;
  - fila: `localStorage['v382-gabriel-ensino-fila']` com até 10 itens, descartando o mais antigo. É esvaziada no `online` e 3 s depois de carregar a página. Itens com `'invalido'`, `'sem-codigo'` ou `'limite'` saem da fila.
- Testar: `testes/gabriel-ensinar-v382.test.cjs`.

**Interfaces:**
- Consome: `escalaSync.ensinarGabriel` e `escalaSync.temCodigoGabriel` (Tarefa 2), `v382Ensinar.mascarar` (Tarefa 3).
- Produz:
  - `window.v382Ensinar.pode() → boolean`: `temCodigoGabriel()` verdadeiro;
  - `window.v382Ensinar.fila() → Array`;
  - `window.v382Ensinar.esvaziar() → Promise<number>`, que devolve quantos itens foram enviados.

- [ ] **Passo 1: escrever os testes.** Usar `ensinarGabriel` simulado por `p.evaluate`, sem rede, guardando os pedidos.
  - **Sem código:** nenhum `.v382-ensinar` no chat.
  - **Com código** (`localStorage 'escala-setores-codigo-auth'='{}'`): perguntar "Por que o Carlos Simulado não pode?". Aparece 1 botão. Ao tocar, preencher "queria saber da folga do Carlos Simulado" e Enviar. O pedido tem `frase:'Por que o [pessoa] não pode?'`, `queria:'queria saber da folga do [pessoa]'` e `versao:'V382'`; a `resposta` não contém "Carlos". Aparece "Obrigado! Vou aprender essa. 💪", e o botão daquela resposta some.
  - **Campo em branco:** envia `queria:''`.
  - **Toque duplo** em Enviar: 1 pedido só.
  - **Sem saudação:** nenhum botão na saudação nem no "Obrigado".
  - **Resposta assíncrona:** com `v265Chat.responder` trocado por uma promessa de 300 ms, o botão não aparece durante o "Vou pensar melhor…" e aparece depois.
  - **`'limite'`:** aparece a frase de limite. **`'sem-codigo'`:** aparece a frase de código.
  - **`'offline'`:** a fila fica com 1 item e aparece "Obrigado!". Com o simulado devolvendo `'ok'`, `esvaziar()` dá 1 e a fila fica vazia.
  - **Fila cheia:** 11 itens offline deixam 10.
  - **Estado:** a equipe, a escala e o plano não mudam; `pageerror` vazio.
- [ ] **Passo 2:** rodar o teste. Deve falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar o teste. Deve passar. Rodar também `testes/gabriel-ia-v381.test.cjs`: deve continuar passando.
- [ ] **Passo 5:** commit.

### Tarefa 5: Verificação final, PR e teste real

- [ ] **Passo 1:** rodar `node --test testes/gabriel-ensinar-v382.test.cjs testes/gabriel-ia-v381.test.cjs testes/fpre815*.test.cjs`. Tudo deve passar. O `rodar.js` completo fica para o CI, porque é lento demais neste PC.
- [ ] **Passo 2:** push e PR "[Claude] V382 — Gabriel aprende com você (botão Me ensine)", com base `claude/gabriel-qwen-v381`, em rascunho, terminando com "Para quem continuar".
- [ ] **Passo 3:** esperar o CI Playwright passar (o app avisa; não fazer polling).
- [ ] **Passo 4: teste real na prévia do Vercel**, depois do dono entrar com o código:
  - enviar uma frase;
  - conferir com `execute_sql` `select frase, queria, left(resposta,60), escopo from private.gabriel_ensino order by id desc limit 1`, sem mostrar no chat nada além da frase já mascarada.
- [ ] **Passo 5:** avisar o dono para incluir `testes/gabriel-ensinar-v382.test.cjs` e `testes/gabriel-ia-v381.test.cjs` no passo "Testar janela de código" do workflow, e perguntar sobre a documentação (CHANGELOG e PASSAGEM).
