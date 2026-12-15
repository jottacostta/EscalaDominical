# Passagem de bastão — o que foi feito e como continuar

Este arquivo existe para que **Manus (Coordenador), Claude (Encarregado), ChatGPT (Subencarregado) e Grok (Auxiliar de Projeto)** continuem o trabalho um do outro sem perder contexto.
**Leia este arquivo inteiro antes de começar** e **atualize-o em toda mudança** (regra da seção 10 do [`AGENTS.md`](../AGENTS.md)).

Como atualizar (toda mudança, inclusive só de documentação):
1. Atualize a seção **1. Estado atual** (versões, PRs/branches abertos).
2. Acrescente uma entrada **no topo** da seção **5. Diário**, no modelo que está lá, assinada (`— Manus`, `— Claude`, `— ChatGPT` ou `— Grok`).
3. Se resolveu ou criou uma pendência, atualize a seção **6. Pendências**.
4. Se descobriu uma armadilha (algo que quebrou e por quê), acrescente na seção **4**.

O teste automático (`testes/rodar.js`) confere se este arquivo cita a versão atual de cada app: se esquecer de atualizar, o teste falha.

---

## 1. Estado atual

| App | Versão atual (arquivo na raiz) | Link fixo |
|---|---|---|
| Escala de Setores | `Escala_de_Setores_V400.html` | `setores/index.html` (cópia idêntica) |
| Escala 2×1 de Encarregados | `Escala_2x1_encarregados_V237.html` | `encarregados/index.html` (cópia idêntica) |

- **Testes no GitHub:** `.github/workflows/testes.yml` roda a suíte rápida (inclui 50 diálogos/250 turnos por app, com classificação de intenção interna/externa/ambígua/desconhecida), a completa de 12 meses e a bateria exploratória Gabriel de **100 perguntas (50 por app)** via `npm run test:gabriel-100`. O relatório ativo é `testes/relatorio-gabriel-100.json`; `testes/relatorio-gabriel-500.json` é histórico e não representa a bateria atual. Em cada PR, push no `main` e execução manual, o workflow mantém um único job com timeout de 60 minutos e cancelamento de execução obsoleta; após instalar o Playwright, as três etapas continuam mesmo se uma reprovar, para preservar o diagnóstico e o relatório. O resultado aparece na aba **Checks** do PR.
- **Hierarquia (atualizada em 18/10/2026 — topo do `AGENTS.md`):** JottaCostta é o **Gerente de Projetos**, Manus é o **Coordenador de Projetos**, Claude é o **Encarregado**, ChatGPT/Codex é o **Subencarregado** e Grok é o **Auxiliar de Projeto** (subordinado ao ChatGPT). JottaCostta mantém a decisão e autorização finais.
- **PRs e branches:** consulte o GitHub para saber o estado atual; não mantenha uma contagem manual de PRs abertas. Já incorporadas ao `main`: #54, #56, #59, #62, #63, #64, #69, #71, #72, #75, #76, #77, #80 (Setores V277 / Encarregados V185), #81 (Setores V275 / Encarregados V183), #82 (seis pilares), #83 (auditoria documental), #84 (página inicial), #85 (portal em `docs/` para GitHub Pages) e #86 (hierarquia e assinaturas), #87 (correção pós-merge da #86). A #55 foi fechada sem merge; as ideias viraram a seção 2.1 do `AGENTS.md`.
- **PR #86 (Manus):** hierarquia e assinaturas documentadas; mesclada em 17/10/2026 no merge commit `923da8e`. O branch `chatgpt/hierarquia-manus` foi mantido.
- **PR #80 (Manus):** mesclada em 17/10/2026; merge commit `854fcc8`. O branch `chatgpt/gabriel-bateria-500` foi mantido.
- **PR #88 (Manus):** Setores V279 / Encarregados V187, bateria de diálogos e separação de intenções do Gabriel; mesclada em 18/10/2026 no merge commit `8f1e2fb`; o branch `chatgpt/gabriel-responde-versao` foi mantido.
- **Conversa nova?** Comece por [`docs/INICIO_NOVA_CONVERSA.txt`](INICIO_NOVA_CONVERSA.txt): regras de continuidade e a mensagem para colar.
- **Branches antigos do ChatGPT** (todos já incorporados ao `main` ou com PR fechado): `chatgpt/teste-integracao`, `chatgpt/propostas-*`, `chatgpt/setores-filtro-escala-manual`, `chatgpt/setores-v231-…`, `chatgpt/setores-v232-…`, `chatgpt/sugestoes-escala-manual` e os dois `chatgpt/setores-v233-…`. **Não use nenhum deles.** O Claude não consegue apagar branches deste ambiente; o dono pode apagá-los no GitHub (aba **Branches** → 🗑️).
- **Próximo número de versão:** Setores **V389**, Encarregados **V238**.
- **Política automática atual:** antes de `2026-12-14`, o plano seleciona 6×1; em `2026-12-14` e depois, seleciona 5×2 (corte adiantado pela empresa; a EC 141 entra em vigor em 16/12/2026). No app de Encarregados, os domingos continuam como política separada 2×1. `window.escalaMotor` expõe `motorParaData()`, `planoPeriodo()` e `historico()`; nesta entrega o motor 6×1 e seus validadores ainda não foram substituídos pelo dispatcher 5×2.
- **Plano legal e de execução:** [`docs/PLANO_5x2.md`](PLANO_5x2.md) foi copiado da PR #96 para esta branch. Ele organiza o diagnóstico, o motor 5×2, os avisos de transição, a homologação e o go-live antes de 16/12/2026.
- **Documentação em seis pilares:** PRD, TRD, fluxos, Design System, modelo de dados e plano foram iniciados na PR #82 (`chatgpt/documentacao-seis-pilares`). São mapas iniciais; as lacunas precisam ser verificadas contra o código, os testes e as decisões do gerente.
- **Manuais de uso (Claude Docs, atualizados pelo Claude — decisão do dono em 12/10/2026):**
  - Manual do Encarregado (V208, atualizado em 27/10/2026): https://claude.ai/code/artifact/29a1157b-f657-465e-ae85-2eb06a58c726
  - Manual da Escala de Setores (V343, atualizado em 28/10/2026): https://claude.ai/code/artifact/9ed54c8f-d381-4733-a6f4-220f6282f197
  - Roteiro do Beta (Encarregados V208, 17 cenários): https://claude.ai/code/artifact/ef9b9858-da19-4cbc-a0cc-663115b007e9
  - Mudou tela, passo ou nome de botão? Avise no PR que o manual precisa de print/texto novo. Prints sempre com os dados FICTÍCIOS de `testes/dados`.
- **APK:** o dono transforma o link em APK com o **ApkForja** (app HTML dele, “modo site”). Veja a armadilha “Downloads dentro do APK” na seção 4.

---

## 2. Mapa técnico — Escala de Setores (`Escala_de_Setores_Vnnn.html`, ~12,7 mil linhas)

### Camadas recentes (V322–V337) — detalhes no Diário
- **V337 — janela do horário ao colocar pela tabela:** `window.v337HorarioTabela = {abrir(d,i), escolher(h), cancelar(), vaiColocar(d,i)}`. Ouve o clique em `#previaTabelaFolgas td[data-pv-dom]` na **fase de captura** (antes da V330) e só segura o toque que vai **colocar** um operacional (não liderança, não balanço, não `foraDom`); abre `#v337Janela` (CSS `<style id="v337-horario-tabela">`) com `listaHorariosDomingoParaData(d)` e marca com ⭐ o início mais perto de `horarioHabitualInicio(i)`. Ao escolher chama `window.v330DomingoClicavel.toggle(d,i,h)` — o `toggle` da V330 ganhou o 3º parâmetro opcional `hEscolhido` (linha `// V337`); sem ele continua o 1º horário da lista (os testes antigos usam assim). Sem horários cadastrados, cai no comportamento antigo.
- **V336:** `window.v336AvisoTst` (aviso para reimportar quadro antigo sem TST; `versaoApp` no `salvarQuadro`). **V333/V330:** `window.v330DomingoClicavel.toggle` (tira/coloca na prévia; fora do À mão chama `congelarComoManual`). **V332:** `window.v332IrGerar`, botões `.v332-gerar`. **V331:** `window.v331Concordancia`, `window.v331QuebrasEstrutura`. **V329:** `window.v329Quantidade`. **V322–V324:** `window.v322ModeloEscala`, `window.v323Folga2`, `window.v324Historico`.

### Camadas documentadas até V292
- **V303 — motor 5×2 parametrizado (dentro da camada V290, trechos `// V303`):** `REGIMES`/`parametros(r)` (6×1: 1 descanso, 6 dias; 5×2: 2 descansos, 5 dias), `domingoDeFolga`, `alvoSemana`, `ehCompensatoria`, `sequencia`. API nova em `window.motor5x2`: `parametros(r)`, `regimes()`, `alvoSemana(i, inicioISO)`; cada semana do plano tem `alvo` e `domingoFolga`. O embrulho de `gerarSetores` espera `#v45Progress` ficar escondido antes de montar o plano.
- **V292 — área experimental 5×2:** `#v292Teste5x2Area` e `window.v292Teste5x2` habilitam, simulam e limpam um plano experimental em memória. O contexto de teste força 5×2 só durante a cópia/auditoria; o plano é marcado e recusado pela auditoria oficial fora do ensaio. Não há aplicação, render oficial, histórico, Excel, localStorage ou sessionStorage do resultado.
- **V290 — distribuição das duas folgas:** o plano prefere dois dias de folga diferentes dentro da semana e só usa dias consecutivos quando a combinação separada não existe; o campo `modoFolga` fica como `ultimo-recurso` e a auditoria mostra um aviso.
- **V289 — configuração e histórico do motor 5×2:** o cartão mantém 6×1 até 13/12/2026 e seleciona 5×2 a partir de 14/12/2026; `window.motor5x2` guarda CCT, plano e estado de geração, enquanto a restauração leva a política dominical e os segmentos ao histórico. Escalas à mão e mistas dos Encarregados continuam no fluxo dominical próprio.
- **V286 — dois motores por data:** o cartão `#motorEscalaCard` em Configurações mostra os dois motores e destaca o usado no mês; `window.escalaMotor` calcula o corte local `2026-12-14` sem depender de fuso horário, gera segmentos para meses mistos e ignora configuração legada V274 para não antecipar o 5×2. A geração 6×1 antiga permanece intacta; integrar o dispatcher e a distribuição real das duas folgas é a próxima etapa.
- **V283 — atualizar a página:** a área inicial ganhou o botão “🔄 Atualizar página” ao lado de “📍 Local da planilha”; ele recarrega o app e preserva os dados guardados no aparelho.
- **V282 — ordem da área inicial:** na tela inicial, os controles “Função”, “Incluir jovens aprendizes” e “Ordenar horários” ficam depois do card “Funcionários por tempo de serviço” e antes dos gráficos de horários e folgas. A alteração é apenas visual; os filtros e os dados continuam funcionando.
- **V281 — explicação do Gabriel:** o chat do Setores responde que a liderança do domingo é opcional, que a escala pode ser gerada sem ela e que o aviso amarelo aparece depois; explica “Sim, concordo” e “Voltar e escolher liderança”. A camada é somente conversacional e não altera o motor.
- **V280 — confirmação de liderança opcional:** domingo normal sem liderança não é erro nem bloqueia a escala; depois de gerar, aparece um aviso amarelo para pedir concordância explícita e guardar a decisão no resultado/histórico.
- **V279 — classificação de intenção:** mantém o roteador existente para assuntos do app; encaminha somente dúvidas de RH claramente externas; esclarece termos ambíguos; informa o limite e pede reformulação em perguntas desconhecidas, sem encaminhamento por suposição. Distingue remuneração de folga compensatória, captura falhas do classificador sem travar e não altera a escala.
- **V278 — identidade do app e encaminhamento:** o wrapper final identifica perguntas sobre a versão pelo título da tela; responde 5×2 com o estado real de `window.v274Regime.resumo()`; encaminha assuntos fora do app ao subgerente administrativo, inclusive dúvidas trabalhistas já marcadas como não cadastradas.
- **V277 — fala natural, dicionário e contexto:** `prepararPergunta()` remove prefácios e normaliza “2 por 1”/“dois por um”; as dúvidas gerais sobre folga fixa usam aliases específicos em `RESP`, antes da chave genérica “descanso”; a camada V270 registra a pessoa única citada antes de respostas diretas. Continuações como “Muda para terça” mantêm essa pessoa, e o chat só orienta a usar `Editar equipe`, sem alterar a escala.
- **V276 — Gabriel não encerra com “Não entendi”:** camada final intercepta a resposta genérica, orienta por assunto e solicita detalhes úteis sem inventar dados. Perguntas sobre total da equipe respondem com a contagem real carregada. A bateria exige zero respostas “Não entendi” e zero falhas na verificação semântica de quantidade.
- **Assistente RH (V263/V264):** `juntar()` valida com `numOk`, `ymOk`, `horOk` e `objOk`. O salvamento usa `pend`; `gravarJa` roda em `pagehide` e `visibilitychange`. A `horOk` da V264 aceita hora 00–23 e minuto 00–59.
- **Prévia V263:** `renderPreviaFolgasFeriado` usa `domPv`/`abertoPv`.
- **Chat V265:** bloco “PERGUNTE AO ASSISTENTE RH”; API `window.v265Chat = {responder, perguntar, abrirChat}`. As diferenças ficam em `AP`; “por que não pode” usa `v234Sugestoes.auditoriaCandidato`. Para ampliar respostas, acrescente itens em `RESP`.
- **Confirmação V266:** `window.v266Horarios = {precisa, confirmado, confirmar, pendentes, render}`. A troca grava em `horariosGeradosDomingo` e `estadoFinalMes`; confirmação em `estadoFinalMes.v266Confirmado` guarda assinatura do setor, mês e pessoas escaladas. A trava de Excel/Histórico captura clique no `document`.
- **Horário por função V267:** `coberturaFuncao.hor = {chave:[{h,n}]}`; `salvarCfgFuncao`/`carregarCfgFuncao` têm `// V267`. Há embrulhos de `metasFuncaoUsuario` e `atribuirHorariosAutomaticosDomingo`; API `window.v267HorFuncao = {lista, definir, slots}`. `restaurarProjeto` restaura `window.horariosGeradosDomingo` de `estadoFinalMes`.
- **V269 — confirmação na escala manual fora do par 2×1:** `window.v269Alt = {quebras, pendentes, responder, perguntar, sincronizar, estado, maos}`. Guarda confirmações em `estadoFinalMes.v269Alt` e `localStorage escalaSetores.v269Alt` / `escalaSetores.v269Maos`. Só pergunta quando o usuário marca manualmente; sugestões e “copiar domingo anterior” ficam de fora. Não colocar essa regra na auditoria ao vivo, pois ela pode desfazer a marcação.
- **V270 — Gabriel:** `window.v270Gabriel = {nome, saudacao, saudacaoHtml, entender, responder, reset, contexto, relogio}` embrulha `window.v265Chat.responder`. PNL em JavaScript puro, saudação automática não persistida na conversa, contexto e datas pelo relógio do aparelho. `ctx.escolha` vale só para a mensagem seguinte. “Trabalhou” não significa presença: o app não tem ponto.
- **V271 — leitura da planilha do RH:** `window.v271Planilha = {inventariar, htmlPrevia, aplicada, atual, ultima, resumoHtml, naoEntendiHtml, confereHtml}`; `localStorage escalaSetores.v271Planilha`. O inventário cobre abas, linhas, colunas, origem e totais; a prévia mostra “O que o Gabriel leu”. A leitura é local e não executa fórmulas/macros.
- **V272 — chat móvel e feriados:** `window.v272Layout` e `window.v272Feriados`; layout adaptado ao celular e respostas sobre trabalho/folga com base no passo Feriados.
- **V273 — memória do Gabriel:** `window.v273Memoria={registrar,exportar,importar,limpar,itens,estado}`; chaves `escalaSetores.v273Memoria` / `enc.v273Memoria`. Só registra eventos confiáveis, evita senha e campos ocultos; a memória vai ao histórico guardado, não ao rascunho automático. Eventos sintéticos de teste são ignorados.
- **V274 — regime legado configurável:** `window.v274Regime = {estado, configurar, restaurar, maxSeguidos, resumo}` e função `maxSeguidosTrab()`. O contrato antigo continua com padrão 6×1 (limite 6) para não quebrar a geração existente; a escolha automática por data agora fica separada em `window.escalaMotor`. A configuração legada é guardada em `escalaSetores.v274Regime` / `enc.v274Regime`; abrir histórico não ativa nenhum regime.

**Como o arquivo é organizado:** um único HTML. O núcleo antigo (motor da escala, telas, passos) fica no meio do arquivo. Cada versão nova acrescenta **camadas** no fim:
- um bloco `<style id="vNNN-assunto">` antes de `</head>`;
- um bloco `<script>` com `(function(){ … })();` antes de `</body>`, com o comentário `/* ═════ VNNN — … ═════ */`.

As camadas mais novas ficam por último e podem "embrulhar" funções antigas: guardam a original e trocam por uma nova que chama a original.

**Estado (variáveis globais `let`, lidas e escritas pelo nome):**
- `equipe` (pessoas do setor aberto), `todasEquipes` (quadro da loja), `grupos`.
- `trabalhoDomingo` / `trabalhoFeriado` (`{dia: [índices]}`), `folgasCompensatorias` (`{"<dia>_<índice>": "AAAA-MM-DD"}`).
- Escala à mão: `selecaoManualDomingo` (`{dia: [índices]}`), `horariosManuaisDomingo` (`{dia: {índice: horário}}`), `antecipacoesFolgaManual`, `liderancaManualDomingo`.
- `naoAptosDomingo` (Set), `coberturaFuncao` (cobertura por cargo/função).
- **Índices** são posições em `equipe` do setor aberto, não matrícula. Ao trocar de setor, os índices mudam.

**Funções principais (procure pelo nome; os números de linha mudam a cada versão):**
- `domingosDoMes(ano, mes)`, `balancoDoMes(ano, mes)`, `feriados(ano, mes)`, `formatarDataDomingo(d)`: `mes` começa em 0, igual ao `$('mes').value`.
- `historicoManual(i)` (`ultimo` / `penultimo` domingo do mês passado), `foraDom(f)` (não pode domingo), `ehLiderancaDomingo(f)`.
- `folgaFixaAtivaNaData(i, dt)`, `descansosDoCandidato(i, d)` (folga antecipada e posterior do domingo).
- `coberturaOperacional(indices, d)`: cobertura mínima por função.
- **Passos (V238):** 1 Equipe · 2 Mês passado · 3 Domingos · 4 Feriados · 5 Gerar (+ ⚙️ Configurações escondido). O **índice interno** (`v45GotoStep(n)`, `ir:n`, `data-step`) é a posição do botão: Equipe 0, ⚙️ 1, **Mês passado 2**, **Domingos 3** (`#coberturaCard`), **Feriados 4** (`#geracaoCard`), Gerar 5. O bloco V170 antigo (`OP=[0,2,3,4,5]`, `labels`) faz a barra de baixo pular o ⚙️. Mudou a ordem? Troque também os `ir:` de `destinoConformidade`, os `labels` da barra (dois lugares), os `v45GotoStep(n)` das camadas, os slides do passo a passo (`SLIDES`) e a lista da Ajuda.
- `gerarSetores()` / `gerarSetoresCore()`: o motor ("Gerar").
- `auditarSelecaoAntesDaGeracao(modo)`: a conferência de regras do "Gerar" na escala à mão/mista. Ela chama `validarLiderancaManualDomingo`, `auditarDescansosSimulados` e `auditarProtecao6x1Simulada`. **Regra nova tem que entrar aqui** para valer também na auditoria ao vivo.
- `renderSelecaoDomingosGeracao()`: redesenha os cartões dos domingos da escala à mão.
- `montarProjeto()` / `restaurarProjeto(p)`: monta e lê o **histórico do mês** (`Historico_<Setor>_mm_aaaa.json`). Dado novo do usuário tem que entrar nos dois.

**Ganchos `window.vNNN…` (as camadas expõem funções para outras camadas e para os testes):**
- `v157Regras`: regras por cargo, ex.: jovem aprendiz bloqueado.
- `v199Graf`: gráficos, `abrirListaPessoas`, `funcaoDoCargo`.
- `v206IrParaManual()`: vai para a escala à mão.
- `v217MarcarGuardado` / `v217LembreteRender`: lembrete "falta guardar o histórico".
- `v219QuadroInfo` / `v219GravarQuadro`: quadro da loja no histórico.
- `v220TempoServico(equipe, todasEquipes, setor)`: seção "Funcionários por tempo de serviço".
- `v221Normalizar`: todo ativo que não é aprendiz fica apto ao domingo; folga no domingo vinda do ERP vira "a definir".
- `v222DomManual`: registro da folga no domingo escolhida à mão (`localStorage escalaSetores.v222FolgaDomManual` + `p.config.folgaDomingoManual`).
- `v225DefinirFolga(i, dia)`: define a folga fixa pelo cartão do domingo.
- `v227Auditar()`: auditoria ao vivo; devolve `{r: [regras quebradas], y: [falta completar]}`.
- `v228DomsDe(texto)`: em quais domingos um aviso da auditoria cai.
- `domingoForaDoMesTrabalhado(i, dt)` (V229, também `window.v229DomingoForaDoMes`): se a pessoa trabalhou um domingo de OUTRO mês. Último e penúltimo domingo do mês passado vêm do passo “Mês passado” (`historicoManual`); domingo do mês seguinte = não trabalhado. **Use sempre que uma conta atravessar a virada do mês.**

- **Assistente RH (V262):** bloco `/* ═════ V262 — 🤖 ASSISTENTE RH (etapa 1) ═════ */` + `<style id="v262-assistente">`. `window.v262Assistente = {exportar, juntar, aprenderMes, dicas, abrir, dados, atualizar}`. Guarda em `localStorage escalaSetores.v262Assistente` = `{v:1, setores:{<setor>:{pessoas:{<chave>:{nome,esc,rec,ace,hor,dm}}, meses}}}` (chave = matrícula sem zeros à esquerda ou `N:NOME`). Vai no histórico pelo campo `p.assistente` (linha `// V262` em `montarProjeto`); ao abrir um histórico (`#arquivoProjetoJSON`) chama `juntar`. Aprende escutando: change em `#selecaoDomingosManual input[data-dom][data-func]` e `select.func-dom-hour`, clique em `[data-v233-aceitar]` e em Guardar histórico/Gerar (`aprenderMes`). A dica do auditor (a mais pesada) só roda com o painel aberto. “Ir até lá” = `v45GotoStep(3)` (Domingos). **Só dica:** nunca bloquear nada pelo Assistente.

**Armazenamento no aparelho:** chaves `localStorage` começam com `escalaSetores.` (ex.: `escalaSetores.v183` = cópia de cada setor/mês, `escalaSetores.quadroERP` = quadro da loja). O espaço é limitado (V216 libera sozinho).

## 3. Mapa técnico — Escala 2×1 de Encarregados (`Escala_2x1_encarregados_Vnnn.html`, ~8,4 mil linhas)

### Camadas recentes (V223, V205–V208) — iguais às da Setores V327–V338
- **V223 — quantidade manual variável:** `validarEscala` ignora apenas no modo `manual` a exigência de exatamente 3; `auditar` continua exigindo ao menos 1 Enc + 1 Sub, setor distinto e no máximo 1 do Laticínio. `motivo` e os cartões deixam acrescentar pessoas após a 3ª; os wrappers `window.escolherDomingo` e `window.combinacoesDomingoNormal` entregam a seleção manual inteira sem completar/cortar. A sugestão manual fica disponível depois da 3ª e oferece um nome elegível por vez; se faltar Encarregado ou Subencarregado, prioriza e sugere primeiro o papel que falta. Automático/Misto continuam em 3. Ajuda, status da geração, Conformidade, resumo, prévia e FAQ do Gabriel distinguem os modos. `testarEncManualQuantidadeFlexivel` cobre seleção/geração com 2 e 4 pessoas, sugestão da 5ª, prioridade de Enc/Sub ausente, ausência de liderança e limites dos modos Auto/Misto.
- **V205:** `window.v205IrGerar()` (vai ao passo 5 e clica no `#btnGerar` escondido — as janelas de modelo/2ª folga continuam valendo); botões `.v205-gerar` no fim de `#domingosEtapa` e `#geracaoCard` (CSS `v205-gerar-nos-passos`); aba 5 “Resumo”; na barra `#v80BottomBar` o último passo vira “📊 Baixar planilha” e clica no `#btnExcel` (linhas `// V205` em `updateBottomBar` e no `onclick` do primary).
- **V206:** `window.v206PreviaClicavel = {toggle, congelarComoManual, marcarCelulas}`. Embrulha `renderPreviaFolgasFeriado` e marca as células de domingo do mês (`data-pv-dom`/`data-pv-func`, classe `pv-click`) pela posição das colunas `th.dom` — a prévia roda a cada 1 s, então a tabela recebe `data-v206="1"` e só é remarcada quando é redesenhada. O toque usa `window.v167.marcar/desmarcar`; `congelarComoManual` grava em `v167.estado().meses['AAAA-MM']` as chaves `chaveDomingoPrevisto(i)` de `trabalhoDomingo` e chama `v167.definirModo('manual')`.
- **V207:** `window.v207LimparSemFeriado(fer)` (chamada no começo de `gerarSugestoesFolgasFeriado`; só mexe num feriado cuja escala já existe), `window.v207MinAnterior(i,d)` (filtro em `dataSugestaoFolgaFeriado`) e `window.v207OrdenarSugestoes()` (troca entre si as datas sugeridas da mesma pessoa, só se cada uma couber no prazo do seu feriado — mesmas datas, mesmos limites).
- **V208:** no `auditar` do V167 as quebras de estrutura têm `est:1` (3 domingos seguidos; folga no feriado trabalhado). `motivo` continua **estrito** (Gabriel, ↻ Copiar, 💡 Sugestão, 📌 previstos); `motivoTela` (nova, dentro do V167) libera essas quebras no À mão para os cartões e a busca; `marcar(i,d,silencioso)` só libera no toque (não silencioso). `window.gerar` (embrulho V167) não bloqueia por `est` no À mão e chama `window.v208Concordancia.posGeracao(quebras)`: troca o aviso vermelho do motor por “✍️ Escala à mão gerada” (quando todos os itens são essas quebras) e abre `#v208Janela`; concordância em `localStorage enc.v208Concordo`.

### Camadas documentadas até V196
- **V199 — motor 5×2 parametrizado (dentro da camada V194, trechos `// V199`):** mesma mudança da V303 do Setores (`REGIMES`, `alvoSemana`, ≤5 dias seguidos, compensatória fora do descanso, sem plano fantasma do mesmo mês). O `gerar` do Encarregados é síncrono, então não precisou esperar.
- **V196 — área experimental 5×2:** `#v196Teste5x2Card` e `window.v196Teste5x2` usam cópias da equipe e dos dias DSR permitidos para simular duas folgas antes do corte. Domingos ficam fora do ensaio e continuam no 2×1 oficial; não há aplicação, render oficial, histórico, Excel ou Storage do resultado.
- **V194 — distribuição das duas folgas:** o plano prefere dois dias de folga diferentes dentro da semana e só usa dias consecutivos quando a combinação separada não existe; o campo `modoFolga` fica como `ultimo-recurso` e a auditoria mostra um aviso. O domingo continua no 2×1.
- **V193 — configuração e histórico do motor 5×2:** `window.motor5x2` expõe CCT, plano, auditoria e estado pendente; o histórico guarda `config.motor5x2`, `resultado.motor5x2`, `motorPolicy`, `engineSegments` e `politicaDominical`. O domingo continua no 2×1 e os modos À mão/Misto não são substituídos pelo motor automático.
- **V190 — dois motores por data:** o cartão `#motorEscalaCard` em Mês e opções mostra o 6×1 até 15/12/2026, o 5×2 a partir de 16/12/2026 e mantém os domingos no 2×1; `window.escalaMotor` expõe o plano misto. A geração 6×1 antiga permanece intacta; integrar o dispatcher e a distribuição real das duas folgas é a próxima etapa.
- **V187 — classificação de intenção:** mesma separação de V279: mantém o roteador do app, encaminha apenas dúvidas de RH claramente externas, esclarece termos ambíguos e pede reformulação para perguntas desconhecidas; distingue remuneração de folga compensatória e captura falhas sem travar.
- **V186 — identidade do app e encaminhamento:** pergunta de versão responde pelo título da tela; pergunta sobre 5×2 usa o estado real do regime; assuntos fora do escopo são encaminhados ao subgerente administrativo.
- **V185 — fala natural, dicionário e contexto:** mesma normalização e entrada específica em `RESP` da V277; a camada V270 registra a pessoa única antes de respostas diretas e mantém o contexto de continuações. A orientação sobre liderança continua específica; o chat apenas indica `Editar equipe` e não altera a escala.
- **V184 — Gabriel não encerra com “Não entendi”:** camada final intercepta a resposta genérica, orienta por assunto e solicita detalhes úteis sem inventar dados. Perguntas sobre total da equipe respondem com a contagem real carregada. A bateria exige zero respostas “Não entendi” e zero falhas na verificação semântica de quantidade.
- **Assistente RH V177:** validação e salvamento equivalentes aos Setores; o objeto global também é `window.v262Assistente`, com chave própria do app.
- **Prévia V177:** usa `window.v167Api.sel()` e `trabalhamNoBalanco`.
- **Chat V178 + Gabriel V179:** `window.v270Gabriel` adiciona nome, saudação, PNL, contexto e datas ao chat V265; “por que não pode” usa `window.v167.motivo`. O app não tem importador de XLSX; V271 não se aplica.
- **V180/V181:** layout do chat para celular, respostas de feriados e memória local do Gabriel. Ganchos `window.v272Layout`, `window.v272Feriados` e `window.v273Memoria`; chave `enc.v273Memoria`.
- **V182 — regime legado:** `window.v274Regime` e `maxSeguidosTrab()`; o contrato antigo continua padrão 6×1. A seleção automática por data fica em `window.escalaMotor`; chave legada `enc.v274Regime`; abrir histórico não ativa o regime.

- Mesmo padrão de camadas.
- **Passos (V171, iguais aos do Setores):** 1 Equipe · 2 Mês passado · 3 Domingos · 4 Feriados · 5 Gerar. O “Mês” virou **📅 Mês e opções** (botão escondido `.mes-step-oculto`, como o ⚙️ do Setores): abre por ⋮ → Mês e opções ou pelo aviso `#v171Mes` no topo do Mês passado (`window.v171AbrirMes()`); a barra de baixo pula o índice 1. O **índice interno** (`v80GotoStep(n)`, `ir:n`, `data-step`) é a **posição do botão**: Equipe 0, Mês e opções 1, **Mês passado 2**, **Domingos 3** (`#domingosEtapa`, área `#v169DomArea`), **Feriados 4**, Gerar 5. `#coberturaCard` (grupos da V162) continua no HTML, escondido. Mudou de novo a ordem? Troque também os `ir:` de `destinoConformidade`/“O que falta”/marcos do Início e os `v80GotoStep` das camadas (procure por `v80GotoStep?.(` e `ir:`).
- `gerar()`: gera o mês. Ela chama `autoGrupos()` sozinha (os grupos não mudam a escala desde a V162).
- `montarEscalaFeriados()` começa com `aplicarBloqueioFolgaFeriado()`. `bloqueioFolgaFeriado(i, dt)`: folga fixa/DSR no dia do feriado impede trabalhar, com a exceção da segunda-feira.
- Ganchos: `v156CopiarFeriado`, `v159SyncPrazo` (prazo 20/30 dias), `v161MarcarGuardado`, `v163AbrirCard` (cartões clicáveis).
- **Regras do domingo normal** (motor `escolherDomingo` / `combinacoesDomingoNormal` e conferência `validarEscala`): no Automático/Misto, exatamente 3; na escala À mão, total variável, com ao menos 1 Encarregado e 1 Subencarregado, cada pessoa de setor diferente e no máximo 1 do Laticínio. Em todos os modos, ninguém trabalha 3 domingos seguidos; domingo de balanço segue `trabalhamNoBalanco`.
- **Escala à mão (V167; no passo 3 desde a V169)** — bloco `/* ═════ V167 — ESCALA À MÃO NOS DOMINGOS … ═════ */` no fim do arquivo, CSS `#v167-escala-mao`:
  - modo `auto` / `manual` / `misto` e as marcações ficam em `localStorage` **`enc.v167EscalaMao`** = `{modo, meses:{'AAAA-MM':{dia:[chave]}}, mostrar, ord, fn}`. A chave da pessoa é `chaveDomingoPrevisto(i)` (`m:<matrícula>` ou `n:<nome>`), **não o índice** (o índice muda quando a equipe muda). Guarda os 8 meses mais recentes.
  - histórico do mês: campo **`escalaMao`** (`window.v167Exportar()` em `exportarProjeto`, `window.v167Importar(p.escalaMao)` em `restaurarProjeto`). “Recomeçar do zero” apaga a chave (embrulho de `window.limparRascunho`).
  - o motor recebe a escolha por **embrulhos**: `window.escolherDomingo` e `window.combinacoesDomingoNormal` entregam no À mão exatamente as pessoas marcadas (quantidade livre, sem completar nem cortar); no Misto as marcações são parciais e o motor completa até 3. `window.gerar` exige as regras comuns e os papéis mínimos no À mão, mas as quebras já autorizadas pela V208 pedem concordância depois de gerar; no Misto só as regras vermelhas impedem. No Automático tudo passa direto ao original (3 pessoas).
  - `window.v167`: `auditar(sel?)` → `{r:[…], y:[…]}` (cada item `{d, ds?, is:[índices], t:texto}` — use `is` para saber quem o aviso cita, sem procurar nome no texto), `sel()` (marcações do mês na tela, em índices), `motivo(i,d,sel)` (por que não pode entrar; `''` = pode), `marcar(i,d,silencioso)`, `desmarcar`, `sugestoes(d)` (chama o `escolherDomingo` ORIGINAL e filtra pela conferência; reserva: combinações com menos domingos no mês), `copiarAnterior(d)`, `render()`, `estado()`, `definirModo(m)`.
  - **Regra nova do domingo tem que entrar em `auditar` e em `motivo`** (as duas), senão a lista deixa marcar e só a conferência acusa (ou o contrário).
  - **Assistente RH (V176):** mesmo bloco do Setores, adaptado. O objeto continua com o nome **`window.v262Assistente`** (igual nos dois apps) e guarda em `localStorage enc.v176Assistente`; vai no histórico por `p.assistente` (em `exportarProjeto`). Lê a escala à mão por `window.v167Api = {sel, modo, auditar}` (exposto pelo bloco V167 só para isso). Aprende com `input[data-p][data-d]` e com `[data-acao="aceitar"]` (diferença do `sel` antes/depois). “Ir até lá” procura o passo cujo `dataset.panel==='domingosEtapa'` (não use número fixo).
  - V169: `window.bloqueioFolgaFeriado` é embrulhado — no À mão/Misto, a folga (DSR, `descansosDoCandidato`) de quem foi marcado num domingo bloqueia o feriado nesse dia, mesmo antes de gerar. No Gerar, `#v169Resumo` mostra o modo e o estado dos domingos.

---

## 4. Armadilhas conhecidas (já aconteceram — não repita)

- **Prévia antes de gerar (V263/V177):** `trabalhoDomingo` fica vazio até tocar em Gerar. Para a prévia, use a escolha do passo Domingos.
- **Semear horário ao converter para à mão (V333):** o horário GERADO fica como faixa `"06:00-14:40"` em `horariosGeradosDomingo`, mas o manual valida pelo INÍCIO (`"06:00"`) contra `listaHorariosDomingoParaData`. Ao copiar para `horariosManuaisDomingo`, grave sempre o começo (`x[0]` da lista), senão a geração bloqueia com "sem horário de domingo".
- **Trocar `modoGeracao` por código (V333):** setar `$('modoGeracao').value='manual'` e chamar `atualizarModoGeracao()` **direto**. NÃO dispare o evento `change`: o listener dele apaga `selecaoManualDomingo`/`horariosManuaisDomingo`.
- **1º domingo do mês:** outubro/2026 começa numa quinta → o 1º domingo é **dia 4**, não dia 1. Probes/testes que miram "o domingo 1" devem usar o 1º domingo real (`domingosDoMes(ano,mes)[0]`).
- **Junção do Assistente RH (ARH-01/02/05):** usa o maior valor, não a soma. É decisão do gerente; não alterar sem autorização.
- **Confirmação V266:** testes que guardam histórico ou baixam planilha no Setores precisam chamar `window.v266Horarios?.confirmar?.()` antes.
- **Horário gerado no histórico (V267):** fica em `resultado.estadoFinalMes.horariosGeradosDomingo`; antes da V267 não voltava ao abrir o histórico.
- **Configuração do setor vs. histórico (V267):** `coberturaFuncaoSetor` só entra do arquivo se o aparelho ainda não tiver configuração daquele setor; a configuração do aparelho prevalece.

- **Contexto do Gabriel (V277/V185):** respostas diretas de intenções podem retornar antes do `lembrar(n)` da camada V270. Registre a pessoa única citada antes desses retornos; não chame `lembrar` indiscriminadamente em perguntas curtas, pois isso pode apagar o contexto. Regressão obrigatória: “Qual a folga fixa de X?” seguido de “Muda para terça” precisa mencionar X, orientar `Editar equipe` e declarar que o chat não altera a escala.
- **Procurar a pessoa num aviso:** os avisos têm formatos diferentes (`dd/mm/aaaa: Nome ficaria…`, `Nome: sequência…`, `dd/mm/aaaa: Nome: folga fixa a definir…`). Não exija `Nome:`. Use a função `cita` da V228, que também separa nomes parecidos ("Ana Silva" × "Ana Silva Souza").
- **Desfazer uma marcação na escala à mão:** não clique de novo no checkbox, porque o cartão pode ter sido redesenhado. Mexa direto em `selecaoManualDomingo` / `horariosManuaisDomingo` e chame `renderSelecaoDomingosGeracao()`.
- **Índices do histórico ("snapshot")** se referem ao setor daquele snapshot, não ao setor aberto.
- **Data de admissão** vem em dois formatos (`AAAA-MM-DD` do ERP e `dd/mm/aaaa` do Equipe.txt). Normalize, senão aparece "NaN anos".
- **Data de admissão no Editar equipe (V239/V172):** a tela mostra `dd/mm/aaaa` (`admissaoBR`), mas o dado guardado é sempre `AAAA-MM-DD` (`admissaoISO`: `''` = vazio, `null` = data inválida). Não grave o texto da tela direto.
- **Liderança por turno (V241):** `liderTurno()` vale mais que os outros modos (`liderVarias()` devolve `true` e `modoLideranca()` devolve `'turno'`). Quem chama `definirLiderVarias`/`definirLiderancaUnica` para trocar de modo tem que desligar antes com `definirLiderTurno(false)` (ou usar `definirModoLideranca`), senão Frente de Loja, Mercearia e CPD continuam “Por turno” pelo padrão. O turno da liderança é `turnoLider(i)` (turno do cadastro; sem turno, pelo horário).
- **Equipe.txt escondido (V242/V173):** a caixa `[data-upload="arquivoTxt"]` e o `#btnGerarEquipeTxt` continuam no HTML, só escondidos. Não apague: o leitor antigo (`#arquivoTxt` → `parseEquipe`/`salvarEquipePersistente`), o “equipe da última sessão” e os testes (`setInputFiles('#arquivoTxt')`) usam. O “📂 Abrir histórico guardado” (`#arquivoProjetoJSON`) repassa um .txt/.csv para o `#arquivoTxt`.
- **“Equipe da última sessão” do Setores (`escalaSetores.v64.state`):** o snapshot guarda a equipe em `equipe:[…]` e, ao abrir, remonta um Equipe.txt e chama `parseEquipe`. Campo novo da pessoa tem que entrar nos DOIS lugares (snapshot e linhas de 14 colunas da restauração) — até a V238 ele guardava só 9 colunas e a data de admissão sumia ao recarregar.
- **Abrir o histórico num aparelho novo:** troque primeiro o setor da tela para o setor do arquivo, senão o app prepara o mês seguinte.
- **"A definir"** não pode virar terça ao salvar o Editar equipe nem ao reimportar o ERP.
- **Script Python que gera a versão:** dentro de string com aspas simples, use `""` no JS, não `''`.
- **Link do site mostra versão antiga:** é o cache do navegador (Ctrl+F5).
- **Versão HTML divergente do nome do arquivo:** a V231 foi publicada com nome V231 e histórico V231, mas o `<title>` e o rodapé ainda diziam V230. Isso passou porque os testes verificavam a cópia publicada e a passagem de bastão, mas não os metadados visíveis do app. Agora `testes/rodar.js` confere separadamente nome, `<title>`, rodapé e primeira entrada do histórico; não considerar versão concluída sem essas quatro verificações e a igualdade com `setores/index.html`.
- **Conferência de teste que nunca falha:** nunca compare um valor com ele mesmo (ex.: `x.length === x.length`).
- **Ícones (V236/V166):** se um bloco novo compara o texto de um elemento com emoji (`el.textContent!==txt`), ponha a classe dele na lista `FORA` do bloco de ícones. Senão o app e a troca de ícones se desfazem em ciclo.
- **Aba Grupos dos Encarregados:** está escondida; nos testes, clique só se `isVisible()`.
- **Desempenho (V247):** setores grandes (Frente de Loja real = 168 pessoas) travavam. Regras para não voltar: (1) função chamada no motor não pode varrer a equipe inteira sem necessidade — `folgaFixaAtivaNaData` chega a milhões de chamadas por Gerar; (2) `domingosDoMes`, `feriados`, `chaveFuncaoDistribuicao` são guardadas pelo bloco V247 (cópia a cada chamada — pode mexer no resultado); se mudar a regra de uma delas, mude a função original: o bloco envolve a função pelo nome (`window[nome]`, original em `.__v247orig`); (3) rotina de fundo (`setInterval`) que varre a tela deve usar `window.v247DomMudou('<chave>')`; (4) `candidatoPodeReceberDSRPorTurno` hoje é só `!!equipe[i]` (a capacidade por turno é meta, não trava) — se a regra voltar a travar, reescreva com cuidado (era O(equipe) por chamada); (5) `content-visibility:auto` só na tela de feriados: na escala à mão ele apagava o `innerText` das linhas escondidas (o teste V230 pegou). Ferramentas de medição usadas (fora do repositório): Playwright + `Emulation.setCPUThrottlingRate` 4 + `PerformanceObserver('longtask')` + `Profiler` do CDP.
- **Assistente RH nos Encarregados (V176):** o objeto global se chama `window.v262Assistente` também nos Encarregados (o código é o mesmo do Setores). Não procure `v176Assistente`; só a chave do `localStorage` muda (`enc.v176Assistente`).
- **Datas de balanço (V246/V175):** a lista oficial é `datasBalanco` ([{d,m,a}], m de 0 a 11), mas quem manda é o aparelho: `localStorage` `escalaSetores.v246Balancos` / `enc.v175Balancos`, com `d:0` = “sem balanço” escolhido pelo usuário. A cada 1,5 s o bloco V246/V175 junta o que apareceu em `datasBalanco` (ex.: histórico aberto) com o aparelho — o aparelho vence. Para mudar uma data por código, use `window.v246Balancos.escolher(a,m,d)` / `window.v175Balancos.escolher(a,m,d)`; trocar `datasBalanco` direto também funciona, mas não desfaz um “sem balanço” guardado. O `#arquivoBalanco` (.txt) só ficou escondido.
- **Folgas que atravessam a virada do mês (V174):** o “Gerar” zera `descansosDomingo` e só refaz as folgas dos domingos DESTE mês. A folga da semana de DEPOIS do último domingo do mês passado (cai nos primeiros dias deste mês) não está em `descansosDomingo`: nos Encarregados ela vem de `window.v174.dsrDoMesPassado`, ligada pelo embrulho de `ehDescansoAssociado`. Leia folgas sempre por `ehDescansoAssociado(i,dt)`, nunca direto de `descansosDomingo`. No Setores isso não pesa porque o DSR cai no dia da folga fixa, que continua valendo (`folgaFixaAtivaNaData`).
- **Domingo de balanço é exceção na sequência de domingos:** não tire o balanço da lista (`doms.filter(d=>d!==bal)` junta domingos que não são seguidos). Deixe no lugar como “não trabalhado” (`d!==bal&&…`), igual ao verificador do `testes/rodar.js`.
- **Virada do mês:** `trabalhoDomingo[dia]` só tem os domingos DESTE mês. Nunca use `trabalhoDomingo[outraData.getDate()]` para um dia de outro mês (lê o dia de mesmo número deste mês). Use `domingoForaDoMesTrabalhado` (V229).
- **Downloads dentro do APK (V237/V168):** o APK do ApkForja em **modo site** é um WebView que abre o link; ele **não baixa `blob:`** (o Android mostra “Nenhum aplicativo para abrir: blob:…”), e o script de ponte do ApkForja que conserta `<a download>` só é injetado em HTML empacotado, não no site. Por isso cada app tem a camada `/* ═════ V237 (V168) — SALVAR ARQUIVOS DENTRO DO APK ═════ */`: embrulha `HTMLAnchorElement.prototype.click` e `URL.createObjectURL` (guarda o Blob) e, se existir `Android.salvarArquivo(nome, base64, tipo)` (ApkForja → “🔌 Permitir que o site use os recursos do Android”), entrega o arquivo para ele; num WebView sem ponte (`; wv)` no userAgent) avisa em vermelho e impede o lembrete de ficar “guardado”. **Todo download novo tem que ser `<a download>` + `.click()`** (como `baixarJSON`), senão não passa por essa camada. Não use `dispatchEvent(new MouseEvent…)` nem `window.open(blob)`.
- **`auditarDescansosSimulados` vazia de propósito:** a capacidade de folgas por dia/turno é META, não trava (comentários em `limiteFolgaRespeitadoNaData` e `turnoFolgaValidoNaData`). Não “conserte” fazendo ela acusar erro sem o dono pedir.
- **Gabriel — intenção não é palavra-chave isolada (V279/V187):** encaminhe só quando a pergunta expressar claramente assunto de RH fora do app; “férias” sem contexto pede esclarecimento, mas “quem está de férias?” consulta a situação da equipe. Pergunta desconhecida não deve ser enviada ao subgerente por causa do fallback antigo. Preserve respostas de seguimento e nunca altere a escala.

- **Área experimental não é homologação:** os ensaios V292/V196 servem para avaliar a distribuição de duas folgas. Não comprovam jornada de 42h/40h, cinco dias efetivamente trabalhados, cobertura, feriados, compensações, APK ou conformidade jurídica. No Setores, quando já havia uma escala oficial montada, a auditoria da cópia apontou três sequências de seis dias nas fronteiras de outubro; isso deve ser investigado antes de qualquer validade operacional.
- **Timers oficiais preexistentes:** a aplicação mantém rotinas periódicas de manutenção, inclusive com leituras de estado e montagem de rascunho. A prova causal não encontrou gravação, mudança de estado ou chamada oficial causada pelos controles experimentais; portanto não declarar “zero rotina em segundo plano” em sentido literal.
- **Geração oficial dos Encarregados:** duas gerações limpas sem ativar o ensaio repetiram a variação de alguns descansos antecipados e da previsão do domingo seguinte. A diferença é preexistente e não foi causada pelo V196, mas a idempotência completa continua pendente.

---

## 5. Diário (mais novo primeiro)

### 2026-12-15 — V400 — Revalidar rascunho 5×2

Ao abrir a escala local, revalida o plano recuperado sem recalcular folgas e preserva o bloqueio de planos inválidos.

### 2026-12-15 — V399 — Nuvem com pendência

Com autorização de filial e confirmação, salva o mês com matrículas a conferir sem alterar cadastro nem histórico final. Para reabrir em outro aparelho, use o código da filial e a mesma composição FPRE815.

### 2026-12-10 — Ajustes de Setores reunidos para publicação — V388 — ChatGPT

- PDF na largura útil do A4; DSR na tabela, PDF e Excel; geração Manual e Mista com avisos; horário sugerido conforme a data; opção do Misto de não completar por domingo, guardada no histórico. Não inclui a PR do Gabriel.

### 2026-12-10 — Domingo do Misto sem preenchimento automático — Setores V387 — ChatGPT

- A opção por domingo preserva a seleção e segue no histórico; não se aplica ao balanço. Manual e Misto não cortam a seleção para caber na meta. Teste: `node --test testes/misto-domingo-fechado.test.cjs`.

### 2026-12-10 — Manual e Mista geram com avisos — Setores V385 — ChatGPT

- Prévia e resultado aparecem com pendências; o botão Gerar não pede confirmação prévia do 2×1. O plano 5×2 recusado não é aplicado, nem libera o salvamento oficial. Horário de domingo ausente usa o mais próximo no turno e perfil da data. Teste: `node --test testes/geracao-sem-trava.test.cjs`.

### 2026-12-02 — 📅 5×2 obrigatório adiantado para 14/12/2026 — Setores V363, Encarregados V236 — Claude
- **Contexto (decisão do Gerente):** a empresa determinou o início da escala 5×2 em **14/12/2026** (6×1 até 13/12). Antes o corte era 16/12/2026 (vigência da EC 141). 14/12 é **segunda-feira**, então o corte passou a cair na virada da semana (antes 16/12 era quarta, partindo a semana no meio).
- **O que mudou:** só as **datas de corte** e os textos. `const CORTE='2026-12-14'` em três lugares de cada app (camadas V286/V190 `escalaMotor`, V290/V194 `motor5x2` e V322/V202 `v322ModeloEscala`) + o literal de fallback em `mesUsa5x2`/`mesTem5x2`. Os textos da tela (card "📅 Modelo da escala", janela do Gerar, rodapé) e as respostas do Gabriel passaram de "15/12→16/12" para "13/12→14/12". **Motor, auditoria, geração e histórico inalterados.**
- **Empilhado no #191 (V235):** esta branch (`claude/v363-v236-corte-5x2-14-12`) parte da branch do **PR #191** (Encarregados V235, "6×1 só com CCT na vigência da EC 141") para não sobrescrever aquele trabalho. O V235 continua intacto; o aviso dele passa a poder aparecer em **dezembro/2026** (mês misto). Quando o #191 entrar no `main`, rebasear.
- **Testes:** `testes/rodar.js` atualizado — sondagens do corte (`testarModeloEscala`, `testarMotoresPorData`, `testarMotor5x2Nucleo`) de 15/16-dez para 13/14-dez; textos do Gabriel idem; o teste `#v194Aviso6x1Cct` do #191 não foi mexido (usa out/2026 e jan/2027). Também **reaplicada a correção do teste `kpiQuadro`** (chamava só `renderHomeSetores()`; faltava `renderHome(true)` para o card "Pessoas no quadro" existir — era bug do teste, não do app).
- **Para quem continuar:** falta **limpar o comentário `HISTÓRICO DE VERSÕES`** dos dois apps e passar para o CHANGELOG — mas isso mexe no teste de metadados (seção 3.7 confere a 1ª entrada do histórico) e no processo da seção 3 do AGENTS.md, então é mudança à parte, depois que #190/#191 entrarem. E o **backend Supabase** (sync do histórico) está desenhado em `docs/DESIGN_SUPABASE_SYNC.md`, aguardando autorização para criar o projeto na nuvem.

### 2026-11-24 — Portaria MTE 2.041/2026 (regime compensatório) + 🤝 dupla do domingo — Setores V362, Encarregados V231/V232/V233 — Claude
- **Setores V362 + Encarregados V231 — ⚖️ base legal do regime compensatório mensal (Portaria MTE 2.041/2026, EC 141), DESLIGADA por padrão:** `window.v362Compensatorio` calcula o mínimo de folgas do mês (`minimoFolgasMes` = ⌈dias×2÷7⌉: 9 na maioria dos meses, 8 no fevereiro de 28 dias — Art. 4º §4º), além de `domingosDoMes` e um `verificar` independente (mínimo mensal + teto de 6 dias seguidos — Art. 4º §3º — + domingo de folga 1x a cada 3 semanas no comércio — Art. 5º §4º). `v274Regime` passa a aceitar `regime:'compensatorio'`; o Gabriel responde "quantas folgas o mês precisa". Não muda o motor nem as regras atuais — só calcula e confere. Teste `testarRegimeCompensatorio` (nos dois apps). PR #185 (squash `04e87e6`), mergeada e no ar ✅.
- **Encarregados V232 — 🤝 dupla do domingo:** no Automático, o Laticínio entra junto com um setor âncora (de fábrica, Açougue) e a 3ª vaga roda entre os outros. Bônus no placar do `escolherDomingo`; preferência FORTE, não trava (2×1, nunca 3 domingos seguidos, 3 setores diferentes e 1 Enc + 1 Sub continuam acima); fallback automático se o setor âncora não puder. Configurável em ⚙️ Configurações → Mais opções → 🤝 Dupla do domingo (`window.encSetorAncoraDomingo`, localStorage `enc.setorAncoraDomingo`). Teste `testarDuplaDomingo`. PR #186 (squash `406768f`), no ar ✅.
- **Encarregados V233 — ajuste da dupla do domingo:** o bônus agora premia o setor âncora só quando ele é a **2ª âncora** (o complementar Enc/Sub do Laticínio: Lat enc → açougue sub; Lat sub → açougue enc), e não quando cai na 3ª vaga que roda. Mudança de 1 linha no `escolherDomingo` (`grupo.some(...)` → `setor(equipe[lider])===_anc`). PR #187 (squash `b7b1bea`), no ar ✅.
- **Para quem continuar:** a próxima etapa do compensatório é **ligar no gerador** para DISTRIBUIR as folgas respeitando o mínimo mensal (hoje o app só calcula e confere) — mexe fundo no motor, fazer com a suíte verde e coordenação do Manus. `docs/INICIO_NOVA_CONVERSA.txt` e os manuais no Claude Docs ainda pendentes para V362/V231–V233 (precisam de prints).
### 2026-11-21 — Documentação em dia: Setores V357–V360 + Encarregados V227 — Claude
- **Contexto:** pedido do Gerente — fechar a lacuna do CHANGELOG/diário das versões do Claude que já estavam no `main` (a documentação vinha sendo adiada "para o próximo PR"). As versões já estavam mergeadas e no ar; esta entrada só documenta.
- **Setores V357 — 📂 Abrir histórico de outro mês, o Gerente escolhe:** ao abrir um histórico de mês diferente do da tela e com escala pronta, o app pergunta "ver a escala daquele mês" ou "usar como mês passado". Em `escolherAberturaArquivo`; a lógica antiga virou `usarComoMesPassado` (igual à Encarregados V222). PR #172.
- **Setores V358 — 🛌 Folga fixa no painel "Esta semana" só de quem trabalha o domingo:** em `infoDia`, a folga fixa de um dia de semana só aparece se a pessoa trabalha o domingo que abre a semana (helpers `trabalhaNoDomingoSnap` + `mostraFolgaFixa`; quem nunca pega domingo — foraDom — mantém). Só a tela do início do setor; motor/grade/Excel iguais. Teste `testarInicioFolgaFixaSoComDomingo`. PR #174.
- **Setores V359 — 🕙 Domingo especial até 23:40:** o teto do perfil especial em `listaHorariosDomingoParaData` passou de 21:40 para 23:40 (o slot 15:00–23:40 já existia na lista). Regular segue 20:40; feriado/balanço iguais. Teste `testarDomingoEspecialAte2340`. PR #174.
- **Setores V360 + Encarregados V227 — 📅 5×2: a sugestão da 2ª folga não casa folgas seguidas e espalha:** no `v323Folga2.sugerir` (base) e no override de aprendizado (V324/V204): (1) a 2ª folga nunca cai no dia **vizinho** da 1ª (peso dominante — regra dura); (2) espalha as 2ªs folgas 1 por dia (Setores: no mesmo setor; Encarregados: entre todos, sem setor), só dobrando se faltar dia. O dia preferido aprendido só é usado se não for vizinho da 1ª e o dia estiver livre. Testes `testarSugestao2aFolgaMesmoSetor` (Setores) e `testarSugestao2aFolgaEnc` (Encarregados); `testarHistoricoTudo` generalizado para um dia-alvo não-vizinho. PR #178 (squash `6d70ab7`), mergeada e no ar (Vercel produção ✅).
- **Suíte:** `node rodar.js` (completa) verde a cada versão (`✅ Tudo certo`, ~1450 s, 0 falhas reais); verificações focadas 13/13 (Setores V360) e 11/11 (Encarregados V227).
- **Armadilha nova:** o teto de adjacência da 2ª folga (V360/V227) **domina** o espalhamento por setor — ao mexer no `sugerir`, mantenha o peso da adjacência acima do `cont[d]` do setor, senão volta a "casar folgas seguidas".
- **Para quem continuar:** a **Encarregados V228** (validar a 2ª folga do 5×2) é do Manus — documentação dela com ele. **Manuais no Claude Docs** (Setores e Encarregado) ainda pendentes para V357–V360/V227 (precisam de prints). A documentação do repositório (CHANGELOG, este diário, INICIO) está em dia até Setores V360 / Encarregados V227.

### 2026-11-15 — Revalidação de compensações — Encarregados V226 — ChatGPT
- Correção preventiva: validar datas restauradas, desabilitar opções inválidas e atualizar prévia ao remover compensação. — ChatGPT


### 2026-11-15 — Agendamento de folgas herdadas — Encarregados V225 — ChatGPT
- Adicionados seletor de data e botão Salvar para folgas compensatórias de feriados anteriores, com validações de cobertura e persistência local. — ChatGPT


### 2026-11-15 — Pendências de feriado entre meses — Encarregados V224 — ChatGPT
- Aviso das compensações pendentes, sem concessão automática. Testes e revisão pendentes. — ChatGPT


### 2026-11-12 — Quantidade escolhida na escala À mão — Encarregados V223 — Manus
- **Pedido do Gerente:** retirar o limite de três nomes por domingo apenas na escala À mão. O encarregado escolhe o total; continuam obrigatórios ao menos 1 Encarregado + 1 Subencarregado, pessoas de setores diferentes e no máximo 1 do Laticínio. A regra 2×1, a sequência máxima de dois domingos, o 6×1/5×2, as folgas e o balanço não mudam.
- **Reprodução antes da correção:** a V222 arquivada, com o quadro fictício `encarregados_15_pares.txt`, aceita três pessoas e recusa a quarta com “O domingo já tem 3 pessoas” (sem erro de JavaScript).
- **V223:** auditoria, validação e wrappers do motor permitem a seleção manual completa com qualquer total; Automático e Misto continuam exigindo 3. A tela, ajuda, resumo, Conformidade, prévia e resposta do Gabriel diferenciam os modos; a sugestão manual continua após 3 e acrescenta 1 nome elegível por vez. V222 arquivada e `encarregados/index.html` copiado byte a byte da V223.
- **Teste focal Chromium:** aprovado — gera exatamente 2 e 4 pessoas escolhidas; a sugestão aceita a 5ª pessoa e pode ser desfeita; quando falta Enc ou Sub, oferece primeiro alguém daquela função e preserva as escolhas; continua bloqueando quando falta Encarregado; Automático/Misto exigem 3; sem erro de JavaScript.
- **Suítes integradas V223:** `npm test` passou (`EXIT=0`, 1.385 s) e `npm run test:completo` passou (`EXIT=0`, 1.451 s); ambas terminaram com “✅ Tudo certo”. Os dois novos casos de prioridade de Enc/Sub também passaram no Chromium.
- **Base e rastreabilidade:** branch `chatgpt/encarregados-quantidade-manual`, criada a partir do `main` `777f71a`; commit e estado da PR ficam registrados no GitHub.
- **Manual do Encarregado no Claude Docs:** precisa receber o novo texto/prints (ainda está na V208; fora do repositório e não alterado nesta entrega).

### 2026-11-05 — Abrir histórico de outro mês: o Gerente escolhe — Encarregados V222 — Claude
- **📂 Escolha ao abrir (Encarregados V222):** pedido do Gerente. Sintoma: mandar o histórico de novembro (com a escala de novembro) para o computador da empresa e, ao abrir, a escala não aparecia — só sobrava a lembrança dos últimos domingos. **Causa:** `escolherAberturaArquivo` decide pelo mês: se o mês do arquivo == mês da tela (ou o arquivo não tem escala pronta), **restaura** e mostra a escala; senão, usa como **"mês passado"** e pula pro mês seguinte. Como o computador da empresa abre no mês seguinte (hoje nov → abre dez), abrir novembro caía no caminho "mês passado" e a escala de novembro nunca aparecia, sem opção. **Conserto:** quando o arquivo é de mês diferente **e** tem escala pronta (`temFimDoMes`), agora abre um `modal` com dois botões — "📅 Abrir a escala de [mês] (ver os domingos e quem trabalha)" (chama `restaurar(p)`) ou "➡️ Usar como mês passado de [próximo]" (a lógica antiga, extraída para a função `usarComoMesPassado`). Mesmo mês ou arquivo sem escala seguem como antes. **Só o Encarregados** (o Setores já tinha o comportamento aceitável de "voltar o mês" via snapshot).
- **Comparação Setores × Encarregados:** os dois `escolherAberturaArquivo` têm a mesma estrutura; a diferença é que o Setores grava o snapshot completo (`v183GravarSnapshotProjeto`) e diz "para rever, é só voltar o mês". No Encarregados o registro guardado (`dbGuardarRegistro`) não era surfaçado ao voltar o mês. A janela de escolha resolve direto o que o Gerente queria: ver a escala do mês do arquivo.
- **Testes:** `testarEncFeriasProgramadas` (gate ≥222) monta um `proj` de outubro com escala pronta, põe a tela em novembro, chama `escolherAberturaArquivo` com um `restaurar` stub e confere que a janela aparece com os dois botões e que "Abrir a escala" chama o restaurar. O ida-e-volta ARH-22 continua verde (abre no mesmo mês → sem janela). Suíte completa verde (1616 s).
- **Feito com o plugin Superpowers** (carregou nesta sessão de código): `systematic-debugging` (achar a causa comparando os dois apps), `test-driven-development` (vermelho→verde) e `verification-before-completion` (suíte antes do PR).
- **Merge:** PR #170 já no `main`. Próximo: Setores V357, Encarregados V223.

### 2026-11-05 — Férias: busca sem resultado mostra "— nenhum encontrado —" — Setores V356, Encarregados V221 — Claude
- **🔎 Busca sem resultado (Setores V356, Encarregados V221):** pedido do Gerente. Na lista de marcação do passo 🏖️ Férias (a lista V355/V220), quando a busca por nome/matrícula não casa com ninguém, a lista ficava **vazia** (parecendo travada). Agora `aplicarBuscaPessoas` conta as linhas visíveis e, quando há busca + há gente na equipe + nenhuma linha casa, cria/mostra `#v347SemResultado` / `#v212SemResultado` com "— nenhum encontrado —". Busca vazia ou com resultado esconde a mensagem. Feito nos dois apps, com teste de regressão (gate Setores ≥356 / Enc ≥221). TDD (vermelho→verde). Merge: PR #169 já no `main`.

### 2026-11-05 — Férias: marcar vários funcionários de uma vez — Setores V355, Encarregados V220 — Claude
- **👥 Cadastro em lote (Setores V355, Encarregados V220):** pedido do Gerente — em vez de um seletor de um funcionário por vez, o passo 🏖️ Férias passou a ter uma **lista de marcação** (checkbox). O fluxo: define o período uma vez (o fim ainda preenche com 30 dias ao definir o início — V352/V218), marca vários na lista e toca em "➕ Adicionar férias dos marcados"; todos entram com o **mesmo período** de uma só vez.
- **Como ficou no código:** o `<select>` `v347Pessoa`/`v212Pessoa` virou uma lista `#v347Pessoas`/`#v212Pessoas` de `<label><input type=checkbox>…`. Novas funções `preencherListaPessoas()` (reconstrói preservando as marcações via um Set), `aplicarBuscaPessoas()` (filtra por nome/matrícula sem perder marcação nem foco) e `atualizarContagemPessoas()`. O `render()` passou a chamar `preencherListaPessoas()` no lugar de `preencherPessoas(select)` (a `preencherPessoas` antiga ficou, sem uso). O handler do `v347Add`/`v212Add` agora lê todos os checkboxes marcados, valida o período uma vez e faz push de cada um, **deduplicando** por `matrícula|nome|início|fim` (mesma pessoa + mesmo período não duplica); depois `render()` e **limpa as marcações**. Botões "☑️ Marcar todos" (só os visíveis, respeita a busca) e "◻️ Limpar". No Setores grava `setor:setorAtual()` em cada entrada (V353) e a lista vem de `window.equipe`; no Encarregados vem de `eqList()`.
- **Testes:** `testarFeriasProgramadas` (gate ≥355) e `testarEncFeriasProgramadas` (gate ≥220) marcam 2 checkboxes, definem início 01/12 (fim auto 30/12), incluem e conferem 2 entradas com o mesmo período, a contagem, a limpeza das marcações e que reincluir não duplica. Suíte completa verde (1689 s).
- **Merge:** PR #167 já no `main`.
- **Para quem continuar:** cadastro de férias agora é em lote nos dois apps. Próximo: Setores V356, Encarregados V221.

### 2026-11-04 — Imprimir férias: escolher todos os meses ou um mês — Setores V354, Encarregados V219 — Claude
- **🖨️ Janela de escolha na impressão (Setores V354, Encarregados V219):** pedido do Gerente — ao tocar em "🖨️ Imprimir relação de férias" abre uma janela perguntando se quer imprimir **todos os meses** do ano ou só **um mês**. "📅 Imprimir todos os meses" segue como antes (ano inteiro, 12 blocos); escolhendo um mês no seletor e "🖨️ Imprimir este mês", a folha sai só daquele mês (1 bloco, com o título "Fevereiro de 2027", por exemplo).
- **Como ficou no código:** `imprimirRelacao(mesEspecifico)` ganhou um parâmetro opcional (índice 0–11); sem ele, imprime os 12 meses (comportamento V351). Nova função `abrirJanelaImprimir()` monta a janela (overlay fixo, estilo do app, Cancelar + Esc) e chama `imprimirRelacao()` ou `imprimirRelacao(m)`. O botão 🖨️ passou a chamar `abrirJanelaImprimir` em vez de imprimir direto. O seletor já abre no mês de hoje. Exposto em `window.v347Ferias`/`window.v212Ferias` (`abrirJanelaImprimir`). Ids: Setores `v354Impr*`, Encarregados `v219Impr*`.
- **Testes:** `testarFeriasProgramadas` (gate ≥354) e `testarEncFeriasProgramadas` (gate ≥219) abrem a janela pelo clique no botão, imprimem um mês (1 bloco, título com "Fevereiro") e todos (12 blocos), e conferem que a janela fecha. Suíte completa verde (1816 s).
- **Merge:** PR #165 já no `main`.
- **Para quem continuar:** impressão de férias agora pergunta o alcance (ano todo ou um mês) nos dois apps. Próximo: Setores V355, Encarregados V220.

### 2026-11-03 — Trava dura, relação por mês + imprimir, fim automático e férias por setor — Setores V350–V353, Encarregados V216–V218 — Claude
- **🔒 Trava dura de férias + aviso (Setores V350, Encarregados V216):** pedido do Gerente — "mesmo que o funcionário seja escalado por engano, o sistema não pode deixar e tem que avisar". `removerFeriasDaEscala()` varre `trabalhoDomingo`/`trabalhoFeriado` e **tira** quem está de férias ao fim do `montarEscalaFeriados` (a cada geração e mudança de feriado), então ninguém de férias fica escalado, aconteça o que acontecer. Clique manual num domingo (Setores V330 / Enc V206) ou feriado (Setores V342 / Enc V209) é bloqueado com aviso. A **Conformidade** ganhou o item "Ninguém de férias pode ser escalado" — verde quando ok, **VERMELHO** listando quem, se escapar. Não mexe no motor.
- **🖨️ Relação de férias por mês + imprimir (Setores V351, Encarregados V217):** no passo 🏖️ Férias a lista passou a mostrar os **12 meses** (Janeiro…Dezembro) do ano, com os meses sem ninguém como "— ninguém —". Novo botão "🖨️ Imprimir relação de férias" gera uma folha com o ano todo separado por mês (nome + período), usando uma **área própria** (`#v347FeriasPrint` / `#v212FeriasPrint`) mostrada só no modo de impressão (classe `imprimindo-ferias`), sem mexer na impressão da escala. As datas continuam (necessárias pra trava); só a organização é por mês.
- **🗓️ Fim preenche com 30 dias (Setores V352, Encarregados V218):** ao definir a **data de início** das férias, o app já preenche a **data de fim** com 30 dias (ex.: 01/12/2026 → 30/12/2026). É um atalho: o fim continua editável — se mudar à mão, o app respeita (`fimAuto`) e não sobrescreve ao trocar o início; só recalcula quando o fim está vazio ou ainda no valor automático.
- **🏢 Férias separada por setor (Setores V353 — só na Escala de Setores):** a lista e a impressão de férias passam a mostrar só o pessoal do **setor aberto** (Açougue mostra Açougue, Mercearia mostra Mercearia). Cada férias cadastrada grava o setor em que foi feita (campo `setor` = `setorAtual()`); a lista/impressão filtram por `pertenceAoSetor(v)` contra `setorSelecionado`. Férias antigas (sem `setor`) aparecem se a pessoa estiver na equipe carregada daquele setor; sem setor definido, mostra tudo. O **Encarregados não muda** (carrega todas as equipes juntas, decisão do dono: "Só Setores").
- **Merges:** PRs #160 (Setores V350/Enc V216), #161 (Setores V351/Enc V217), #162 (Setores V352/Enc V218) e #163 (Setores V353) já no `main`. Cada uma com a suíte completa verde antes do merge.
- **Para quem continuar:** a série de férias programadas está completa nos dois apps; só a Escala de Setores filtra por setor. CHANGELOG, este diário e os manuais (Claude Docs) atualizados até Setores V353 / Encarregados V218.

### 2026-11-03 — Férias vira passo próprio + vai no histórico do mês — Setores V348–V349, Encarregados V213–V215 — Claude
- **🏖️ Passo próprio (Setores V348, Encarregados V214):** a área de Férias **saiu de ⚙️ Configurações / 📅 Mês e opções** e virou o **primeiro passo** da barra (antes de Equipe), com painel `#feriasCard` e a barra de baixo mostrando "Ir para a Equipe ▸". Feito **sem renumerar** os passos (risco alto): o botão fica no **fim do DOM** (índice novo) e vai pro começo da barra por **CSS `order:-1`**; o `v45GotoStep`/`v80GotoStep` continuam por índice de DOM. No Setores o **modo operacional** (`OP`/`gotoOperacional`/`atualizarBarra`) aprendeu a reconhecer o passo Férias. No Encarregados o Resumo era detectado por "último passo" (`stepButtons.length-1`) → virou detecção pelo painel `resultadoCard` (helper `idxResumo`), senão o passo Férias no fim do DOM roubaria o "Baixar planilha". Os testes de ordem passaram a ler a **ordem visual** (por CSS `order`), esperando `Férias → Equipe → …`.
- **🗓️ Lista só no mês de início (Setores V348, Encarregados V213):** uma férias que cruza o mês (ex.: 03/11 a 02/12) aparecia na lista em Novembro E Dezembro; agora só no mês em que **começa** (o retorno fica subentendido). Mudança só no `render` (agrupa por `v.inicio`).
- **💾 Férias no histórico do mês (Setores V349, Encarregados V215):** antes as férias ficavam só no aparelho (`localStorage`); agora vão também dentro do histórico guardado (`planejamento.feriasProgramadas`, no `montarProjeto`). Ao **restaurar** um histórico, as férias dele são **juntadas** às do aparelho por `window.v347Ferias.mesclar` / `window.v212Ferias.mesclar` — **nunca apaga nem sobrescreve** as atuais e **não duplica** (chave `matrícula|nome|início|fim`). Assim as férias viajam entre aparelhos sem um histórico antigo apagar as novas. Decisão: merge (não replace), ao contrário do `datasBalanco` que é substituído.
- **Merges:** PRs #158 (Setores V348), #159 (Encarregados V214) já no `main`. A V349/V215 entra na próxima.
- **Para quem continuar:** os dois apps agora têm o passo próprio de Férias e salvam as férias no histórico. Manuais no Claude Docs atualizados (Setores V349, Encarregado V215, descrevendo o passo próprio).

### 2026-11-03 — Férias programadas + faxina da Banca + merges — Setores V344–V347, Encarregados V209–V212 — Claude
- **🏖️ Férias programadas (Setores V347 e Encarregados V212):** novo quadro em ⚙️ Configurações (Setores) / 📅 Mês e opções (Encarregados). O Gerente escolhe funcionário + início + fim; a lista aparece por mês do ano selecionado, com 🗑️. Guardado no aparelho (`localStorage` `setores.v347Ferias` / `encarregados.v212Ferias`). Na geração, quem está de férias **não é escalado** (domingo, feriado ou dia normal): aparece "Férias" na grade e "FÉRIAS" no Excel; quem volta no meio do mês volta a ser escalado. Helper global **`estaDeFeriasNaData(i, data)`** e `window.feriasProgramadas`. Encaixes marcados `// V347` / `// V212`: `podeDomingo`, `statusDiaSet`/`statusDiaEnc`, montagem dos feriados, `_excelStatus`, resumo do dia e (Enc) cobertura e grade por pessoa. **Armadilha:** no Encarregados `equipe` é `let` e não vai no `window` — o helper usa um acessor `eqList()` que lê o estado real (mesma lição da V210). Sem férias marcadas, o motor é idêntico ao de antes. Decisões do Gerente: período com datas (não mês inteiro) e ano = o selecionado na tela. Por enquanto só Setores tinha; agora os dois têm.
- **🧹 Banca de Revisão / faxina (Setores V345/V346, Encarregados V211):** removidas 13 funções mortas (8 Setores + 5 Encarregados), cada uma conferida no repo inteiro (incluindo `testes/`), sem chamada por nome dinâmico, e **provada pela suíte completa verde** — análise estática não conta como prova. Dois sustos de rigor evitados: `contarFolgasNaData` (usada por teste, mas só na página dos Encarregados) e o par `_zipStored`/`_xlsxStyleForCell` (o Excel sai por outro caminho vivo, `_zipFromTemplate→_zipStoredBytes`). Conserto de data (virada p/ 01/11): a resposta do assistente sobre o regime voltou a começar com "Regime em vigor:" na janela de escolha (`resumoAtual`, nos dois apps).
- **🗓️ Outras já no main:** Setores **V344** (folga de feriado evita o mesmo turno de folga — DSR/folga fixa — como último recurso); Encarregados **V209** (feriado clicável + mover a folga) e **V210** (regime de domingo 2×1/2×2/Misto).
- **🪑 Comando `/banca`** (`.claude/commands/banca.md`): Banca de Revisão com 3 jurados (bugs/code-review, segurança/security-review, limpeza/simplify), placar JURADOS 3/3 + veredito APROVADO/REPROVADO. Sempre pergunta **enxuta ou completa** antes de rodar; regra de rigor ("a Banca não pode errar"). O `.gitignore` passou a versionar só `.claude/commands/`.
- **Merges:** PR #156 (V345→V347 + Encarregados V211 + /banca) mesclada no `main`. A V212 entra na próxima.
- **Para quem continuar:** os **manuais no Claude Docs** (Setores V343→V347, Encarregado V208→V212) ainda precisam de prints novos (férias, regime de domingo, feriado clicável). A documentação do repositório (CHANGELOG, este diário, INICIO) já está atualizada.

### 2026-10-28 — Mover a folga de feriado para outro dia, com janela — Setores V343 — Claude
- **Pedido do Gerente:** na tabela de feriado, clicar na sugestão de folga e ter uma janela perguntando se quer **aceitar** ou **mover para outro dia**; ao escolher mover, a **linha do funcionário muda de cor**, o usuário clica noutro dia dentro das regras e a sugestão move; depois de mover, a janela aparece de novo (aceitar a nova ou mover outra vez).
- **O que mudou:** em `renderPreviaFolgasFeriado` cada `<tr>` ganhou `data-pv-row` e cada `<td>` `data-pv-date`; a faixa de datas (`fim`) passou a incluir a janela de compensação (feriado+20) dos feriados com gente trabalhando, para os dias de mover serem colunas visíveis. Nova camada `window.v343FolgaFeriado` (um `<script>` no fim do body) com um ouvinte de clique no **window em captura** (roda antes do V330/V337/V342): tocar numa 💡 sugestão (`data-pv-ace="0"`) abre a janela (✅ Aceitar → `aceitarSugestaoFolgaFeriado`; 📅 Mover → modo de movimento). No modo de movimento, a linha fica amarela (`.pv-mover-linha`) e os dias válidos verdes (`.pv-mover-ok`, via `diaValidoComp`: 1–20 dias depois, não-domingo, sem DSR/bloqueio/outro feriado, `candidatoPodeReceberDSRPorTurno`); clicar num dia verde grava `sugestoesFolgasFeriado[d_i]` no novo dia, re-renderiza e reabre a janela; clicar fora da linha, ou Esc, cancela.
- **Teste novo:** `testarMoverFolgaFeriado` (nov/2026): abre a janela, pinta a linha (15 dias verdes), move 18/11 → 17/11, reabre a janela, aceita. `testarTabelaFeriadoClicavel` ajustado (o aceite da sugestão agora passa pela janela).
- **Armadilha (REA):** a bateria acusou 1 falha que era do próprio teste — a janela reabre via `setTimeout` depois do re-render, e o teste conferia cedo demais; corrigido com um `waitForTimeout` antes do check. O código não mudou. Bateria completa: ✅ Tudo certo.
- **Assinado:** Claude

### 2026-10-28 — Tabela de feriado toda clicável — Setores V342 — Claude
- **Pedido do Gerente:** “coloque a tabela que está em feriado toda clicável — domingo clicável, feriado clicável, folga de feriado clicável”. O domingo já era clicável (V330); faltavam o feriado e a folga de feriado.
- **O que mudou:** na tabela de prévia (`renderPreviaFolgasFeriado`, id `previaTabelaFolgas`), as células de FERIADO e de FOLGA DE FERIADO ganharam `data-pv-fer` / `data-pv-folgafer` + classe `pv-click`. Nova camada `window.v342FeriadoTabela` (um `<script>` no fim do body) captura o clique no document: feriado 🟡 → `toggleFeriado(d,i)` tira/coloca em `trabalhoFeriado[d]` com as mesmas travas dos cards (AF/EP, `feriadoFixaBloqueiaOFeriado`, e DSR `ehDescansoAssociado`) e re-renderiza (`montarEscalaFeriados` + `renderPreviaFolgasFeriado(true)` + `gerarSugestoesFolgasFeriado`); 💡 sugestão → `aceitarSugestaoFolgaFeriado(d,i)`; folga aceita (Folga Fxx) → apaga `folgasCompensatorias[d_i]`.
- **Armadilha achada e consertada (REA):** a célula só deve virar clicável onde o toque faz algo. Faltava excluir quem está de **DSR** no dia do feriado (`ehDescansoAssociado`): o ✎ aparecia mas o `montarEscalaFeriados` tirava a pessoa de volta (ela está descansando). Agora o render não marca essa célula e o `toggleFeriado` também avisa por toast.
- **Teste novo:** `testarTabelaFeriadoClicavel` (nov/2026): coloca no feriado, tira, aceita 💡 e remove Folga Fxx.
- **Assinado:** Claude

### 2026-10-28 — Regime de domingo 2×1/2×2/Misto + conserto do feriado (os dois domingos) — Setores V341 — Claude
- **Pedido do Gerente:** criar em Configurações a escolha do regime de domingo — 2×1 (hoje), 2×2 (trabalha 2 domingos, folga 2) ou Misto (parte 2×1, parte 2×2; o app escolhe quem). E, antes, consertar a folga fixa no feriado: não pode ser obrigatória se a pessoa não trabalha os domingos que margeiam o feriado.
- **Regime (gated, 2×1 intacto):** `window.v341Regime` (modo + quantidade no 2×2, guardado no localStorage `setores.v341Regime`) expõe `cicloDe(i)` = 3 (2×1) ou 4 (2×2). No Misto, `set2x2()` divide pelos cargos (round-robin, ordem estável por matrícula). O motor (`gerarEscalaDomingos`) usa `cicloDe` para a cobertura ponderada (`fatorDom` = média de 2/3 e 1/2) e, no 2×2, um filtro extra no candidato: **não trabalha se trabalhou o domingo retrasado** (`estadoAnterior(i,idx)[0]`), forçando folgar 2 depois de trabalhar 2. A `faseFolga` do 2×1 só vale para o ciclo 3; o 2×2 se apoia em `fechaDupla` + `domingosDeFolga` + o filtro. `calcularMetasDistribuicaoFuncoes` recebe `cicloDe` e soma 2/ciclo por pessoa. **Com 2×1 tudo é no-op (o 2×1 fica byte a byte).**
- **Feriado (conserto do V340):** `feriadoFixaBloqueiaOFeriado` passou a olhar os DOIS domingos que margeiam o feriado (o de antes `dt-getDay()` e o de depois `dt+(7-getDay())`). O V340 olhava só o de antes; quem trabalhava só o domingo de depois (antecipada caindo no feriado) escapava. Só na tela; o motor (V339) não muda.
- **Armadilha (REA):** a 1ª tentativa da V341 mexia direto em `feriadoFixaObrigatoria` (que alimenta o motor) e quebrava nov/dez de 2027 (“sem folga antecipada (sábado)”). Por isso o motor ficou idêntico ao V339 e a regra nova vive só na função de tela.
- **Testes:** `testarRegimeDomingo` (2×2 e Misto válidos, nunca 3 seguidos, folga 2 depois de 2, cobertura ~metade) e `testarFeriadoFolgaFixaSeTrabalhaDomingo` reforçado (antes, depois, distantes, motor inalterado). Bateria completa ✅.
- **Assinado:** Claude

### 2026-10-27 — Folga fixa só bloqueia o feriado se trabalha o domingo da semana — Setores V340 — Claude
- **Pedido do Gerente (prints da escala à mão):** o Gyan (BALC DE FLV, folga fixa sexta) folga o domingo e aparecia com **🔒 FOLGA FIXA OBRIGATÓRIA** no feriado de sexta (20/11), sem poder trabalhar o feriado. Regra do Gerente: "a folga só é fixa se trabalhar domingo; ele não está trabalhando, então não tem essa folga na semana" → pode trabalhar o feriado. Confirmado por ele na pergunta.
- **Investigação (REA, ✅):** `feriadoFixaObrigatoria(i,dt)` devolve `true` para quem tem folga fixa no dia, com exceção **só para a segunda** (logo após um domingo não trabalhado). Essa função também alimenta `folgaFixaAtivaNaData`, que o **motor** usa (`trabalharBaseNaData`, `candidatoRespeita6x1`, a auditoria 6×1/5×2 e as folgas compensatórias).
- **Primeira tentativa (DESCARTADA):** generalizei a exceção dentro do próprio `feriadoFixaObrigatoria` (olhando `domSemana = dt - dt.getDay()`). Reproduzido com a bateria completa: **quebrou** novembro e dezembro/2027 ("Revisar escala": `21/11 … sem folga antecipada (sábado)`). Causa: num feriado no sábado (ex.: 20/11, Consciência Negra), a folga fixa deixava de ficar ativa para quem não trabalha **aquele** domingo-início-de-semana, mas o motor precisa dela como descanso da compensatória do domingo **seguinte** (21/11). Ou seja: mexer em `feriadoFixaObrigatoria` vaza para o motor.
- **Conserto (shipado):** `feriadoFixaObrigatoria` **voltou idêntico à V339** (motor intacto). Criei `feriadoFixaBloqueiaOFeriado(i,dt)` — mesma regra do Gerente (só bloqueia se trabalha o domingo da semana, `domSemana = dt - dt.getDay()`; para a segunda é idêntico ao `dt-1` de antes) — usada **só na tela dos feriados**: badge 🔒, rádios Trabalha/Folga, `aplicarFolgasFixasNosFeriados`, "✅ Todos trabalham", `validarEscalaSetores`, ↻ Copiar e o info verde "ℹ️ FOLGA FIXA NÃO BLOQUEIA ESTE FERIADO" (antes só para a segunda, agora para qualquer dia). Mês passado/seguinte via `domingoForaDoMesTrabalhado`.
- **Teste novo:** `testarFeriadoFolgaFixaSeTrabalhaDomingo` (V340): FLV folga fixa sexta, feriado sexta 20/11 → folga o domingo 15 = `feriadoFixaBloqueiaOFeriado` false (pode trabalhar); trabalha o domingo 15 = true (bloqueia); e `folgaFixaAtivaNaData` continua **true** na sexta-feriado (motor não muda). **Falha na V339** e passa na V340.
- **Bateria:** completa (ano inteiro), porque mexe em lógica de feriado próxima do motor — resultado no PR.
- **Nota sobre o modelo:** o motor não mudou (folga fixa segue sendo descanso na geração e na auditoria); a mudança é só no que a **tela de feriados** deixa o usuário marcar. Se o Gerente quiser que quem folga o domingo também TRABALHE o dia da folga fixa na geração (6×1 puro), é mudança maior e separada, a combinar.
- **Assinado:** Claude

### 2026-10-27 — Folga da semana cai no dia da folga fixa (FLV/Padaria) — Setores V339 — Claude
- **Pedido do Gerente (print da escala à mão):** Roberto (BALC DE FLV, folga fixa quinta) aparecia com a folga antecipada na **sex 30/10** e a posterior na **sex 06/11**; deveria ser **qui 29/10** e **qui 05/11** (o dia da folga fixa).
- **Investigação (REA, ✅ confirmado):** a escala GERADA grava a folga no dia da folga fixa — `registrarDescansosDoDomingo` usa `dataDescansoAnterior(d,fixa)`/`dataDescansoPosterior(d,fixa)`. Mas a **tela** da escala à mão e os **filtros do motor** usam `descansosDoCandidato`, que escolhia o dia de DSR **permitido mais perto** da folga fixa. Como `diasDescansoProibidos` tira quarta/quinta do FLV (e o sábado da Padaria), a folga fixa na quinta virava sexta. Reproduzido com a planilha fictícia (FLV quinta → sex; Padaria sábado → sex) e comparado com `dataDescansoPosterior` (dava qui, o certo).
- **Conserto:** `descansosDoCandidato` passou a devolver sempre `[dataDescansoAnterior(d,fixa), dataDescansoPosterior(d,fixa)]` — o mesmo par que a geração grava. Assim a tela, o rótulo “(dia da folga)”, as opções “⚠️ Antecipar para…” e os filtros de candidato (`candidatoRespeita6x1`, `candidatoPodeReceberDSRPorTurno`, pontuação por carga de folga) ficam todos coerentes com a escala gerada. A folga fixa é o dia de descanso da própria pessoa; as restrições de setor/DSR não a movem. Quem tem folga fixa num dia sem restrição não muda.
- **Teste novo:** `testarFolgaNoDiaDaFolgaFixa` (V339): FLV folga fixa quinta → qui 29/10 / qui 05/11; Padaria folga fixa sábado → sábado; Frente de Loja folga fixa terça → terça (sem mudança); e a folga mostrada na tela é igual à que a geração grava. **Falha na V338** (3 itens) e passa na V339.
- **Bateria:** rodei a **completa (ano inteiro)** porque mexe no motor — resultado no PR.
- **Assinado:** Claude

### 2026-10-27 — Mudanças da Setores levadas ao Encarregados — Encarregados V205–V208 — Claude
- **Pedido do Gerente:** “Atualizar a versão encarregados com as mudanças que foram feitas na versão setores”. Perguntei quais (algumas mudam regra) e o Gerente escolheu as quatro: Gerar nos passos + Resumo (V332/V338), prévia clicável (V330/V333), folgas de feriado (V327/V328) e À mão pede concordância (V331). **Não se aplicam** ao Encarregados: Gerência/SESMT/TST (V325/V326/V336), quantidade por domingo (V329 — no Encarregados o domingo tem 3 pessoas), janela de horário (V337 — sem horário de domingo por pessoa), logo e botões da tela inicial (V334/V335).
- **Uma versão por assunto:** V205, V206, V207, V208 (mapa técnico na seção 3). V205–V207 ficaram em `versoes_anteriores/`.
- **V207 — defeitos reproduzidos antes de corrigir** (✅ confirmados): sugestão “F15” de quem saiu do domingo-feriado 15/11 (`15_30` no teste) e 4 de 32 pessoas com folgas fora da ordem 2→15→20. Depois: 0 e 0; folgas sem data iguais (56, por causa do limite de 2 por dia).
- **V208 — decisão de escopo (confirmar com o Gerente):** a composição do domingo (3 pessoas, Enc + Sub, setores diferentes) **continua bloqueando**; só 3 domingos seguidos e folga no feriado viraram concordância. A 1ª rodada da suíte achou 2 regressões (↻ Copiar criava 3 seguidos; o Gabriel não explicava mais o 3º seguido) — corrigido com `motivoTela`/“só no toque”.
- **Testes novos:** `testarEncResumoGerar`, `testarEncPreviaClicavel`, `testarEncFolgaFeriadoQuemTrabalha`, `testarEncAMaoConcordancia` — cada um falha na versão anterior e passa na nova. A conferência da ordem dos passos do Encarregados espera “Resumo” a partir da V205.
- **Bateria rápida:** ✅ Tudo certo (Setores V338 + Encarregados V208).
- **Manuais:** Manual do Encarregado → V208 (5 passos com “Resumo”, 🚀 Gerar nos passos 3 e 4, concordância no À mão, prévia clicável, folga só de quem trabalha e na ordem; 4 prints novos) e Roteiro do Beta → V208 (cenário 13 com a concordância e cenário 17 “Prévia clicável”).
- **Assinado:** Claude

### 2026-10-27 — Textos do Resumo + manuais (2ª rodada) — Setores V338 — Claude
- **Pedido do Gerente:** “faça todas as correções” (as pendências da atualização geral).
- **App (V338, só texto, linhas com `// V338`):** frase curta do passo 5 em `CURTA['Passo 5 de 5']` (camada V202); slide do passo 5 em `SLIDES` (tour “Como usar”: título “Passo 5 — Resumo”); respostas do Gabriel em `respDia` (domingo sem escala gerada), `exigeEscala`, “Como guardar”, a resposta de histórico/Excel/WhatsApp e a de avisos (passavam a “passo 5 — Gerar”); e a do balanço (“Marque no passo Balanço” → “⋮ → Configurações da escala → 📦 Domingos de balanço”). Nenhuma regra muda. O app de Encarregados continua com o passo 5 “Gerar” (lá o Gerar não mudou de lugar).
- **Teste novo:** `testarTextosResumo` (V338): caixa azul do passo 5 fala do Resumo; o tour chama o passo 5 de Resumo; sem escala gerada, “Quem trabalha dia 11?” e “Tem dia descoberto?” mandam gerar “no passo 3 ou 4”; “Quem faz o balanço?” indica as Configurações. **Falha na V337** (4 itens) e passa na V338.
- **Manuais:** Setores → V338 com mais 10 prints novos e as seções V266/V267; Encarregado com mais 6 prints novos. Continuam antigos só prints de telas que não mudaram: data de admissão, Por turno, sugestão de funcionários, um feriado com sugestão e cartão do domingo (Setores); montar equipe/local da planilha, escala à mão, sugestão, domingo completo, conferência, feriados fechados/aberto, aceitar todas, conformidade, calendário, liderança fora, cartão do domingo, por pessoa, arquivo de novembro e folga no balanço (Encarregado).
- **Bateria rápida:** ver resultado no PR.
- **Assinado:** Claude

### 2026-10-27 — Janela do horário ao colocar alguém pela tabela de prévia — Setores V337 — Claude
- **Pedido do Gerente** (print do celular, À mão, passo 4): dá para tocar para tirar quem está escalado e tocar para colocar de novo; como vira escala à mão, ao colocar tem que abrir uma janela para escolher o horário.
- **Antes:** o `toggle` da V330 colocava a pessoa com o **1º horário da lista** (06:00) sem perguntar.
- **Como ficou:** bloco **V337** no fim do arquivo (`window.v337HorarioTabela`, ver mapa técnico). Toque que vai **colocar** um operacional → janela "⏰ Que horário … vai trabalhar?" com os horários do domingo em botões grandes (≥48 px, `tabular-nums`), ⭐ no mais perto do horário de sempre, "↩️ Cancelar (não coloca)", Esc e toque fora também cancelam. Tirar continua com 1 toque; liderança/balanço/`foraDom` continuam com a V330. Fora do À mão a janela avisa que a escala passa a ser à mão (a V333 congela ao escolher).
- **Teste novo:** `testarHorarioAoColocarPelaTabela` (V337, CPD fictício, outubro/2026): clique de verdade na célula (`el.click()`, porque o cabeçalho fixo cobre a tabela para o mouse do Playwright) → abre a janela com os 10 horários sem colocar antes; escolher o último → entra com ele; tocar de novo tira sem janela; Cancelar não coloca. **Falha na V336** (3 itens) e passa na V337.
- **Bateria rápida:** ✅ Tudo certo antes (V336) e depois (V337).
- **Documentação e manuais:** atualizados neste PR a pedido do Gerente ("atualização geral, inclusive de manuais"): CHANGELOG, README (faixa das versões anteriores), este PASSAGEM, INICIO_NOVA_CONVERSA e os três manuais no Claude Docs (Setores → V337, Encarregados → V204, Roteiro do Beta → V204 com 16 cenários). Prints sempre com os dados fictícios de `testes/dados` (Frente de Loja 50 e CPD 6; Encarregados 15 pares), tirados com Playwright em 390×844, escala 2. **Dica técnica:** a página rola numa área interna — `window.scrollTo` não mexe; use `locator(...).scrollIntoViewIfNeeded()` do Playwright (e, na tabela da prévia, ajuste o `scrollLeft` do contêiner para a coluna do domingo não ficar atrás da coluna dos nomes).
- **Assinado:** Claude

### 2026-10-27 — Aviso para reimportar quando o quadro é de versão antiga (sem TST) — Setores V336 — Claude
- **Pedido do Gerente:** a Gerência e o TST "sumiam" para quem já tinha o quadro salvo de uma versão antiga. Diagnóstico (provado com a planilha real FPRE815.xlsx do Gerente): o código de Gerência/TST (V325/V326) é **idêntico** entre V330 e a versão atual — a Gerência (3) e o SESMT (1) aparecem no quadro, no mapa função×horário e no tempo de serviço **depois de reimportar**. A causa é o **quadro salvo no aparelho (V153)**: importado por uma versão anterior à V325, ficou sem Gerência/TST, e o app carrega esse quadro salvo sem reprocessar. **Sem service worker** (não é cache de SW) — é o quadro persistido.
- **Como ficou** (`setores/index.html`): (1) na importação (~linha 10524) o `salvarQuadro` passa `versaoApp` = número da versão lido do `<title>`. (2) módulo **V336** (`window.v336AvisoTst`, script perto dos módulos V33x): mostra um aviso no topo de `#homeSetores` quando `todasEquipes` tem gente, **não há ninguém de TST/SESMT** (setor `sesmt`/cargo "técnico seg trabalho") e `v219QuadroInfo().versaoApp < 336`. O aviso tem botão "📥 Reimportar planilha" (chama `#btnImportarERPHome`) e um ✕ que dispensa na sessão. CSS `.v336-aviso`. **O aviso menciona só o TST** (a Gerência volta junto, a pedido do Gerente).
- **Por que o limiar 336:** importações antigas e as da V325–V335 não têm `versaoApp` (só a V336+ carimba). Então o aviso pode aparecer, como falso-positivo, para uma loja que de fato não tem TST e foi importada antes da V336 — mas some de vez após uma reimportação na V336 (passa a ter `versaoApp=336`). Loja com TST nunca vê o aviso.
- **Teste novo:** `testarAvisoReimportarTst` (V336): quadro sem TST → aviso visível com botão, mencionando só o TST (não a Gerência); com um TST → aviso some; ✕ dispensa.
- **Bateria completa:** ✅ Tudo certo. V336 neste PR.
- **Assinado:** Claude

### 2026-10-27 — Botões distribuídos no desktop + nome "Deposista" corrigido — Setores V335 — Claude
- **Pedido do Gerente:** (1) na versão desktop os botões da tela inicial ficavam amontoados num bloco 2×2 à esquerda, com muito espaço vazio à direita; devem ficar distribuídos pela tela de forma harmônica. (2) No mapa de concentração (função × horário) o nome "Depositista" está errado — o cargo é "Deposista".
- **Como ficou** (`setores/index.html`):
  - **Botões (CSS do `.home-actions-alinhadas`):** adicionada a regra `html[data-runtime="desktop"] .home-actions-alinhadas{display:flex;flex-wrap:wrap;gap:12px}` + `.erp-btn{flex:1 1 200px;width:auto;min-width:160px}`. No desktop os botões crescem igual (flex:1) e preenchem toda a largura da faixa; o Importar mantém o destaque amarelo. No celular/APK (`data-runtime` mobile/apk) continua o grid 2 colunas da V334 (a regra é só para desktop). `data-runtime` é setado em ~linha 2865 (`apk`/`mobile`/`desktop`).
  - **Nome Deposista (`REGRA_FUNCAO` em `funcaoDoCargo`, ~linha 10764):** a regra `[/DEPOSIST|DEPOSITIST/,'Depositista']` relabelava o cargo DEPOSISTA do ERP como "Depositista" (com "ti" a mais). Trocado o rótulo para `'Deposista'`. As duas grafias do ERP (DEPOSISTA e DEPOSITISTA) continuam unificadas, agora sob "Deposista".
- **Teste:** `testarLogoEBotoesHome` (bloco `>=335`, viewport 1366 do `novaPagina` já é desktop): confere que o wrap é `flex`, os botões preenchem da borda esquerda à direita e têm a mesma largura; e que `window.v199Graf.funcaoDoCargo('DEPOSISTA')`/`('DEPOSITISTA')` retornam "Deposista".
- **Bateria completa:** ✅ Tudo certo. V335 neste PR.
- **Assinado:** Claude

### 2026-10-26 — Logo corrigida (estava corrompida) + botões da tela inicial alinhados — Setores V334 — Claude
- **Pedido do Gerente:** (1) a logo do Supermercados Guanabara estava **corrompida** no Setores — a parte de baixo (a ponta do triângulo) vinha embaralhada. (2) levar o alinhamento dos botões da tela inicial (de uma variante local "botoes_alinhados" da V330) para a versão oficial.
- **Diagnóstico da logo (cuidado, tem pegadinha):** o `<img class="brand-logo">` é a única imagem embutida (um webp). Existem DUAS variantes, as duas com o mesmo prefixo base64 `UklGRv5p` e o mesmo tamanho de string, mas conteúdo diferente: (a) a **corrompida** (md5 do webp `165fe38c…`) — o `file` reconhece como webp e o Chromium até renderiza (420×276), mas o ImageMagick recusa ("insufficient image data"); os dados do bitstream divergem perto do char ~31356 e a base sai embaralhada. (b) a **íntegra e completa** (md5 `a9eb1ec…`, 420×276 com a ponta do triângulo) — a que o app de **Encarregados** já usava boa. Havia ainda uma 3ª, a da **V204** (prefixo `UklGRkpb`, 420×214), mas essa é a **CORTADA** embaixo (sem a ponta) — NÃO usar, o teste `logo do Guanabara completo` (linha ~332/793, `h/w>0.6`) justamente barra a cortada.
- **Como ficou** (`setores/index.html`): (1) o data-URI corrompido foi trocado pelo **íntegro completo copiado do app de Encarregados** (agora os dois apps têm a logo idêntica, md5 do data-URI `28ba570b…`). A logo também vai para a impressão e o Excel (lida de `.brand-logo` em ~linha 12107), então vale em todo lugar. (2) os 5 botões da tela inicial foram envolvidos num `<div class="home-actions-alinhadas">` + CSS novo (grid 2 colunas; Importar ocupa a linha toda; responsivo em ≤600px) — só posicionamento, não muda ícones/textos/cores/ações.
- **Teste novo:** `testarLogoEBotoesHome` (V334): a logo carrega completa (420×276, com a ponta do triângulo), e é a **íntegra** (o data-URI do Setores é idêntico ao do Encarregados — como a corrompida tem as mesmas dimensões no navegador, a única checagem segura é por bytes/igualdade entre os apps), e os 5 botões estão no grid `home-actions-alinhadas`.
- **Bateria completa:** ✅ Tudo certo. V334 neste PR.
- **Assinado:** Claude

### 2026-10-26 — Prévia clicável em todos os modos (ao tocar, vira à mão) — Setores V333 — Claude
- **Pedido do Gerente:** o Gerente clicava na célula azul de um domingo na "📅 Prévia das folgas" e não desescalava a pessoa. Diagnóstico: a V330 só deixava clicar no modo **À mão**; a escala estava em **Mista/Automático** (sem a dica "👆 Toque num domingo"). O Gerente escolheu: o clique deve **funcionar em todos os modos** e, no Automático/Misto, **ao tocar a escala vira "à mão"** (copiando o que está na tela), para o ajuste colar.
- **Como ficou** (`setores/index.html`):
  - `renderPreviaFolgasFeriado`: a célula de domingo recebe `data-pv-dom`/`pv-click` e a dica aparece quando `modoPv==='manual' **||** geradoPv` (antes só `manual`). Antes de gerar em Automático/Misto continua **não** clicável (evita semear seleção vazia por engano).
  - Módulo da V330 (`window.v330DomingoClicavel`): o `toggle` perdeu o `if(!manual()) return`. Se não é à mão, chama primeiro **`congelarComoManual()`**: para cada domingo (menos o balanço) copia `trabalhoDomingo` → `selecaoManualDomingo` (operacionais), `horariosManuaisDomingo` (o **início** do horário — o gerado vem como faixa "06:00-14:40" e o manual valida pelo começo via `listaHorariosDomingoParaData`), e `liderancaManualDomingo` (enc/sub/lid + **DSR reconstruído** de `descansosDomingo` por `origem===d`, data antes=ant/depois=pos). Depois seta `$('modoGeracao').value='manual'` **direto** (dispatch de `change` apagaria a seleção — ver `atualizarModoGeracao`) e chama `atualizarModoGeracao()`. Toast avisa a troca. Em seguida aplica o toque normal.
- **Armadilha nova:** ao converter, **semear o horário como faixa "06:00-14:40" bloqueia** ("sem horário de domingo") — o manual valida pelo início ("06:00"). Grave sempre o `x[0]` da lista (o começo). E `outubro/2026` começa numa quinta: o 1º domingo é **dia 4**, não dia 1 (probes/testes que miram "domingo 1" devem usar o 1º domingo real).
- **Teste novo:** `testarPreviaClicavelTodosModos` (V333, CPD em Mista, outubro): a prévia fica clicável + com dica fora do à mão; tocar vira manual, tira só a pessoa tocada, preserva a liderança **com a folga/DSR**, e regera sem bloquear.
- **Bateria completa:** ✅ Tudo certo. V333 neste PR.
- **Assinado:** Claude

### 2026-10-26 — À mão repaginado: tabela clicável, concordância em vez de bloqueio, Gerar nos passos e passo 5 vira Resumo — Setores V330–V332 — Claude
- **Pedido do Gerente (sequência):** (1) a tabela de previsão deve ser clicável para tirar/colocar no domingo; (2) no à mão o auditor avisa e pede concordância, mas não bloqueia; "Como dividir" some e a liderança vira área à parte; duas lideranças no mesmo dia só avisam; (3) o botão Gerar passa para os passos Domingos/Feriados e o passo 5 vira Resumo (barra = Baixar planilha).
- **Setores V330** (`renderPreviaFolgasFeriado`: células de domingo com `data-pv-dom`/`data-pv-func` + classe `pv-click`; `window.v330DomingoClicavel`): no à mão, tocar numa célula de domingo tira/coloca a pessoa; liderança tira com 1 toque (colocar é no passo 3); balanço não é clicável. Delegação de clique em `#previaTabelaFolgas`.
- **Setores V331** (`v331BloqueioDuro`/`v331SepararErros` nos dois pontos de auditoria; `window.v331Concordancia` espelhando o V280): no à mão, as quebras de estrutura (3 seguidos/2×1, 6×1, folga antecipada/posterior, mais de uma liderança) não bloqueiam — geram e abrem a janela de concordância (guardada em `escalaSetores.v331Concordo`). Só os duros seguram (horário, AF/EP, folga fixa domingo, balanço). `atualizarModoGeracao`: classe `v331-amao` esconde o bloco "Como dividir" (`.v331-dividir`) e força `modoCobertura=50` no à mão.
- **Setores V332** (`window.v332IrGerar`, botões `.v332-gerar` nos passos Domingos/Feriados, interceptor da barra do passo 5): o botão Gerar fica nos passos Domingos e Feriados (gera e abre o Resumo); o passo 5 vira "Resumo" (aba/título/guia), com a barra de baixo = "📊 Baixar planilha" (interceptada no capture, chama `#btnExcel`). "Próximo: Gerar" virou "Próximo: Resumo".
- **Armadilha:** em novembro, `btnGerar.click()` abre primeiro a janela do modelo 6×1/5×2 (V322) — é o esperado; os testes de geração do à mão usam **outubro** para evitar essa janela.
- **Testes novos:** `testarTabelaDomingoClicavel` (V330), `testarAMaoNaoBloqueia` (V331), `testarResumoEGerarNosPassos` (V332). Ajustados `testarCpdManualPiloto` e o texto de sucesso do à mão ("gerada").
- **Bateria completa:** ✅ Tudo certo. PRs #139 (V330), #142 (V331) mergeados; V332 neste PR.
- **Assinado:** Claude

### 2026-10-24 — Manual: quantidade por domingo não bloqueia (só 6×1 e 2×1 limitam) — Setores V329 — Claude
- **Pedido do Gerente:** na escala manual a decisão da quantidade e da composição por domingo é do usuário/encarregado; o único limite é 6×1 semanal e 2×1 nos domingos. Num setor pequeno (CPD, 3 operacionais) o app exigia 2 operacionais + a liderança por cima e travava a geração ("selecione X operacionais + Y liderança; selecionados Z").
- **Correção (V329):** no modo manual a quantidade por domingo não bloqueia mais — nem a menos nem a mais. `auditarSelecaoAntesDaGeracao` (manual) deixou de empurrar o item de quantidade para `erros` (mantém só o estrutural: horário); `validarEscalaSetores` só bloqueia overshoot fora do manual (`modoGeracao!=='manual'`).
- **Aviso (não bloqueia):** novo `window.v329Quantidade` + `domingosQuantidadeForaDoSugerido()` (mesma condição que antes bloqueava, agora vira aviso). `posGeracao()` desenha o aviso amarelo `#v329QtdAviso` depois de gerar, logo após o aviso da liderança (V280). Chamado no fluxo de geração junto do `v280Lideranca.posGeracao()`.
- **Assistente:** a dica da tela inicial (V268, `dicas()`) e o "o que falta" do Gabriel (`falta()`) voltaram a citar a quantidade como ORIENTAÇÃO (com "Ir até lá"), sem bloquear — senão a dica sumia no setup vazio.
- **Piloto CPD (confirmado end-to-end):** domingo com Encarregado + Subencarregado e nenhum preparador gera (definido o DSR das lideranças, que é a regra 6×1); domingo com 2 preparadores e nenhuma liderança gera; 3 domingos seguidos continua bloqueando (2×1).
- **Testes:** `testarQuantidadeManualNaoBloqueia` e `testarCpdManualPiloto` (Setores ≥329). `testarOrdemCompensatorias` já reforçado. O teste V252 (dentro de `testarSetores`) ganhou espera do `.dom-card` (fim de um flake de tempo que abortava a suíte).
- **Bateria completa:** ✅ Tudo certo (1279 s). PR #137 verde (Playwright + Vercel) e mergeado (merge commit `e32c665`). Antes dele, #135 (V326–V328) e #136 (documentação V326–V328).
- **Assinado:** Claude

### 2026-10-24 — SESMT no gráfico, folga só p/ quem trabalha o feriado e ordem das compensatórias — Setores V326–V328 — Claude
- **Pedido do Gerente (sequência):** (1) o SESMT deve aparecer no gráfico “Pessoas por área” (Gerência fica só na lista/tempo de serviço); (2) quem folga o domingo-feriado não pode receber a folga compensatória do feriado; (3) quem trabalha vários feriados recebe as compensatórias na ordem do feriado (2→15→20), sempre em até 20 dias.
- **Setores V326** (`ehSesmtQuadro`, `graficoAreas` com linha `data-area-lista`): o SESMT entra no gráfico “🏬 Pessoas por área” como “· sem domingo” e abre a lista de nomes ao tocar; a Gerência continua fora do gráfico.
- **Setores V327** (`limparCompensatoriasSemFeriado`, chamada no início de `gerarSugestoesFolgasFeriado` e antes do render): a compensatória (ex.: F15) é apagada de quem não trabalha aquele feriado — inclusive o domingo-feriado que a pessoa passou a folgar. As compensatórias pré-programadas de outro mês (chave `P…`) não são mexidas.
- **Setores V328** (`minDataCompAnterior`, filtro em `dataSugestaoFolgaFeriado`, `feriado:d` nas reservas de `gerarSugestoesFolgasFeriado`): por pessoa, a compensatória de um feriado mais tarde não cai antes da de um feriado anterior. Se nenhuma data respeitar a ordem dentro dos 20 dias, a janela de 20 dias prevalece. Caso do Milton (trabalhava o 15, folga do 20 vinha primeiro).
- **Testes novos/ajustados:** `testarSesmtNoGrafico` (fixtura `erpGerSesmt`), `testarCompFeriadoSoQuemTrabalha`, `testarOrdemCompensatorias` (reforçado: 25 pessoas, 0 fora de ordem, 20 dias sempre). `testarSetorForaDaEscala` ganhou espera determinística do “apto ao domingo” do SESMT (fim de um flake de tempo).
- **Comprovação (V328):** 25 pessoas nos feriados 2/15/20 — V327: 3 fora de ordem (MARIA, OTAVIO, VITOR); V328: 0.
- **Bateria completa:** ✅ Tudo certo (1229 s, 781 asserções). PR #135 verde (Playwright + Vercel) e mergeado (merge commit `fe7f714`).
- **Assinado:** Claude

### 2026-10-24 — Motor 5×2 oficial, 2ª folga fixa, tudo no histórico e quadro completo — Setores V320–V325 / Encarregados V201–V204 — Claude
- **Pedido do Gerente (sequência):** (1) 2×1 dos domingos equilibrado; (2) no 5×2 a folga do feriado é descanso a mais, não DSR (Lei 605, art. 1º); (3) o 5×2 entra como opção de 01/11 a 15/12/2026 (escolha por setor e mês) e vira o único a partir de 16/12/2026, com o 6×1 desligado; qualquer área de teste/ensaio deixa de existir; (4) a 2ª folga fixa de cada pessoa; (5) tudo guardado no histórico + aprendizado por machine learning; (6) Gerência e SESMT/TST contam no total do quadro.
- **Setores V320** (`calcularMetasDistribuicaoFuncoes`, `faseFolga`): no 2×1, a sobra de cada cargo/turno gira pelos domingos (`repartir`/`giro`); a vez de folga desempata pelo setor todo (`geral`) e, no Por cargo sem sobra, quem está na vez folga (salvo para fechar a dupla).
- **Setores V321 / Encarregados V201** (`construir` → `feriadoDeFolga`; ensaio `manPlanoSemana`/rótulos): o feriado de folga não entra nas 2 folgas da semana; no ensaio aparece como **FH**.
- **Setores V322 / Encarregados V202** (`window.v322ModeloEscala`, camada dos motores por data e `baseRegime`): até 31/10 só 6×1; de 01/11 a 15/12/2026 vale o modelo escolhido por setor/mês (`eh5x2` olha a semana inteira); a partir de 16/12 só 5×2. Bloco que remove o ensaio/área de teste.
- **Setores V323 / Encarregados V203** (`window.v323Folga2`, `folga2Data` no motor 5×2): 2ª folga fixa; lista com 🪄 Sugerir; botão no Editar equipe.
- **Setores V324 / Encarregados V204** (`window.v324Historico`): carimba `estadoFinalMes.v324` (modelo + 2ª folga + aprendizado) antes de exportar/salvar e restaura ao abrir; histograma da 2ª folga por matrícula em `…​.v324Aprend`; o 🪄 Sugerir usa o dia aprendido.
- **Setores V325** (importação ERP, `semEscala`): setor fora da escala (GERENCIA, SESMT/TST) entra no quadro (sem cartão, sem domingo); a prévia avisa.
- **Testes novos:** `testarDomingosEquilibrados2x1`, `testarFeriadoNaoEDsr`, `testarModeloEscala`, `testarSemEnsaio`, `testarSegundaFolga`, `testarHistoricoTudo`, `testarSetorForaDaEscala` (planilha fictícia no formato do ERP, com SESMT). Ajustados: `testarEnc5x2FolgaAMais`, `testarRegime274`, `testarDialogosGabriel`, `testarPlanilhaGabriel` e o caso V235 de `testarSetores` (roda em out/2026, 6×1, porque 2027 é 5×2 puro).
- **Dado real (só no ambiente de teste, não foi para o repositório):** com a FPRE815, o total do quadro passou de 412 para 416 (Gerência 3 + SESMT 1).
- **Bateria completa:** ✅ Tudo certo (1248 s). PR #134 verde (Playwright + Vercel).
- **Armadilha nova:** `testarSetores` roda em ANO=2027, hoje 5×2 puro — geração à mão só com domingos vira 6 dias seguidos (rejeitado); casos de 6×1 precisam de um mês ≤ out/2026.
- **Assinado:** Claude

### 2026-10-23 — Corrigir documentação da bateria ativa do Gabriel — Setores V324 / Encarregados V204 — ChatGPT
- **Correção:** a documentação dizia incorretamente que a bateria ativa tinha 500 perguntas; agora registra a bateria vigente de 100 perguntas (50 por aplicativo), o comando `npm run test:gabriel-100` e o relatório `testes/relatorio-gabriel-100.json`.
- **Histórico preservado:** `testes/relatorio-gabriel-500.json` continua identificado como artefato histórico, sem apagar nem reclassificar resultados antigos.
- **Escopo:** somente documentação; não alterei o motor de escala, o código do Gabriel nem os dados de teste.
- **Validação:** a PR #134 está executando a suíte rápida, a completa e a bateria de 100 perguntas nas versões V324/V204; o parecer de aprovação só deve ser registrado depois dos resultados finais.
- **Assinado:** ChatGPT

### 2026-10-23 — Limpar e Aceitar aparecem já no 1º Gerar — Setores V319 — Claude
- **Pergunta do Gerente:** “Colocou o botão para reiniciar a escala no card gerar?”. Ao tirar a foto do passo 5 apareceu o defeito: no 1º 🚀 Gerar só a dica aparecia, sem 🧹 Limpar escala e ✅ Aceitar cenário.
- **Causa:** o 🚀 Gerar da tela mostra “gerando” e roda `gerarSetoresCore` num `setTimeout`; o `render()` do embrulho de `window.gerarSetores` rodava antes, quando ainda não havia escala (`temEscala()` falso). O teste da V318 só procurava os botões depois de 3 gerações.
- **Correção (`// V319`, no bloco V318):** `MutationObserver` em `#domingosCard` (atributo `style`) e `#domingosArea` (filhos) chama `render()` com 60 ms de espera, sem atrapalhar o “Tem certeza?” aberto.
- **Testes:** `testarConcordoCenarioLimpar` confere os dois botões logo após o 1º Gerar (≥319): V318 falha, V319 passa. Suíte completa V319: ✅ Tudo certo (1214 s).
- **Assinado:** Claude

### 2026-10-23 — Concordo, cenário novo, Limpar e Aceitar cenário — Setores V318 — Claude
- **Pedido do Gerente:** o aviso do Por cargo não bloqueia e pede o “concordo”; botão no card Gerar que limpe a escala; no Automático + Por cargo cada Gerar cria um cenário novo com quem está disponível; botão “Aceitar cenário” que fica guardado e permite mudanças dentro dele. Escolhas: **janela antes de gerar**; documentação no PR seguinte (este).
- **Onde está o código:** bloco `V318` antes de `</body>` (`window.v318` = `naoCabe`, `concordou`, `aceito`, `limparEscala`, `aceitarCenario`, `render`) e a área `#v318Acoes` logo abaixo de `#validacao` no passo 5.
  - **Concordo:** listener de clique em **captura** no `document` para `#btnGerar` (pega barra de baixo, menu e atalho). Se `naoCabe()` (cargos com `qtdFuncaoBase < maxSustentavelFuncao`) não tem o “concordo” guardado, para o clique e abre `#v318Janela`. O concordo fica em `localStorage escalaSetores.v318Concordo` por setor, com a assinatura `cargo:q/mx` — mudou o número, pergunta de novo.
  - **Cenário novo:** no mesmo listener, com Automático + Por cargo e sem cenário aceito, `window.__v318Semente` recebe um número novo e `sugestaoAnteriorFuncao` é zerada. Em `gerarSetoresCore` (`// V318`): quem não tem Mês passado recebe a vez de folga em ordem sorteada (`v318Ordem`) e `pontua` soma `v318Sorte(i,idx)*45` (menos que 1 domingo de diferença = 100, então não passa por cima do 2×1 nem da justiça). O sorteio é repetível dentro do cenário: o 🔄 Trocar (que chama `gerarSetores`, não o botão) não embaralha o resto.
  - **Limpar escala:** pede “Tem certeza?”; apaga `aceitosFuncao` dos domingos do mês, `sugestaoAnteriorFuncao`, o aceito do mês, a escolha à mão, e roda o `$('mes').onchange()` (zera domingos/feriados do mês como uma troca de mês); depois `salvarSetorAtual()`.
  - **Aceitar cenário:** `confirmarTodosDomingosFuncao()` + `localStorage escalaSetores.v318Aceito` (`setor|ano-mês`). Com aceito, o Gerar não sorteia de novo (os domingos estão confirmados) e mostra o aviso para usar 🧹 Limpar se quiser outro.
- **Testes:** `testarConcordoCenarioLimpar` (≥318, `setores_acougue_cargos_25.txt`, nov/2026, 5/5/1): janela abre e não gera; Voltar fecha sem gerar; Concordo gera; não pergunta de novo; 3 Gerar = 3 cenários, todos com 0 de 3 domingos seguidos e dentro do teto; Aceitar confirma tudo e o Gerar mantém; Limpar pede certeza e apaga. Em `novaPagina` um `MutationObserver` clica sozinho no “✅ Concordo” nos testes antigos (como o `dialog.accept`); o teste novo liga `window.__v318Manual` para testar a janela de verdade.
- **Merge:** PR #132 (V316 + V317 + V318) mesclada a pedido do Gerente; a suíte completa da V318 foi conferida depois.
- **Assinado:** Claude

### 2026-10-23 — Por cargo avisa quando o 2×1 não cabe — Setores V317 — Claude
- **Pedido do Gerente:** “Marcos Valério continua fora da escala 2×1”. Com 12 açougueiros e teto 5 por domingo há ~25 vagas no mês (≈2 domingos por pessoa); o 2×1 de todos precisaria de 8 por domingo. O Gerente escolheu **“App avisa quando não cabe”**: fica o teto, o app avisa.
- **Mudança (`renderConfigFuncao`, `// V317`):** no 🤖 Automático, se `qtdFuncaoBase(cargo) < maxSustentavelFuncao(fn)` (= ⌊2n/3⌋), aparece abaixo do cargo a faixa `.fn-aviso-2x1`: “🟡 Para o 2×1 de todos, CARGO precisa de N por domingo (2 de cada 3). Com Q, alguns esperam a vez.” O aviso antigo (ℹ️ quando passa de ⌊2n/3⌋) continua. Motor sem mudança.
- **Testes:** `testarAvisoTetoPorCargo` (≥317) com `testes/dados/setores_acougue_cargos_25.txt` (12 açougueiros): com 5 aparece “precisa de 8… Com 5”; com 8 some.
- **Assinado:** Claude

### 2026-10-23 — Por cargo: 1 vaga não fica presa a um turno — Setores V316 — Claude
- **Pedido do Gerente:** testar o Açougue no automático com Por cargo 1 liderança + 5 açougueiros + 5 operadores de câmara fria + 1 balconista, com a planilha FPRE815 real (usada só no ambiente de teste, **não** foi para o repositório).
- **Resultado com a V315 (nov/2026, sem Mês passado marcado):** 5/5/1 + 1 liderança em todos os domingos, 0 de 3 seguidos, 0 domingos isolados (fora a exceção do 1º domingo sem histórico). **Defeito:** o balconista do fechamento ficou com 0 domingos — `metasFuncaoUsuario` dividia a vaga única por turno (`round(1×2/3)`=1 abertura, `round(1×1/3)`=0 fechamento) e a vaga ia sempre para a abertura.
- **Correção (`metasFuncaoUsuario`, `// V316`):** com `q<2`, abertura=fechamento=0 (a vaga vale para qualquer turno). Com a planilha real: balconistas 1 / 2 / 2 domingos.
- **Observação:** os 27 do Açougue vieram da planilha com folga “a definir” (terça provisória para todos) — a folga fixa de cada um precisa ser escolhida em Editar equipe para a escala ficar real.
- **Testes:** `testarVagaUnicaSemTurno` com `testes/dados/setores_acougue_balcao_26.txt` (fictício, 2 balconistas na abertura + 1 no fechamento): V315 fechamento 0 domingos → falha; V316 todos ≥1.
- **Assinado:** Claude

### 2026-10-23 — 2×1 com o Por cargo como teto: quem está há mais tempo sem domingo entra primeiro — Setores V315 — Claude
- **Decisão do Gerente:** “o número por cargo é o teto máximo; todos os disponíveis entram no 2×1; quem trabalhou o penúltimo domingo do mês passado entra na 2×1; quem trabalhou só o último pode trabalhar mais um domingo; quem trabalhou os dois últimos está bloqueado no próximo domingo”.
- **Causa (V314):** dentro do teto, quem não fechava a dupla era ordenado pela “vez de folga” sorteada (V306), não por quem esperava mais → no Açougue fictício (Por cargo 5/5/1) havia quem ficasse 5–6 domingos sem trabalhar e quem ficasse sem nenhum.
- **Mudança (`gerarSetoresCore`, `// V315`):** `domingosDeFolga(i,idx)` (domingos seguidos sem trabalhar, contando os 2 últimos do mês passado) dá +25000 por domingo (até 4) a quem não fecha dupla; `fechaDupla` continua em +60000 e obrigatório na base. `setorTemMesPassado`: a exceção da V314 (trabalha o 1º e folga o 2º sem mês passado) só vale quando nenhum operacional do setor tem o Mês passado marcado — “Nenhum” marcado é informação real e exige fechar a dupla.
- **Testes:** `testarDuplaPorCargo` ganhou (≥315) “todos com ao menos 1 domingo e maior espera ≤ 4” (V314: mín. 0 e espera 5 → falha; V315 passa, com 0 isolados e 11 por domingo).
- **Assinado:** Claude

### 2026-10-23 — Motor 5×2: folga a mais para não passar de 5 dias seguidos — Encarregados V200 — Claude
- **Pendência da V306 (Setores), pedida pelo Gerente:** o motor 5×2 do Encarregados limitava a 2 folgas de seg–sáb. Com folga fixa na sexta (24/12/2027) + Natal no sábado, as 2 vagas já estavam ocupadas e sobravam 6 dias seguidos (18–23/12) → plano recusado.
- **Correção (camada V194, trechos `// V200`):** `escolherFolgas` acrescenta 1 folga quando há excesso, até 3 de seg–sáb; `construir`, `auditar` e `herdada` aceitam até 3.
- **Testes:** `testarEnc5x2FolgaAMais` (V199: “6 dias seguidos na fronteira 2027-12-23”; V200: folgas 23, 24 e 25/12, sem erro).
- **Assinado:** Claude

### 2026-10-23 — 2×1: quem começa a dupla trabalha o domingo seguinte — Setores V314 — Claude
- **Pedido do Gerente (print do Açougue, Por cargo 5/5/1):** “se foi escalado no domingo 1 tem que estar no outro domingo — são dois domingos trabalhados seguidos; só não, se trabalhou o último domingo do mês passado: aí trabalha o 1º, folga o 2º e fica apto no 3º”. Com 5 vagas de 12 açougueiros, a V306 dava prioridade à “vez de folga” e só +1000 a quem fechava a dupla → domingos isolados (12 em nov/2026 nos dados fictícios).
- **Mudança (`gerarSetoresCore`, trechos `// V314`):** `fechaDupla(i,idx)` = trabalhou o domingo anterior e não o de antes (no 2º domingo, quem não tem mês passado marcado e está com a vez de folga no 2º não conta — trabalha o 1º e folga o 2º, para espalhar as duplas). Em `escolheIndividual`, `fechamDupla()` põe essas pessoas na base da escolha antes de todos (Por cargo e demais modos), sem passar do número do cargo naquele domingo; `pontua` +60000. Só no 🤖 Automático (`rodizio2x1`).
- **Testes:** `testarDuplaPorCargo` (Açougue fictício, Por cargo 5/5/1, mês passado marcado: 0 domingos isolados, 11 por domingo, quem fez só o último trabalha o 1º). `testarConfirmadosPorCargo` passou a confirmar o 01/11 (no 15/11 uma das confirmadas agora fica bloqueada por fechar a dupla em 01 e 08).
- **Assinado:** Claude

### 2026-10-23 — “Mês passado” guardado na hora — Setores V313 — Claude
- **Pedido do Gerente:** no card Mês passado, depois de escolher, salvar automaticamente e manter até o histórico ser salvo.
- **Causa (✅ reproduzida):** as escolhas só existiam nos checkboxes `hist_pen_i`/`hist_ult_i`; ao recarregar, o card era redesenhado por `montarHistoricoManual` a partir de `statusHistoricoPorFuncionario` (vazio) e o rascunho não reaplicava → tudo voltava a “Nenhum”.
- **Mudança:** bloco `V313` antes de `</body>`: `localStorage escalaSetores.v313MesPassado` = `{"setor|aaaa-mm": {t, marc: {matrícula ou n:NOME: [penúltimo, último]}}}` (máx. 24 meses/setores). Grava em cada clique em `[data-hist-state]`; embrulha `montarHistoricoManual` e `aplicarHistoricoAutomatico` para reaplicar a escolha (a escolha à mão vale sobre o automático); reaplica ao trocar mês/ano/setor. API `window.v313MesPassado = {guardar, aplicar, chave, ler}`.
- **Testes:** `testarMesPassadoGuardado` (falha na V312 depois de recarregar; passa na V313: recarregar, trocar de mês e voltar, gerar).
- **Assinado:** Claude

### 2026-10-23 — Por cargo: confirmados não passam do número pedido — Setores V312 — Claude
- **Print do Gerente (Açougue, 🤖 Automático + Por cargo 5/5/1 + 1 liderança):** “Geração bloqueada — 15: 13 escalados; alvo total 12”. Lista do 15/11: 1 Enc + **6 açougueiros** + 5 operadores de câmara fria + 1 balconista.
- **Causa (✅ reproduzida com dados fictícios `testes/dados/setores_acougue_cargos_25.txt`):** o 15/11 tinha sido confirmado (`aceitosFuncao`) com 6 açougueiros. `selecionarPorFuncaoUsuario` começa pela base (`fixosOk`) e nunca tira ninguém; `alvosPorDomingo` usa `max(soma do Por cargo, nº de confirmados)`, que continuava 11 porque só havia 6 confirmados. Resultado: 12 operacionais contra alvo 11 → auditoria final bloqueia.
- **Correção (`gerarSetoresCore`, modo funcao, trecho `// V312`):** confirmados além do `metasFuncoesGlobal[cargo].porDomingo[idx].total` saem (na ordem guardada), com aviso “o Por cargo pede 5 de ACOUGUEIRO, e 6 estavam confirmados. X saiu deste domingo.”, e `aceitosFuncao[iso]` é regravado sem eles. Decisão do Gerente: vale o Por cargo.
- **Não era:** a V311, o ensaio 5×2, o feriado no domingo nem a folga de domingo (testado: folga fixa no domingo escolhida à mão nunca entra; a do ERP continua “a definir”, decisão mantida pelo Gerente).
- **Testes:** `testarConfirmadosPorCargo` (falha na V311 com 6 açougueiros/12 operacionais; passa na V312 com 5/11, sem bloqueio, aviso e 5 guardados).
- **Assinado:** Claude

### 2026-10-23 — Ensaio 5×2: 2×1 com o mês passado, domingo-feriado, liderança e escolhas da 6×1 + Açougue sem número fixo — Setores V307 a V311 — Claude
- **V311 (decisão do Gerente, print “Geração bloqueada pela auditoria final — 15: 13 escalados; alvo total 12 (11 operacionais + 1 liderança)”):** retirado todo número fixo do Açougue: `alvosPorDomingo=11` no motor, `alvoCoberturaAtual()` = 11, as cotas 3+2/3+3 de `escolherComCoberturaFuncional` (agora devolve `null`), `coberturaOperacionalAçougue` em `coberturaOperacional` (não é mais chamada) e a divisão fixa de horários (6 na abertura → metade). Resumo de escalados soma `lideresSelecionadosDomingo(d)` em qualquer setor. Regra do AGENTS.md §5 reescrita. Teste novo `testarAcougueSemFixo` com dados fictícios `testes/dados/setores_acougue_24.txt` (24 pessoas): Por cargo pedindo 14 → 14 em cada domingo; Metade no automático → 13–16 (V310: 11 fixos, falha).
- **V310 (decisão do Gerente):** “o ensaio tem que usar as escolhas que hoje são definidas na montagem da escala 6×1 — tudo que for escolhido na 6×1 vira um ensaio na 5×2”. Caminho escolhido: gerar a 6×1 primeiro. `manMontar` recusa (mensagem “Primeiro gere a escala 6×1 deste mês”) quando algum domingo do mês não tem escala em `entrada().domingos` (vem de `trabalhoDomingo` ou da escala à mão). Feriados: `manDados.ferTrabOficial` (= `trabalhoFeriado`) — usa quem foi marcado na 6×1; feriado sem ninguém marcado continua no rodízio do ensaio. O quadro V305 vira só a explicação de origem. Com isso, V305 (números por função) e V309 (liderança própria) deixam de ser usados no fluxo normal (o código fica, sem efeito com domingos da 6×1); os testes `testarDomingoPorFuncao5x2` (≥310) e `testarLiderancaDuplas5x2` (≠309) foram limitados às versões em que valiam e o novo `testarEnsaioUsaEscolhas6x1` confere domingos e liderança iguais aos da 6×1 e a mensagem sem gerar. Os testes do ensaio chamam `gerarSetoresCore()` antes de montar (≥310).
- **Pedidos do Gerente:** (1) “a escala manual 5×2 ensaio não está seguindo o domingo 2×1”; (2) domingo trabalhado, mesmo sendo feriado, dá 2 folgas antecipadas + 2 posteriores + a folga do feriado em 20 dias (só no ensaio; 2 antes + 2 depois); (3) liderança: segue a regra que existe hoje no 6×1, que será adaptada ao 5×2 — “tudo será adaptado para o 5×2 na oficial e no ensaio”.
- **V307 (✅ causa confirmada):** `manSortearCenario` usava `p%3` sem olhar `domAnteriores` → 23–25 pessoas com 3 domingos seguidos com o mês passado marcado; com números por função, 44–46 quebras. Novo `manFasesFolga(ordem,off)` → `manDados.faseFolga` (pen+ult → 0, ult → 1, pen → 2, sem histórico espalhado por função e, no empate, na equipe). Rodízio padrão = quem não está na vez; `manSortearPorFuncao` ordena quem está fora da vez primeiro. Teste `testarEnsaio2x1MesPassado` (falha na V306 com 25 de 3 seguidos; passa com 0 e 1 quebra em 250).
- **V308:** `manPosteriorFeriadoDom(p,s)` — na semana depois de um domingo-feriado trabalhado, o domingo de folga seguinte não desconta descanso (alvo 2, rótulos DSR1/DSR2). `testarFeriadoDomingo5x2` ganhou a conferência da semana depois (falha na V307: só a semana antes tinha DSR1/DSR2).
- **V309:** liderança fora de `gruposFn` e do rodízio; `manEscalarLideranca` usa `lideresSelecionadosDomingo` (passo ③) ou `calcularSugestaoLideranca()` (mesma regra oficial: uma só/por turno/várias, blocos de 2, nunca 3 seguidos). Conferência: 2 lideranças com `liderancaUnica()` = erro; sem liderança = aviso (opcional, como na oficial). Teste `testarLiderancaDuplas5x2`: sugestão oficial, escolha do passo ③ e setor de uma só (E E S S E).
- **Pendente:** levar ao motor oficial 5×2 no go-live (decisão do Gerente). Açougue com 13 no domingo 15/11 (print do Gerente, “alvo total 12”) — falta saber o modo (Automático/Misto/Manual) para reproduzir.
- **Assinado:** Claude

### 2026-10-23 — Automático no rodízio 2×1 dos domingos — Setores V306 — Claude
- **Pergunta do Gerente:** por que o automático 6×1 não seguia o 2×1? **Causa (✅ confirmada):** `calcularMetasDistribuicaoFuncoes` dava “2 domingos por pessoa no mês” e o alvo era `round(operacionais/2)` → FL nov/2026 com 22 de 44 por domingo, 47 quebras do padrão e só a trava de 3 seguidos.
- **Decisões do Gerente (23/10/2026):** vale só no 🤖 Automático, em qualquer modo de cobertura; liderança à parte; quantidades pedidas (Açougue 11, Por cargo, grupos) continuam e o 2×1 escolhe quem entra; no “Metade” vale 2/3; histórico = 2×1 puro (trabalhou os 2 últimos → folga o 1º; só o último → trabalha o 1º; folgou → volta).
- **Mudança (`gerarSetoresCore`, trechos `// V306`):** `rodizio2x1 = modoGeracaoAtual==='motor'`, `fatorDom` 2/3 (antes 1/2) no `alvo`/`alvoCiclo`; `calcularMetasDistribuicaoFuncoes(doms, indices, rodizio2x1)` distribui `round(n·2·domingos/3)` participações; `faseFolga` (Map índice → vez de folga 0/1/2, idx%3) vem de `historicoManual` e, sem histórico, é espalhada por função+turno (`chaveFuncaoDistribuicao`); `pontua` dá +20000 a quem está fora da vez (+1000 a quem completa a dupla). `alvoCoberturaAtual` (escala à mão/mista) não mudou. Textos: opção “Metade da equipe… (no 🤖 Automático: rodízio 2×1, 2 de cada 3)”, `#coberturaResumo` e o resumo do resultado.
- **Correção 5×2 (V303):** em dez/2027 a folga fixa (24) + Natal (25) já completavam os 2 descansos e sobravam 6 dias seguidos (18–23). `escolherFolgas` agora aceita 1 folga a mais até 3 de seg–sáb quando há excesso; auditoria e `herdada` aceitam até 3. O Encarregados (V199) tem o mesmo limite de 2 — pendente.
- **Testes:** novo `testarRodizio2x1Automatico` (FL nov/2026, mês passado em 3 turmas): 29 por domingo, 0 de 3 seguidos, quem fez os 2 últimos folga o 1º, quem fez só o último/folgou trabalha o 1º, 2 quebras em 220 passagens (V305: 22 por domingo e 63 quebras), escala à mão continua com metade. O teste V217 de “3 domingos seguidos” à mão procurava alguém sem os 2 últimos domingos — no 2×1 não existe; agora desmarca o mês passado de uma pessoa. Suíte rápida verde.
- **Assinado:** Claude

### 2026-10-23 — Quantos trabalham no domingo, por função, no ensaio à mão — Setores V305 — Claude
- **Pedido do Gerente:** na escala à mão 5×2 (ensaio), colocar campos de quantos vão trabalhar no domingo por função.
- **Mudança (bloco do ensaio à mão, trechos `// V305`):** `<div id="v292Manual5x2Funcoes">` antes da grade + `<style id="v305-domingo-funcao">`. `manMontar` monta `manDados.gruposFn` (função → índices aptos ao domingo, via `v199Graf.funcaoDoCargo`), `foraDomFn` e `domAnteriores` (2 últimos domingos do mês passado, de `entrada().anteriores`). `metaDomFuncao` (`"setor|função" → n`) fica só em memória. `manSortearCenario`: sem números escolhidos, continua o rodízio 2×1 antigo; com números, `manSortearPorFuncao` escolhe por função e por domingo exatamente `n` (quem fez menos domingos primeiro, sorteio no empate), nunca quem trabalhou os 2 domingos anteriores; o que faltar vai para `manDados.faltaDomingo` e vira aviso na conferência. `manMetaMudou` atualiza só o aviso, o total e a situação (não redesenha o quadro, para não perder o campo). API: `v292Manual5x2.domingoPorFuncao = {definir, funcoes, domingos, falta, voltar}`.
- **Testes:** novo `testarDomingoPorFuncao5x2` (gated ≥305, FL nov/2026): 1 campo por função; padrão = piso(2n/3); ao mudar pela tela, cada domingo tem exatamente o número pedido de cada função; ninguém faz 3 domingos seguidos; conferência 0 erro; pedir a função inteira alerta na tela e avisa na conferência sem furar o 2×1; “Voltar ao rodízio automático” desfaz. Suíte rápida: ✅ Tudo certo (1144 s).
- **Para continuar:** os números não vão para o histórico (o ensaio não guarda nada). Se o Gerente quiser no motor oficial, a cobertura por cargo do domingo (`coberturaFuncao`, modo “Por cargo”) já existe e pode servir de base.
- **Assinado:** Claude

### 2026-10-23 — Feriado no domingo dá folga a mais no ensaio à mão — Setores V304 — Claude
- **Pedido do Gerente:** no ensaio 5×2, feriado que cai no domingo — além do DSR, quem trabalha tem direito a mais uma folga referente ao feriado. Decisão do Gerente: **só quem trabalha** o domingo-feriado ganha a folga (mesma regra do motor oficial, AGENTS.md §5).
- **Causa:** `manFeriadosTrabalhados` só olhava os feriados de dia útil (`manDados.feriados`); os de domingo (`manDados.feriadosDom`) ficavam só marcados.
- **Mudança:** novo `manTrabalhaDomingoFeriado(p,iso)` (lê `manDados.domingos`) e `manFeriadosTrabalhados` passa a incluir os domingos-feriado trabalhados. A sugestão (`manSugerir`), o casamento de 20 dias (`manCasarCompensatorias`), a conferência e o rótulo F15 saem daí, sem outra mudança. A semana continua com DSR1/DSR2 (o domingo trabalhado não desconta descanso).
- **Testes:** novo `testarFeriadoDomingo5x2` (gated ≥304, nov/2026 com 15/11 no domingo): quem trabalha o 15/11 tem a folga do feriado listada na conferência (a grade mostra F15 quando cai em novembro; nos dias 1–5/12 ela fica fora da grade), DSR1+DSR2 na semana, quem folga não ganha folga a mais, F15 dentro de 20 dias, 0 erro. **Falha na V303** (0 de 33) e passa na V304. Suíte rápida: ✅ Tudo certo (1117 s).
- **Assinado:** Claude

### 2026-10-23 — Motor 5×2 oficial parametrizado (6×1/5×2) — Setores V303 / Encarregados V199 — Claude
- **Pedido do Gerente:** verificar se Manus terminou a branch `manus/parametriza-regime-6x1-5x2` (motor parametrizado 6×1/5×2 + correção do DSR); se não, terminar a tarefa. A branch **nunca foi publicada** no GitHub (nem PR); a #123 (V302, DSR1/DSR2 no ensaio à mão) foi mergeada antes, por ordem do Gerente. Este PR refaz do zero a parte do motor oficial (issue #116, item 1).
- **O que acontecia (✅ confirmado nos dois apps, FL 50 e Enc 15, dez/2026–fev/2027):** (1) toda semana com **domingo de folga** recebia **2** folgas de seg–sáb (3 descansos); (2) sequências de **6 dias** na fronteira de 16/12 (o Enc recusava o plano de dezembro) — a folga fixa entrava primeiro e a vizinha era proibida por “não juntar folgas”; (3) **Setores:** `gerarSetores` roda o núcleo num `setTimeout(40)`, mas o embrulho V290 montava o plano logo depois, **com os domingos antigos** (250/250 semanas divergentes em jan/2027); (4) ao gerar de novo, o plano guardado do **mesmo mês** virava descanso escondido (`indicePlanosGuardados`/`semanaSalva`); (5) a compensatória do feriado contava como descanso da semana.
- **Mudança (camada V290 do Setores / V194 do Enc, trechos marcados `// V303` / `// V199`):** `REGIMES` = {6×1: 1 descanso, 6 dias; 5×2: 2 descansos, 5 dias} e `parametros(r)` usados no alvo, na auditoria e em `limiteDias`. `domingoDeFolga(i,sem)` lê a escala do domingo (`trabalhoDomingo`, não a folga fixa) só para domingo do mês aberto já no 5×2 — domingo do mês seguinte conta como trabalhado (conservador); `alvoSemana` = 2 − domingo de folga (CCT mensal inalterada: 1). `ehCompensatoria` tira a compensatória das folgas existentes. `sequencia()` conta os 6 dias antes e a semana; `escolherFolgas` tenta, nesta ordem: separadas sem passar de 5 → juntas sem passar de 5 → qualquer (e acrescenta 1 folga, até 2 de seg–sáb, quando as existentes deixam passar de 5). Semana herdada do mês anterior com mais folgas que o alvo é mantida. A auditoria aceita de `alvo` a 2 folgas de seg–sáb (históricos antigos continuam válidos). Plano do próprio mês não entra em `indicePlanosGuardados`/`semanaSalva`. No Setores, o embrulho do Gerar espera `#v45Progress` sumir antes de `depoisDeGerar()`. Semana do plano ganhou `alvo` e `domingoFolga`; plano ganhou `parametros`. API: `motor5x2.parametros(r)`, `regimes()`, `alvoSemana(i, inicioISO)`. Textos da tela: “2 descansos por semana (o domingo de folga conta como 1)”. O embrulho de `statusDiaSet`/`statusDiaEnc` só troca para `f5x2` o dia que seria `trab` — DSR, folga fixa, compensatória e feriado mantêm o rótulo (antes, com o plano aceito, o DSR virava `f5x2` e sumia das listas de quem folga; apareceu no teste V174 de dez/2027).
- **Testes:** novo `testarRegimeParametrizado` (gated ≥303/≥199): Gera jan/2027 pelo botão e confere **pela tela** (`statusDiaSet`/`statusDiaEnc`) o plano aceito, domingos do plano = domingos gerados, 2 folgas para quem trabalha o domingo, 1 para quem folga (a folga a mais só para não passar de 5), maior sequência ≤5, gerar de novo sem folga fantasma, parâmetros 6×1/5×2 e compensatória fora do descanso. **Falha na V302/V198** (4 ❌) e passa na V303/V199. `testarMotor5x2Nucleo` usa `w.alvo` a partir da V303/V199 e põe a pessoa do teste de último recurso trabalhando o domingo 20/12. Resultado: FL dez/2026 0 erro (antes 5), jan/2027 0, fev/2027 0 (antes 2); Enc dez/2026 aceito (antes recusado).
- **Não mudou:** domingos (2×1 nos Encarregados), 6×1 antes de 16/12/2026, escalas à mão/mista dos Encarregados, ensaio à mão do Setores (o canal `v292:construir-teste-5x2` usa o mesmo `construir`, agora com a regra nova). O limite de cobertura “no máximo metade de folga no mesmo dia” (item 2 da #116) **continua pendente de decisão do Gerente** para o motor oficial.
- **Assinado:** Claude

### 2026-10-23 — DSR da semana numerado (DSR1/DSR2) — Setores V302 — Claude
- **Pedido do Gerente:** as folgas da semana do 5×2 devem aparecer como descanso semanal numerado. Trabalha o domingo → as 2 folgas de seg–sáb são **DSR1** e **DSR2**; folga no domingo → o domingo é **F** e a folga da semana é **DSR2**. O **F** fica só para folga no domingo ou no feriado; a compensatória do feriado trabalhado continua **F02/F15/F20…**.
- **Implementação:** `manCasarCompensatorias` passou a devolver um mapa `rotulos` (dia da folga-base → “DSR”+n) no lugar do antigo `dsrDias`. A numeração usa um deslocamento: o domingo de folga vale 1 e cada feriado de folga (DSR) vale 1 → as folgas-base de dia útil, em ordem de data, recebem DSR a partir daí. Como `domingoFolga + feriadosFolga + folgasBase = 2` por semana, o número fica sempre entre 1 e 2 (DSR1/DSR2). `manConferir` passa `rotulos` ao resultado; `tabelaMensal`, `manRenderGrade` e `manAtualizarPessoa` usam `rotulos[dia]` para o rótulo da célula (classe `v292-folga`, azul). F do domingo/feriado e F02… da compensatória inalterados.
- **Validado:** FL nov/2026 → grade e tabela mensal mostram só DSR1/DSR2 nas folgas de dia útil (nenhum “DSR” solto nem “F” fora de domingo/feriado), T no domingo trabalhado, F no domingo/feriado de folga, F02/F20 na compensatória; 0 erro, 0 erro de JS. Teste `testarFeriados` ganhou asserções ≥302 (DSR1 e DSR2 presentes; sem “DSR”/“F” solto na semana). Suíte completa verde.
- **Escopo:** só o ensaio à mão. Motor automático/oficial inalterado (pendência do Manus, #116).
- **Assinado:** Claude

### 2026-10-23 — Folga do feriado em até 20 dias + novos rótulos — Setores V301 — Claude
- **Pedido do Gerente:** (1) faltava simular a folga do feriado dentro de 20 dias; escolheu “dentro de 20 dias, podendo ser noutra semana” e que pode haver 3 folgas só na semana que recebe a compensatória. (2) Novos rótulos: domingo trabalhado **T**, feriado trabalhado **t**, folga no domingo/feriado/semana **F**, folga que compensa o domingo trabalhado **DSR**, folga compensatória do feriado **F + dia do feriado** (F02, F15, F20…).
- **20 dias:** `manPlanoSemana` deixou de somar +1 por feriado (não força a compensatória na própria semana). `manCasarCompensatorias(p)` casa cada feriado trabalhado com uma folga de dia útil (seg–sáb) dentro de [feriado+1, feriado+20], podendo ser em semana seguinte; devolve `compDias`, `porSemana` (quantas compensatórias caíram em cada semana), `pares` (feriado→dia), `semData` (não coube) e `dsrDias`. `manSugerir` coloca as folgas-base por semana e depois, por feriado trabalhado, escolhe o melhor dia na janela de 20 dias (sem furar ≤5 seguidos, respeitando carga). O contador da semana vira `base + compensatórias daquela semana` (a semana que recebe fica 3/3, aceito como certo). `manConferir` mostra a data de cada compensatória e avisa quando não couber em 20 dias.
- **Rótulos:** na tabela mensal, na grade editável e na impressão. `DSR` = a 1ª folga-base da semana em que a pessoa trabalha o domingo; `F02…` = compensatória, pelo dia do feriado. O toque na célula passou a atualizar **no lugar** (`manAtualizarPessoa`), sem recriar a grade (mantém a rolagem; corrige a regressão do re-render).
- **Validado:** FL nov/2026 (feriados 02/11 seg e 20/11 sex) → 50 compensatórias marcadas dentro de 20 dias, 0 erro, nenhum contador errado. Testes: `testarFeriados` ganhou asserções ≥301 (C dentro de 20 dias, data no prazo, contadores ok); `testarDomingos2x1` passou a ler a classe `v292-dom-trab` (não a letra, que virou “T”). Suíte completa verde.
- **Escopo:** só o ensaio à mão. Motor automático/oficial inalterado (pendência do Manus, #116).
- **Assinado:** Claude

### 2026-10-23 — Ensaio 5×2 só na escala à mão (Gerar) — Setores V300 — Claude
- **Pedido do Gerente:** retirar o teste 5×2 que ficava em Configurações e deixar só a escala manual que está em Gerar.
- **Mudança:** removida a área automática `#v292Teste5x2Area` (HTML) e o JS exclusivo dela (`atualizar/habilitar/limpar/estado/mostrar/simular`, os listeners de janela e `window.v292Teste5x2`). Mantido inteiro o ensaio à mão (`window.v292Manual5x2`) e o motor interno compartilhado (`entrada/construir/auditar` e o canal `v292:construir-teste-5x2`, coordenados por Manus). A área automática dos **Encarregados** (`v196`) não mudou.
- **Testes:** a partir da V300, os testes da área automática do Setores exercitam só a escala à mão (`testarAreaTeste5x2` e o `autTem` de `testarTabelaMensal5x2` gated `<300`; `testarTabelaEManual5x2` só o manual quando não há a API automática). Suíte completa verde.
- **Assinado:** Claude

### 2026-10-22 — Impressão colorida da grade mensal — Setores V299 — Claude
- **Pedido do Gerente:** a impressão da escala simulada 5×2 tem que sair colorida.
- **Causa:** `imprimirMensal` abre uma janela nova com CSS próprio; sem `print-color-adjust: exact` o navegador remove as cores de fundo ao imprimir (saía preto e branco). O `*{print-color-adjust:exact}` do app principal não vale na janela nova (documento separado).
- **Correção:** adicionado `*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}` no CSS da janela de impressão. Agora domingos (laranja), feriados (amarelo) e folgas (azul) saem coloridos.
- **Teste:** `testarImprimirMensal` passa a conferir `print-color-adjust: exact` na janela (gated ≥299).
- **Assinado:** Claude

### 2026-10-22 — Cenários variados a cada “Sugerir folgas” — Setores V298 — Claude
- **Pedido do Gerente:** cada clique em “Sugerir folgas distribuídas” deve gerar uma simulação diferente e coerente (muda folgas e domingos), para criar/comparar cenários.
- **Implementação:** `manSortearCenario()` re-sorteia, a partir da escala oficial, o rodízio 2×1 dos domingos e o rodízio dos feriados — embaralha os elegíveis (`embaralhar`, Fisher-Yates) e varia a fase (offset). `manMontar` guarda as bases (`domingosOficiais`, `eligDom`, `eligFer`) e faz o primeiro sorteio; `manSugerir` chama `manSortearCenario()` a cada clique, embaralha a ordem dos dias folgáveis e aplica um jitter pequeno no desempate das folgas — tudo dentro das regras (o jitter é menor que os pesos das regras duras). Conta `manDados.cenario` e mostra “Cenário N”.
- **Coerência:** cada cenário continua passando a conferência (2×1 nos domingos sem 3 seguidos, 2/1 folgas, feriados com compensatória e DSR, ≤5 dias seguidos via `manRepararSeguidos`). O `simularDomingosEnsaio` (V295) saiu — substituído por `manSortearCenario`.
- **Validado:** FL nov/2026 → 3 cliques geram 3 cenários diferentes, todos com 0 erro. Teste `testarCenariosVariados` (gated ≥298).
- **Escopo:** só o ensaio à mão. Motor automático/oficial inalterado (pendência do Manus, #116).
- **Assinado:** Claude

### 2026-10-22 — Feriados no ensaio à mão + botão de imprimir — Setores V297 — Claude
- **Pedido do Gerente:** a simulação precisa contemplar feriados (mostrar na grade, rodízio de quem trabalha, folga compensatória em até 20 dias, e o DSR prevalece se a folga cai no feriado) e um botão para imprimir a tabela mensal.
- **Dados:** `manMontar` lê `e.feriados` (dia→nome). Feriados de dia útil (seg–sáb) entram no rodízio; os que caem no domingo ficam só marcados (o domingo 2×1 já manda). `feriadoTrab[iso]` = metade da equipe trabalha cada feriado, alternando.
- **Regra da semana (`manPlanoSemana`):** 5×2 = 2 descansos/semana. Quem folga no domingo e/ou no feriado já tem esses como descanso (DSR) → tira menos folgas de seg–sáb; quem trabalha o feriado ganha +1 compensatória (na mesma semana, bem dentro dos 20 dias). `manAlvo` = nº de folgas a marcar nos dias úteis fora domingo/feriado.
- **Motor:** `manSugerir` coloca as folgas nos dias folgáveis; `manRepararSeguidos` desfaz sequências de 6+ dias movendo uma folga da semana para dentro da sequência (escolhe um dia cuja semana tenha folga para mover). `maxSeguidos` conta feriado de folga como descanso.
- **Grade:** `tabelaMensal` e a grade editável marcam feriado — **H** trabalha, **f** folga, coluna 🟡; feriado no domingo mantém D/– com contorno. `imprimirMensal` abre uma janela isolada só com a grade (paisagem) e imprime.
- **Validado:** FL nov/2026 (feriados 02/11 seg, 15/11 dom, 20/11 sex) → 0 erro, ≤5 dias seguidos, rodízio (50 H + 50 f nos 2 feriados úteis), compensatória e DSR conferidos; botão de imprimir abre a tabela. Testes `testarFeriados` e `testarImprimirMensal` (gated ≥297).
- **Escopo:** só o ensaio à mão (código do Claude). Motor automático/oficial inalterado (pendência do Manus, #116).
- **Assinado:** Claude

### 2026-10-22 — Rodízio 2×1 dos domingos no ensaio à mão — Setores V296 — Claude
- **Correção pedida pelo Gerente:** a distribuição dos domingos do ensaio (V295) estava **1:1** (trabalha 1 domingo, folga o próximo). O certo é **2×1**: cada pessoa trabalha 2 domingos e folga 1, nunca 3 seguidos.
- **Implementação:** `simularDomingosEnsaio` agora usa **3 grupos** (pessoa na posição `p`, grupo `p % 3`); a cada domingo `k`, o grupo `k % 3` folga e os outros 2/3 trabalham. Assim cada pessoa folga 1 de cada 3 domingos (nunca 3 seguidos) e a loja fica com 2/3 da equipe no domingo. A regra de folgas por semana (2 se trabalha o domingo da semana `s.fim`, 1 se folga) não mudou.
- **Validado:** FL 50 pessoas, nov/2026 (5 domingos) → cada pessoa trabalha 3–4 domingos, no máximo **2 seguidos**, conferência com **0 erro**, 0 erro de JS. Teste `testarDomingos2x1` adicionado (gated ≥296).
- **Escopo:** só o ensaio à mão (código do Claude). O motor automático/oficial continua inalterado (pendência do Manus, issue #116).
- **Assinado:** Claude

### 2026-10-22 — Ensaio 5×2: tabela, escala à mão, cobertura, sugestão e grade mensal — Setores V293→V295 / Encarregados V197→V198 — Claude
- **Pedido do Gerente (mesma conversa):** mostrar a tabela de como ficariam as folgas e uma área para montar a escala à mão fora das Configurações; depois, corrigir "todo mundo de folga em um único dia"; um botão de sugestão sem passar de 5 dias seguidos; e a visão da tabela em formato mensal mostrando quem trabalha domingo e as folgas da semana.
- **Setores V293 / Encarregados V197 (PRs #109/#110, já na main):** o ensaio 5×2 passou a mostrar as folgas em tabela (resumo por semana + grade pessoa × dias da semana) e ganhou, no passo Gerar (`resultadoCard`, fora de Configurações), uma área de escala à mão com grade editável (tocar nos dias) e conferência (2 folgas/semana, dias separados, no máximo 5 seguidos). Tudo em memória, sem validade real.
- **Encarregados V198 (PR #113, mesclada):** correção de cobertura — a folga fixa virou preferência (não trava) e há limite de no máximo `piso(nº pessoas/2)` de folga no mesmo dia; a auditoria acusa erro se um dia ficaria sem ninguém. Caso do print (4 pessoas, todas na segunda): antes 4/4, agora no máximo 2/4. Teste `testarCobertura5x2` (gated ≥198).
- **Setores V294 (PR #114, mesclada):** botão "💡 Sugerir folgas distribuídas" na escala à mão — motor que penaliza passar de 5 dias seguidos (conta os domingos oficiais via `maxSeguidos(p, ateIso)`), espalha por dia (cap `piso(n/2)`), evita folgas coladas e equilibra a carga; sugestão editável. `window.v292Manual5x2.sugerir`. Teste `testarSugestao5x2` (gated ≥294). O #114 teve conflito com o #113 em README/PASSAGEM/rodar.js (linha "próximo número" e as duas funções de teste), resolvido com merge da main.
- **Setores V295 (este PR):** a tabela do ensaio virou grade **mensal** pessoa × dias — uma coluna por dia do mês (com o dia da semana), marcando domingo trabalhado (D), folga da semana (F), trabalho (·) e descanso de domingo (–). `tabelaMensal(r)` usa `r.domingos`/`r.mes`/`r.ano` (enriquecidos em `simular()` e `manConferir()`), com fallback para a grade por semana quando não há mês. Vale na simulação automática e na conferência à mão. Teste `testarTabelaMensal5x2` (gated ≥295) lê o mês real da tela para contar as colunas.
- **Setores V295 — domingos distribuídos e regra de folgas por domingo na escala à mão (pedido do Gerente, mesma conversa):** regra do Gerente — no 5×2 são 2 folgas/semana no total; quem **trabalha** o domingo tira as 2 folgas de seg–sáb, quem **folga** o domingo tira só mais 1 (o domingo já é a outra). Implementado na **escala à mão** (código do Claude): `manMontar()` chama `simularDomingosEnsaio(eq,mes,ano,dom)` — preenche os domingos **sem escala oficial** com um rodízio (metade da equipe por domingo, alternando os dois grupos — ninguém dois domingos seguidos), respeitando os domingos já escalados e os elegíveis (fora AF/EP e folga fixa domingo). `manTrabalhaDomingo`/`manAlvo` dão o alvo por pessoa/semana (2 se trabalha domingo, 1 se folga); `manSugerir` preenche esse alvo penalizando >5 seguidos e espalhando por dia; `manConferir` e a grade (`n/alvo`) conferem por esse alvo. Validado: escala à mão com 50 pessoas, 5 domingos (Nov/2026) → 125 D, folgas conforme o domingo, **0 erro** (≤5 dias seguidos preservado).
- **Setores V295 — motor automático NÃO alterado (coordenação Manus):** o motor automático do ensaio (`construir`/`auditar`) é coordenado por Manus. Testei aplicar a regra 2/1 nele, mas o motor guloso gera ~23 sequências reais de 6 dias dentro do mês quando o domingo entra (a escala à mão evita isso com a penalização de `maxSeguidos`). Para não reescrever o motor do Manus nem publicar erros, **revertí** as mudanças em `construir`/`auditar` — ficam idênticos à V294. A **simulação automática** (`simular`) mostra a grade mensal lendo só a **escala oficial de domingos** (sem rodízio simulado). Pendência para Manus: levar a regra 2/1 e o rodízio ao motor automático, se o Gerente quiser lá também.
- **Plano de transição do 5×2 (direção do Gerente, 22/10/2026):** quando o regime **5×2 entrar em vigor (16/12/2026)**, as áreas 🧪 de ensaio ("sem validade real") dos dois apps serão **desativadas**, e tudo o que se provou nos ensaios será **incorporado ao motor oficial do 5×2** — inclusive a regra de folgas por domingo (2 folgas de seg–sáb para quem trabalha o domingo; 1 para quem folga), a distribuição/rodízio dos domingos e a grade mensal. Até lá, o motor oficial não muda; a incorporação é trabalho coordenado com o **Manus** na fase de go-live. Referência: `docs/PLANO_5x2.md`.
- **Isolamento:** tudo dentro da área 🧪 do ensaio 5×2 (coordenada por Manus); nada altera escala oficial, domingos, histórico, Excel ou dados guardados.
- **Testes:** `testes/rodar.js` completo verde em cada etapa (último run local do V295: ✅ Tudo certo, 1087 s).
- **Pendência:** aplicar (ou não) o limite de cobertura ao motor **oficial** do Setores depende de coordenação com Manus — ainda não decidido pelo Gerente.
- **Assinado:** Claude

### 2026-10-21 — Bateria exploratória do Gabriel reduzida — CI — Manus
- **Mudança:** a bateria que fazia 50 intenções × 5 formulações × 2 aplicativos (500 chamadas) deixou de ser executada pelo workflow.
- **Nova execução:** `npm run test:gabriel-100` usa uma formulação canônica para cada uma das 50 intenções em cada aplicativo, totalizando 100 perguntas; as verificações de respostas vazias, fallback, exceções, erros JavaScript, estado e mutação foram preservadas.
- **CI:** a execução antiga `39703460448`, que ainda estava rodando a bateria de 500, foi cancelada. O workflow passa a guardar o artefato `relatorio-gabriel-100` em `relatorio-gabriel-100.json`.
- **Limite:** a bateria continua exploratória e não é um gabarito semântico completo; os registros históricos de execuções anteriores com 500 chamadas permanecem no diário como histórico.
- **Assinado:** Manus

### 2026-10-21 — Simulação de folgas intercaladas — V292 / V196 — Manus
- **Relatório:** [`docs/RELATORIO_TESTE_5x2_INTERCALADO_V292_V196.md`](RELATORIO_TESTE_5x2_INTERCALADO_V292_V196.md) registra quatro meses por aplicativo: setembro/2026, outubro/2026, dezembro/2026 e janeiro/2027.
- **Setores V292:** 50 pessoas, 250 combinações pessoa-semana e 500 folgas por cenário. A distribuição intercalada foi de 97,2%, 94,4%, 94,0% e 88,0%; os fallbacks consecutivos ficaram em 2,8%, 5,6%, 6,0% e 12,0%, respectivamente, sempre com zero erro de auditoria.
- **Encarregados V196:** 32 pessoas, 160 combinações pessoa-semana e 320 folgas por cenário. Os quatro meses ficaram em 100% de pares intercalados e zero fallback. Os domingos não entraram no ensaio e permaneceram no 2×1 oficial.
- **Interface e isolamento:** cartões, checkbox, botão, resumo e lista ficaram visíveis nos dois apps. Simular e Limpar não alteraram a escala oficial ou o Storage; recarregar não restaurou o ensaio e não houve `pageerror`/`console.error`.
- **Limitação:** o boot normal do Encarregados regrava o rascunho `escala_enc_rascunho_v1` ao recarregar, alterando timestamp, etapa e mês padrão; isso é preexistente, não ocorre durante Simular/Limpar e não restaura o resultado experimental.
- **Assinado:** Manus

### 2026-10-21 — Área experimental 5×2 — Setores V292 / Encarregados V196 — Manus
- **Pedido:** colocar em Configurações uma área para testar a distribuição das duas folgas sem validade real e sem ligar o motor experimental à escala oficial.
- **Entrega:** V292 usa `window.v292Teste5x2` e V196 usa `window.v196Teste5x2`; cada área tem habilitar, simular, limpar e resultado inline. O ensaio força 5×2 somente em cópias na memória, inclusive antes do corte de 16/12/2026. No Encarregados, domingos continuam fora do ensaio e no 2×1 oficial.
- **Proteção:** o ensaio não chama aplicação, geração, render oficial, histórico, Excel ou Storage para guardar o resultado; recarregar apaga habilitação e resultado. As cópias atuais e as versões V291/V195 arquivadas foram conferidas byte a byte.
- **Testes independentes:** um agente testou apenas Setores e outro apenas Encarregados. Ambos confirmaram resultado visível, duas folgas por semana, isolamento dos estados oficiais, zero pageerror/console.error e geração oficial preservada.
- **Limites registrados:** timers oficiais de manutenção continuam existindo, sem gravação causada pelo ensaio; o Setores acusou três sequências de seis dias quando havia escala oficial prévia; e o Encarregados apresentou variações preexistentes em duas gerações limpas. Nada disso deve ser tratado como homologação do regime 5×2.
- **Próximo passo:** a [PR #108 — área experimental V292/V196](https://github.com/jottacostta/EscalaDominical/pull/108) foi rebaseada sobre `main` após a incorporação das PRs #106 e #107 e aguarda o último CI antes do merge. A distribuição real, cobertura, jornada, feriados e a idempotência do Encarregados continuam pendentes.
- **Assinado:** Manus

### 2026-10-21 — Gabriel×toast + notificações 20 s — Setores V291 / Encarregados V195 — Claude
- **Problema:** no celular o botão do Gabriel (`right:16px`, `width:58px`, `z-index:1300`) sobrepunha o X de fechar da notificação toast, tornando o X inacessível.
- **Fix CSS:** uma media query adiciona `left:12px; right:82px; transform:none; width:auto` à `.toast-stack` em telas ≤ 899px — os 82px reservam espaço para o Gabriel (16+58+8px de gap).
- **Fix timeout:** avisos persistentes passam a fechar automaticamente após 20 s (Encarregados estava 8–15 s; Setores estava "nunca"). Verde (ok) continua 10 s; não-persistente mantém 3–4 s.
- **PRs:** [#106 — V195 Encarregados](https://github.com/jottacostta/EscalaDominical/pull/106) e [#107 — V291 Setores](https://github.com/jottacostta/EscalaDominical/pull/107) foram mescladas na `main`; a área experimental continua na [PR #108 — V292/V196](https://github.com/jottacostta/EscalaDominical/pull/108).
- **Continuidade:** os links e o estado atual já apontam para V292/V196; a documentação detalhada da simulação está em [`RELATORIO_TESTE_5x2_INTERCALADO_V292_V196.md`](RELATORIO_TESTE_5x2_INTERCALADO_V292_V196.md). — *Claude*


### 2026-10-20 — Distribuição das duas folgas — Setores V290 / Encarregados V194 — Manus
- **Correção:** a semana 5×2 passa a montar cinco dias trabalhados e duas folgas; tenta colocar as duas folgas em dias diferentes e só usa folgas consecutivas quando não existe combinação separada. O cartão mantém 6×1 até 15/12/2026, 5×2 a partir de 16/12/2026 e domingos 2×1 dos Encarregados.
- **Persistência:** a opção de compensação mensal começa desligada, avisa “somente com CCT”, grava em `escalaSetores.motor5x2`/`enc.motor5x2` e, ao mudar, invalida o plano até nova geração. O histórico guardado leva `config.motor5x2`, `resultado.motor5x2`, `resultado.motorPolicy`, `resultado.engineSegments` e `politicaDominical`; a restauração aplica esses campos sem apagar equipe, domingos ou feriados.
- **Testes focais:** dois agentes independentes validaram cada app separadamente: Setores V290 (50 pessoas) e Encarregados V194 (32 pessoas), ambos com plano normal aprovado, duas folgas por semana, domingos preservados e fallback 17–18/12 marcado como `ultimo-recurso`; sem erros de página ou console. A suíte oficial da PR foi executada no CI (run `39427737094`) e terminou aprovada.
- **Continuidade:** não foram alteradas as regras do domingo nem implementadas 42h/40h. — Manus


### 2026-10-19 — Seleção automática de motores — Setores V286 / Encarregados V190 — Manus
- **Pedido:** colocar os dois motores em Configurações, manter 6×1 até 15/12/2026 e selecionar 5×2 a partir de 16/12/2026; domingos do app de Encarregados continuam no 2×1.
- **Correção:** criadas `Escala_de_Setores_V286.html` e `Escala_2x1_encarregados_V190.html`, com o cartão visual `#motorEscalaCard`, `window.escalaMotor.motorParaData()`, `planoPeriodo()` e `historico()`. Dezembro/2026 retorna segmentos mistos; datas locais inválidas caem no 6×1; configuração legada V274 não antecipa o corte; `setores/index.html` e `encarregados/index.html` foram sincronizados.
- **Decisão de segurança:** o motor 6×1 existente e os validadores antigos não foram alterados por um simples `maxSeguidos=5`. A distribuição efetiva das duas folgas e o dispatcher do gerador ficam como próxima etapa, com estado de fronteira 15/16 e auditoria própria.
- **Regressões:** `testes/rodar.js` ganhou casos para o corte, mês misto, domingo 2×1, data inválida, painel e isolamento da configuração V274. O smoke test no Chromium confirmou a API e não registrou erro JavaScript.
- **Assinado:** Manus

### 2026-10-18 — Botão de atualização da página — Setores V283 — Manus
- **Pedido:** criar um botão ao lado de “📍 Local da planilha” para atualizar o app.
- **Correção:** adicionada a ação “🔄 Atualizar página” na barra da área inicial. O botão chama `location.reload()` e não remove o que já está guardado no `localStorage`.
- **Regressão:** `testes/rodar.js` confirma a presença do botão e o texto visível na V283; a implementação foi conferida no navegador.
- **Validação:** `npm test` aprovado na V283 (`✅ Tudo certo — 901 s`, 0 falhas), além do teste de navegador que clicou no botão e confirmou a recarga.
- **Continuidade:** atualizar o PR #91 com a V283 e só mesclar quando o check Playwright estiver verde.
- **Assinado:** Manus

### 2026-10-18 — Área inicial: filtros depois do tempo de serviço — Setores V282 — Manus
- **Pedido:** na área inicial, os filtros de função, inclusão de jovens aprendizes e ordenação de horários deveriam aparecer depois do card “Funcionários por tempo de serviço”.
- **Correção:** reposicionado o bloco `#homeDistCtrl` no HTML da V282, entre `#homeDistTempo` e os gráficos de horários/folgas. Nenhuma regra do motor ou dado foi alterado.
- **Regressão:** `testes/rodar.js` verifica a ordem dos IDs no DOM e exige `homeDistTempo → homeDistCtrl → homeDistHorarios`.
- **Validação:** a suíte V282 foi iniciada, mas terminou com `ERR_FILE_NOT_FOUND` porque a V282 foi arquivada durante a execução da troca de versão; repetir a suíte na V283.
- **Continuidade:** a correção foi incorporada à V283; conferir o check Playwright da mesma PR antes do merge.
- **Assinado:** Manus

### 2026-10-18 — Gabriel: liderança opcional explicada — Setores V281 — Manus
- **Problema confirmado:** a tela V280 gerava a escala e mostrava o aviso amarelo, mas o Gabriel respondia apenas com a localização do quadro “③ Quem lidera”; não explicava que a liderança é opcional nem o que fazer depois da geração.
- **Correção:** criada a camada V281 no fim de `Escala_de_Setores_V281.html`. Perguntas sobre liderança obrigatória, ausência ou regra do domingo recebem resposta curta com os dois caminhos: “✅ Sim, concordo” e “↩ Voltar e escolher liderança”. O motor, o aviso V280 e o histórico não foram alterados.
- **Regressões:** `testes/rodar.js` agora consulta três formas de pergunta e exige “opcional”, geração sem liderança, aviso amarelo, os dois botões e o passo 3; a versão V280 foi arquivada e `setores/index.html` é cópia idêntica da V281.
- **Validação:** executar `npm test` e conferir o check “Playwright + Chromium” da PR #91 antes do merge.
- **Continuidade:** a PR #91 deve receber este commit; só mesclar com todos os checks verdes.
- **Assinado:** Manus

### 2026-10-17 — Gabriel: versão, 5×2 e encaminhamento administrativo — Setores V278 / Encarregados V186 — Manus
- **Causa confirmada:** em V277/V185, “Qual sua versão?” terminava em “Isso foge do que eu sei”; “Como vai ser a escala 5×2?” recebia orientação genérica. O código do regime confirma que 6×1 é o padrão e 5×2 está preparada, mas desligada até decisão do gerente.
- **Correção:** as camadas V278/V186 respondem a versão com o `Vnnn` do título; perguntas sobre 5×2 usam o estado real de `window.v274Regime.resumo()`; dúvidas fora das funções/regras do app e assuntos trabalhistas não cadastrados orientam procurar o subgerente administrativo. A resposta não altera o regime nem a escala.
- **Bateria:** criada `testes/dialogos-gabriel.json` com 50 diálogos / 250 turnos e expectativas candidatas com evidências; `testarDialogosGabriel` executa cada diálogo com contexto sequencial em ambos os apps. As expectativas ainda não representam gabarito automatizado completo.
- **Validação:** `npm run test:gabriel-dialogos` passou em 12 s (250 turnos por app; 0 vazias/“Não entendi”, versão, encaminhamento e 5×2 corretos; férias consultadas no status da equipe; escala intacta). `npm test` passou em 868 s; `npm run test:completo` passou em 917 s. `npm run test:gabriel-500` passou: 500 perguntas, 0 vazias/“Não entendi”/exceções/erros JS/falhas semânticas, estado preservado e mutação detectada; relatório atualizado em `testes/relatorio-gabriel-500.json`.
- **Limite:** as suítes verificam roteamento, estado e sinais concretos de regressão, mas as expectativas dos 50 diálogos continuam candidatas/referências; não são um gabarito semântico completo nem provam que Gabriel responda corretamente qualquer pergunta.
- **Continuidade:** PR #88 foi mesclada; consultar os checks atuais no GitHub. Revisar respostas do conjunto cego e só transformar expectativas em oráculos após verificar cada regra no código.
- **Assinado:** Manus

### 2026-10-17 — Gabriel: classificação de intenções e validação final — Setores V279 / Encarregados V187 — Manus
- **Regras:** assuntos internos continuam no roteador atual; dúvidas claramente externas de RH encaminham ao subgerente administrativo; férias e outros termos ambíguos pedem contexto; perguntas desconhecidas recebem limite e pedido de reformulação, sem encaminhamento por suposição. A distinção entre remuneração e folga compensatória evita falso positivo; falhas na normalização/classificação retornam orientação em vez de erro.
- **Regressões:** os testes cobrem versão, 6×1/5×2, estado de férias da equipe, salário e regra de intervalo como consulta externa, desconhecido sem encaminhamento, folga compensatória e preservação da escala.
- **Validação:** `npm run test:gabriel-dialogos` aprovado (250 turnos por app; sem respostas vazias, “Não entendi”, erro JavaScript ou alteração da equipe/escala); `npm test` aprovado (856 s); `npm run test:completo` aprovado (899 s); `npm run test:gabriel-500` aprovado (500 chamadas: 0 vazias, 0 “Não entendi”, 0 exceções, 0 erros JS e 0 falhas nas validações semânticas disponíveis; equipe preservada e mutação detectada/restaurada).
- **Limite:** a bateria de 500 perguntas é exploratória, não exaustiva e não tem gabarito semântico completo; o relatório não prova acurácia geral. Nenhum merge foi feito.
- **Assinado:** Manus

### 2026-10-17 — Correção do estado pós-merge da PR #86 — Manus
- **O que mudou:** a seção de estado e o registro da hierarquia agora indicam que a PR #86 foi mesclada no commit `923da8e`, sem apagar o branch.
- **Escopo e validação:** apenas `docs/PASSAGEM.md`; `git diff --check` e conferência das referências. `npm test` não foi repetido porque não houve mudança de código; os checks da PR #86 já passaram.
- **Continuidade:** esta correção seguirá em PR própria para revisão. Nenhum merge foi solicitado ou executado para ela.
- **Assinado:** Manus

### 2026-10-17 — Hierarquia e assinaturas dos assistentes — Manus
- **Pedido de JottaCostta:** Gerente de Projetos → Manus (Coordenador de Projetos) → Claude (Encarregado) e ChatGPT/Codex (Subencarregado).
- **O que mudou:** alinhados `AGENTS.md`, `CLAUDE.md`, `docs/INICIO_NOVA_CONVERSA.txt`, este arquivo e `docs/CHATGPT_COPILOTO.md`, incluindo cargos, coordenação, identificação de PR e assinatura própria. Nenhum código, versão de app, `README.md` ou `CHANGELOG.md` foi alterado.
- **Validação:** `git diff --check` e `npm test` passaram localmente (858 segundos); os quatro checks do GitHub passaram no SHA `b5212bd` antes do merge.
- **Continuidade:** a PR #86 foi mesclada em 17/10/2026 no merge commit `923da8e`; o branch `chatgpt/hierarquia-manus` foi mantido.
- **Assinado:** Manus

### 2026-10-17 — Diretriz de assinatura Manus — Manus
- **Pedido do gerente:** o trabalho executado por este agente deve ser assinado como Manus.
- **Aplicação:** atualizadas as regras em `AGENTS.md` e `docs/INICIO_NOVA_CONVERSA.txt`, além das novas entradas da PR #80. O título e a descrição da PR também passam a identificar Manus.
- **Histórico:** commits e assinaturas de versões anteriores à orientação permanecem intactos; os HTMLs e seus números de versão não foram alterados por esta correção de assinatura.
- **Validação:** por ser uma atualização documental, o workflow completo precisa passar no novo SHA antes do merge.
- **Assinado:** Manus

### 2026-10-17 — Integração documental da main para a PR #80 — Manus
- **Checks anteriores:** a execução GitHub Actions [#39027062668](https://github.com/jottacostta/EscalaDominical/actions/runs/39027062668) passou no SHA `546fc61a6ba6a0369d83543f7e94b0ee978406d1`: suíte rápida, completa de 12 meses e bateria Gabriel 500.
- **Conflito:** enquanto os checks rodavam, a `main` avançou até `a660dc7` (PRs #82–#85). A verificação do GitHub apontou conflito apenas em `docs/INICIO_NOVA_CONVERSA.txt` e `docs/PASSAGEM.md`; os apps não conflitaram e não havia outra PR aberta.
- **Resolução:** integrada a `main` na branch da PR sem force-push. Foram preservados os mapas de V277/V185 e o relatório do Gabriel, junto com os seis pilares, a auditoria documental e o portal da `main`. `README.md` e `CHANGELOG.md` mesclaram automaticamente.
- **Próximo passo:** aguardar os checks do commit documental mais recente e só então concluir o merge autorizado.
- **Assinado:** Manus

### 2026-10-17 — Gabriel: fala natural e dicionário RESP — Setores V277 / Encarregados V185 — Manus
- **Correção final:** restaurada a normalização `prepararPergunta()` (prefácios informais e formas faladas de 2×1/6×1/5×2) ao integrar a preservação remota de contexto da V270. As perguntas pessoais continuam identificando a pessoa em continuações curtas como “Muda para terça”.
- **Dicionário:** dúvidas gerais sobre folga fixa agora usam aliases específicos no `RESP`, antes da chave genérica “descanso”; o wrapper deixou de interceptar essa FAQ diretamente. O chat orienta a editar equipe e não altera a escala.
- **Regressões:** `testes/rodar.js` cobre prefácios, 2×1, FAQ geral, contexto/nome da pessoa e escala intacta. Teste focado de Chromium passou nos dois apps.
- **Validação local:** `npm run test:completo` aprovado (911 s). `npm run test:gabriel-500` aprovado: 500 chamadas (250 por app), zero respostas vazias, “Não entendi”, exceções, erros JS ou falhas semânticas; equipe preservada e prova de mutação detectada. O relatório atualizado está em `testes/relatorio-gabriel-500.json`.
- **Limites e próximos passos:** a bateria de 500 é exploratória, sem gabarito de acurácia; a preservação de estado cobre a equipe carregada, não uma escala gerada. Conferir os checks do GitHub após o push. Nenhum merge foi feito.
- **Assinado:** Manus

### 2026-10-17 — Gabriel: preservar pessoa em pedido curto — Setores V277 / Encarregados V185 — Manus
- **Causa raiz:** a camada V270 retornava diretamente em perguntas específicas (como a folga fixa) antes de executar `lembrar(n)`; por isso `G.contexto().pessoa` ficava vazio e o seguimento “Muda para terça” não identificava a pessoa citada.
- **Correção:** registrar contexto antes das respostas diretas somente quando a pergunta contém uma pessoa única ou um domingo. A lógica apenas orienta o uso de Editar equipe; não altera o motor nem as regras da escala.
- **Regressão:** o teste existente pergunta “Qual a folga fixa de X?” e depois “Muda para terça”; exige nome da pessoa, orientação para Editar equipe e aviso de que o Gabriel não altera a escala.
- **Execução anterior:** a #377 (SHA `daf361a005c5d566485f32213b0db3b2741e36ab`) reprovou as suítes rápida e completa nesse caso nos dois apps. A bateria Gabriel 500 passou no mesmo SHA: 500 chamadas (250 por app), zero fallbacks, zero falhas semânticas, zero respostas vazias/exceções/erros JS, equipe preservada e mutação detectada/restaurada.
- **Validação pendente:** conferir suíte rápida, completa e relatório da bateria vinculados ao SHA desta versão. Nenhum merge autorizado ou executado.
- **Assinado:** Manus

### 2026-10-16 — Gabriel: resposta útil obrigatória — Setores V276 / Encarregados V184 — ChatGPT
- **Causa raiz:** o fallback do chat terminava com “🤔 Não entendi essa”, e a bateria apenas contabilizava essas respostas, sem reprovar o CI. Também faltava tratamento semântico para perguntas sobre quantidade de funcionários.
- **Correção:** preservadas as melhorias de linguagem da V275/V183 do Claude; a nova camada responde a quantidade com a equipe carregada e troca o fallback genérico por orientação contextual e pedido de detalhes. Não altera o motor de escala nem inventa regras.
- **Testes:** a bateria reprova se houver qualquer resposta final “Não entendi” ou falha semântica na contagem. A execução do SHA atual precisa terminar e o relatório confirmar os critérios.
- **Histórico da PR:** a main avançou com a PR #81 durante este trabalho; a correção foi reaplicada sobre a main atual para evitar conflito e preservar as mudanças do Claude. Nenhum merge desta PR foi feito.
- **Assinado:** ChatGPT

### 2026-10-17 — Portal inicial com acesso aos dois aplicativos — ChatGPT
- **O que mudou:** criado `index.html` na raiz como página de entrada responsiva, com identidade visual azul/amarelo, dois cartões e links fixos para a Escala de Setores e a Escala 2×1 de Encarregados.
- **Escopo:** somente página de navegação; os dois aplicativos continuam independentes e não foram alterados. O HTML/CSS não depende de bibliotecas externas.
- **Como testar:** conferir os destinos dos links, layout em celular/computador, foco visível por teclado e ausência de dependências externas; validar os checks automáticos no GitHub antes do merge.
- **Para continuar:** esta alteração parte da `main` atual, após incorporação da PR #83. — ChatGPT

### 2026-10-17 — Auditoria da documentação dos seis pilares e correção de referências — ChatGPT
- **O que foi conferido:** `AGENTS.md`, `CLAUDE.md`, `docs/PASSAGEM.md`, `docs/INICIO_NOVA_CONVERSA.txt`, `README.md`, `CHANGELOG.md`, os seis pilares e o workflow da PR #82.
- **Achados confirmados:** Setores V275 e Encarregados V183 estão indicados nos documentos de estado; as cópias fixas são descritas como cópias das versões atuais. A passagem citava a PR #81 para os seis pilares, mas a PR que os incorporou foi a #82; referência corrigida. A passagem e o início de conversa precisam distinguir a documentação inicial da documentação validada.
- **Limites desta auditoria:** os seis pilares continuam sendo mapas iniciais; não foram integralmente validados linha a linha contra os dois HTMLs e o conjunto completo de testes. Não declarar documentação técnica concluída antes desse confronto.
- **Testes da PR #82:** na consulta, a suíte rápida terminou com sucesso e a suíte completa de 12 meses permanecia em execução; não há aprovação final confirmada nesta auditoria.
- **Escopo:** somente documentação; nenhum HTML ou regra de negócio alterado. Não foi feito merge.
- **Para continuar:** concluir a validação dos seis pilares contra o código e os testes; consultar o estado atualizado do workflow; registrar as lacunas concretas antes de declarar a documentação validada. — ChatGPT

### 2026-10-16 — Atualização da documentação até Setores V274 / Encarregados V182 — ChatGPT
- **O que mudou:** atualizados os mapas técnicos e as versões atuais/próximas; documentadas as camadas V269–V274 dos Setores e V179–V182 dos Encarregados; registrado o protocolo de testes do Gabriel da issue #78.
- **Decisões preservadas:** regime 6×1 continua padrão; 5×2 desligada até confirmação legal e ordem do gerente. Não declarar testes executados sem relatório real. Para o Gabriel, separar conjunto de ajuste e conjunto cego, calcular o esperado com dados do app e usar somente dados fictícios.
- **Escopo/testes:** somente `CHANGELOG.md`, `docs/PASSAGEM.md` e `docs/INICIO_NOVA_CONVERSA.txt`; nenhum HTML nem `testes/rodar.js` alterado. Testes automatizados não executados neste ambiente; o CI desta PR precisa ser conferido.
- **Referências:** [PR #69](https://github.com/jottacostta/EscalaDominical/pull/69), [PR #71](https://github.com/jottacostta/EscalaDominical/pull/71), [PR #72](https://github.com/jottacostta/EscalaDominical/pull/72), [PR #75](https://github.com/jottacostta/EscalaDominical/pull/75), [PR #76](https://github.com/jottacostta/EscalaDominical/pull/76), [PR #77](https://github.com/jottacostta/EscalaDominical/pull/77), [issue #68](https://github.com/jottacostta/EscalaDominical/issues/68), [issue #73](https://github.com/jottacostta/EscalaDominical/issues/73), [guia de testes #78](https://github.com/jottacostta/EscalaDominical/issues/78).
- **Para continuar:** revisar documentação e resultado do CI; não fazer merge sem autorização explícita do gerente. — ChatGPT

### 2026-10-14 — Documentação dos PRs #59, #62, #63 e #64 — ChatGPT
- **O que mudou:** documentadas Setores V263–V267 e Encarregados V177–V178 no CHANGELOG; atualizados os mapas técnicos, armadilhas e pendências desta passagem e o arquivo de início de conversa.
- **Decisões:** chat sem internet nos dois apps; horário de domingo mostrado depois de gerar e confirmação obrigatória no Setores; Encarregados sem horário de domingo por pessoa.
- **Pendências condicionadas a pedido do gerente:** ARH-04, ARH-11, ARH-12, ARH-08, ARH-24 via HTTP, chat sem orientação sobre confirmação V266 e teste da V267 com equipe fictícia de Açougue. Manuais não alterados; são mantidos pelo Claude.
- **Escopo/testes:** somente documentação; nenhum HTML, `testes/rodar.js` ou manual foi alterado. As suítes não puderam ser executadas neste ambiente; conferir o check “Playwright + Chromium” deste PR.
- **Referências:** [PR #59](https://github.com/jottacostta/EscalaDominical/pull/59), [PR #62](https://github.com/jottacostta/EscalaDominical/pull/62), [PR #63](https://github.com/jottacostta/EscalaDominical/pull/63), [PR #64](https://github.com/jottacostta/EscalaDominical/pull/64) e [issue #61](https://github.com/jottacostta/EscalaDominical/issues/61).
- **Para continuar:** revisar esta PR. Não fazer merge sem autorização explícita do gerente. — ChatGPT

### 2026-10-14 — Correção da referência a PRs abertas — ChatGPT
- **Problema confirmado:** a seção 1 desta passagem dizia que havia “só a desta documentação” aberta, e o estado de `docs/INICIO_NOVA_CONVERSA.txt` repetia essa informação. A consulta ao GitHub antes desta correção retornou nenhuma PR aberta; portanto, os dois textos estavam desatualizados.
- **Correção:** os dois documentos agora orientam a consultar a aba Pull requests do GitHub, sem fixar uma contagem manual que volta a ficar errada quando uma PR muda de estado. Mantidos os registros das PRs #54 e #56 incorporadas ao `main` e da #55 fechada sem merge.
- **Escopo e testes:** somente documentação; nenhum HTML, regra de escala ou teste do aplicativo foi alterado. Conferência textual das substituições concluída; as suítes automatizadas do projeto não foram executadas neste ambiente.
- **Para continuar:** revisar esta PR e conferir a documentação depois de futuras mudanças de estado das PRs. Não fazer merge sem autorização do gerente. — ChatGPT


### 2026-10-14 — Documentação atualizada até Setores V262 / Encarregados V176 — Claude
- **O que mudou:** `CHANGELOG.md` (V262 e V176), `README.md` (versões arquivadas até V261/V175), esta passagem (estado, hierarquia, mapa técnico do Assistente RH, armadilha) e `docs/INICIO_NOVA_CONVERSA.txt`. O dono autorizou (“Agora”), seguindo a regra de perguntar antes.
- **Escopo:** só documentação; nenhum HTML mudou. Manuais (Claude Docs) ainda não falam do Assistente RH — ver pendências.

### 2026-10-14 — AGENTS.md: hierarquia e seção 2.1 “Investigar antes de mudar” — Claude (PR #56)
- **O que mudou:** (1) topo do `AGENTS.md` e `CLAUDE.md`: **dono = gerente, Claude = encarregado, ChatGPT = subencarregado**; nada por iniciativa própria sem autorização do gerente (código, documentação, merge, abrir ou fechar PR). (2) Seção 2.1: as ideias do guia REA (PR #55 do ChatGPT, fechada a pedido do dono) juntas em 5 passos — seguir o caminho real do código (inclusive os embrulhos `window.nome=function`), separar certeza de suspeita, ver o que pode ser afetado, conserto mínimo com teste que falha antes e passa depois, relatório no formato padrão. Não instalar o REA.

### 2026-10-14 — Setores V262 + Encarregados V176 — 🤖 Assistente RH (etapa 1) — Claude (PR #54)
- **O que mudou e por quê:** o dono quer um assistente que aprenda como cada encarregado monta a escala e fique mais rápido e certeiro com o tempo. Etapa 1: botão flutuante com dicas do passo atual (o que falta, domingos acima do costume, horário de costume, quem costuma escolher) e aprendizado guardado no aparelho e no histórico do mês.
- **Onde no código:** ver o mapa técnico (seções 2 e 3, item “Assistente RH”).
- **Teste:** `testes/rodar.js` — botão, aprender a escolha, dicas de domingos acima do costume e de horário, ir no histórico e juntar o histórico aberto (Setores); `testarEncAssistente` nos Encarregados.
- **Próximas etapas (só se o dono pedir):** usar o que aprendeu na 💡 Sugestão (ex.: pôr primeiro quem o encarregado costuma escolher) e um resumo do ano.

### 2026-10-13 — Documentação atualizada até Setores V261 — ChatGPT
- **O que mudou:** documentação alinhada ao estado do `main`: Setores V261 e Encarregados V175; nenhuma PR aberta na conferência.
- **Arquivos:** `CHANGELOG.md` registra V258–V261; `README.md` corrige o intervalo de versões arquivadas; esta passagem e `docs/INICIO_NOVA_CONVERSA.txt` atualizam versões, PRs, funcionalidades recentes e próxima versão.
- **Decisão registrada:** V258 define 1 promotor por domingo no automático e no modo 50% da escala à mão; para 2, usar “Por cargo”. Cartazista não trabalha domingo.
- **Escopo:** somente documentação; nenhum HTML ou regra do aplicativo foi alterado.
- **Referências:** PR #50 (documentação V257), #51 (V258–V260) e #52 (V261).

### 2026-10-13 — Setores V261 — cópia do app pela logo — Claude
- **O que mudou:** tocar na logo do Guanabara baixa uma cópia do HTML atual, com o nome `Escala_de_Setores_V261.html`, idêntica byte a byte ao original. O atalho é invisível; o usuário não vê botão nem aviso.
- **Limitação:** abrir o HTML diretamente com `file://` pode impedir a leitura; usar o app pelo link do site.
- **Teste:** `testarCopiaLogo` verifica o nome e a igualdade do arquivo baixado; suítes rápida e completa aprovadas na PR #52.

### 2026-10-13 — Setores V260 — importação do ERP sem “Bloquear o domingo” — Claude
- **O que mudou:** removida a caixa de seleção da importação do RH. Jovens aprendizes e cartazista continuam excluídos dos domingos automaticamente.
- **Conferência:** planilha real do ADM Geral manteve 1 promotor por domingo e nenhum cartazista na escala dominical.

### 2026-10-13 — Setores V259 — aviso para grupos pequenos — Claude
- **O que mudou:** “Por grupos” explicita o limite de 6 pessoas; setores com menos de 6 pessoas aptas a trabalhar no domingo recebem aviso amarelo.

### 2026-10-13 — Setores V258 — promotor e cartazista — Claude
- **O que mudou:** 1 promotor por domingo no automático, no modo 50% da escala à mão e em “Por cargo”; cartazista não trabalha domingo. A regra respeita 2×1 e 6×1.
- **Decisão do dono registrada na PR #51:** no modo 50%, fica 1 promotor por domingo; para 2, usar “Por cargo”. A regra foi conferida no ADM Geral de novembro/2026 a janeiro/2027.



### 2026-10-13 — Documentação atualizada após as PRs #46–#49 — ChatGPT
- **O que mudou:** documentação alinhada ao estado atual do `main`: Setores V257 e Encarregados V175; sem PR aberta no momento da conferência.
- **Arquivos:** `CHANGELOG.md` agora registra V256 e V257; `README.md`, `docs/INICIO_NOVA_CONVERSA.txt` e esta passagem refletem a versão atual, as funcionalidades recentes e o próximo número de versão.
- **Escopo:** somente documentação. Nenhum HTML do aplicativo ou regra de negócio foi alterado.
- **Referências:** PR #46 (V253), #47 (V254–V255), #48 (V256) e #49 (V257).

### 2026-10-13 — Setores V257 — nome do setor no arquivo Excel — Claude
- **O que mudou e por quê:** o arquivo Excel exportado passa a incluir o setor no nome, evitando arquivos iguais para setores diferentes. Exemplo: `Escala_Frente_de_Loja_Novembro_2026.xlsx`; acentos são normalizados (`Açougue` → `Acougue`).
- **Onde no código:** função `nomeArquivoExcel()`; o título e o nome da aba dentro da planilha permanecem como antes.
- **Teste:** nomes para Frente de Loja e Açougue, mês de março sem cedilha; download real com dados fictícios. Suítes rápida e completa aprovadas na PR #49.

### 2026-10-13 — Setores V256 — cartão Jovem Aprendiz — Claude
- **O que mudou e por quê:** pedido do dono: separar os jovens aprendizes do ADM Geral num cartão próprio, **🎓 Jovem Aprendiz**. A classificação considera a palavra “aprendiz” no cargo, sem alterar o setor gravado no ERP, no histórico ou no Equipe.txt.
- **Efeito observado com a planilha real:** o ADM Geral passou de 24 para 4 pessoas, e o cartão Jovem Aprendiz ficou com 20.
- **Teste:** cartão e opção presentes; aprendiz sai do ADM Geral e entra no cartão próprio; promotor permanece no ADM Geral. Suítes rápida e completa aprovadas na PR #48.

### 2026-10-13 — Setores V255 — função sem A/B e grupo Jovem aprendiz — Claude
- **O que mudou e por quê:** pedido do dono: agrupar por função independente de A ou B, e separar os jovens aprendizes num grupo. Na planilha real: PROMOTOR DE VENDAS A (2) e B (1), CONFERENTE A/B, aprendizes “APRENDIZ EM SERV SUPERMERCADOS” e “APRENDIZ EM SERVICOS DE VENDAS”.
- **Onde no código:** `chaveFuncaoDistribuicao` tira a letra do fim (`\s*-?\s*\b[a-c]$`) — vale para o quadro “Por cargo”, o motor e a V253; `funcoesDoSetor` faz o mesmo no rótulo. No bloco V251, `agrupar` usa `window.v251Funcao` (= `v199Graf.funcaoDoCargo`, a mesma função dos gráficos: sem A/B, aprendizes → “Jovem aprendiz”, encarregados de vários setores → “Encarregado”); grupo liderança se alguém do grupo é liderança; Jovem aprendiz vai para o fim.
- **Atenção:** chaves antigas de `coberturaFuncao.base/dom` com “ a”/“ b” no fim deixam de ser lidas (voltam ao padrão).
- **Teste:** V255 em `testes/rodar.js`; teste V251 passou a contar funções com `v251Funcao`.

### 2026-10-13 — Setores V254 — turno sozinho e aviso com o nome no Editar equipe — Claude
- **O que mudou e por quê:** print do dono: “Salvar equipe” recusava com “Linha 8…Linha 12: selecione o turno”. Com a V251 (equipe por função) a “linha N” (ordem do DOM) não é a ordem da tela — impossível achar. Na planilha real há horários como “2ª4ª5ª6ªe3ªcurso 13:00as 17:00” (aprendizes), que o `^\d` do Equipe.txt e do salvar não reconhecia.
- **Onde no código:** `coletarEquipeEditor` (marcado `// V254`): `turno` vazio → pela 1ª hora do texto do horário (<12 Abertura, senão Fechamento) e o select é atualizado; avisos usam o nome (`rot`); ficha com erro ganha `.v254-erro`. Regex sem `^` na importação do Equipe.txt (`turnoCalculado`) e no salvar (`turnoNovo`). Bloco `/* ═════ V254 … ═════ */`: depois do clique em `#btnSalvarEquipe`, `window.v254IrParaErro()` abre o grupo (V252) e a ficha (`.emp-card` do V45) e rola até ela. Obs.: `btnSalvarEquipe.onclick` guarda a função original — embrulhar `salvarEquipeEditor` não pega o botão.
- **Teste:** `testarTurnoEditor` em `testes/rodar.js` (horário “curso 13:00as 17:00” → Fechamento e guarda; sem horário → aviso com o nome, ficha marcada e aberta).

### 2026-10-13 — Setores V253 — operadoras em 3 horários na sugestão (Frente de Loja) — Claude
- **O que mudou e por quê:** pedido do dono: na escala à mão da Frente de Loja, com “Por cargo”, a quantidade de operadoras é sempre dividida por 3 — abertura, intermediária (quem entra às 10h) e fechamento (60 → 20/20/20). Na planilha real as operadoras começam 06:50/07:40 (abertura), 10:00 (intermediária) e 13:40/15:40 (fechamento).
- **Onde no código:** bloco `/* ═════ V253 … ═════ */` (só com setor Frente de Loja e `modoCobertura='funcao'`): `window.v253Faixa(i,d)` (início do horário de domingo já escolhido, senão o de sempre: <10:00 abertura, 10:00–11:59 intermediária, ≥12:00 fechamento), `window.v253Metas(d)` (meta de cada cargo = `qtdFuncao`; operador(a) de caixa dividida em 3, sobra → abertura e depois fechamento; memo de 1,5 s porque a sugestão chama uma vez por candidato), `window.v253Falta(sel,d)` e `window.v253Resumo(d)`. No núcleo do V233: `falta` do `candidatosDoDia` soma `v253Falta` (quem diminui a falta entra primeiro) e o painel da sugestão mostra o resumo. Antes, no “Por cargo” à mão, a sugestão ignorava as quantidades de cada cargo (`coberturaOperacional` devolve ok no modo função).
- **Teste:** V253 em `testes/rodar.js` (9 operadoras, 6 com horário das 10h nos dados fictícios → 3/3/3). Real: 60 → 20/20/20 em 0,3 s.

### 2026-10-13 — Setores V252 — triângulo para fechar listas + liderança em dupla — Claude
- **O que mudou e por quê:** o dono pediu “∆” (triângulo de abrir/fechar) nos cartões de domingo da escala à mão e em todos os cartões com listas grandes; e que a liderança escolhida no 1º domingo já vá para o 2º (dupla), ou que o app diga por que não pode.
- **Onde no código:** bloco `/* ═════ V252 … ═════ */` + `<style id="v252-triangulo">`. `window.v252Rec` (localStorage `escalaSetores.v252Recolhidos`, chave `setor|mês|ano|tipo|id`), `.v252-seta` no cabeçalho de `.dom-card` (`.dom-head`, ao lado do título), os títulos de função dentro do domingo (`.v226-fn` do V226: seta por CSS `::before` + `data-v252-rec`, porque o V222 reescreve o `textContent` do título; linhas do grupo pela faixa de `order` g*10000) e `.feriado-box` (o `h3` ganha um `div.v252-cab` em volta); fechado = classe `.v252-rec` e o CSS esconde o resto (**o DOM não muda**). Grupos de função: no bloco V251 (linhas com `.v252-oculto`), agora também em `#historicoLista` (Mês passado). `window.v252Barra` = “Abrir todos / Fechar todos”. Liderança: escuta (captura) `.v208-op`, Enter na busca, `.lider-unica`/`.lider-select`; o embrulho de `renderLiderancaDomingo` chama `window.v252Copiar(d,i)` para quem entrou (respeita modo uma/encsub/várias/turno, 3 domingos seguidos com o Mês passado, balanço) e mostra `.v252-lid-msg` + aviso. O V186 (Gerar) continua com a seta dele.
- **Teste:** V252 em `testes/rodar.js` (fechar/abrir/lembrar o domingo, fechar grupo, dupla e motivo do 3º seguido).

### 2026-10-13 — Setores V251 — equipe separada por função (+ folga certa no Editar equipe) — Claude
- **O que mudou e por quê:** print do dono (Açougue, passo Equipe): pediu a equipe separada pelas funções, em grupos, e o mesmo no Editar equipe.
- **Onde no código:** bloco `/* ═════ V251 — EQUIPE SEPARADA POR FUNÇÃO ═════ */` + `<style id="v251-por-funcao">`. **A ordem no DOM não muda** (o `equipe[]`, os índices e a ordem que o editor salva continuam iguais): cada linha ganha CSS `order` do grupo e um título `.v251-cab` (`grid-column:1/-1`) é inserido. Observer em `#equipeLista` e `#equipeEditorRows` (só `childList`); troca de `.ed-cargo` reagrupa. Lideranças (`classificacaoLideranca`) primeiro, depois ordem alfabética; sem cargo vai para o fim (“SEM FUNÇÃO”). `window.v251Agrupar()`.
- **Defeito achado junto (desde a V231, ChatGPT):** o embrulho de `renderEditorRows` do empréstimo passava `{...f}` sem `folga`/`pendente` → `editorFolga(undefined)` = Terça para todos; salvar o editor trocava a folga de todo mundo. Agora o embrulho passa `folga`, `pendente` e `aptoDomingo` como o original.
- **Teste:** V251 em `testes/rodar.js` (títulos = funções, soma = equipe, ordem guardada igual, lideranças primeiro) e, no teste da data de admissão, “o editor mostra a folga certa e salvar sem mexer não troca nenhuma folga” (nos dois apps).

### 2026-10-13 — Setores V250 — folga da liderança respeita o 6×1 — Claude
- **O que mudou e por quê:** print do dono (liderança do domingo 01/11/2026, folga fixa TER): antes qua 28/10 e depois qui 05/11 (e outra com qui 29/10 → sáb 07/11) eram aceitos, mas deixam a pessoa 7+ dias seguidos trabalhando. O app não via porque a folga fixa da terça continuava valendo junto com a DSR escolhida (a DSR era somada, não trocada).
- **Regra nova (confirme com o dono se mudar):** a DSR da liderança (`liderancaManualDomingo[d].dsr[i].ant|pos`) **substitui** a folga fixa da mesma semana (ant = seg–sáb antes do domingo; pos = seg–sáb depois), igual à antecipação manual dos funcionários (`antecipacoesFolgaManual`). Sem escolha, a folga fixa continua.
- **Onde no código:** bloco `/* ═════ V250 … ═════ */`: embrulho de `folgaFixaAtivaNaData` (`window.v250Substitui`), `htmlDsrLider` reescrita (opções `disabled` com “✖ 7 dias seguidos”, aviso `.v250-aviso`), `window.v250Sequencia(i,d,lado,valor)` = maior sequência de dias trabalhados que passa pelas semanas do domingo, com a escolha testada aplicada por um instante. Feriado sem decisão (`trabalhoFeriado[d]` vazio) conta como trabalhado.
- **Teste:** V250 em `testes/rodar.js` (caso do print). Também: o teste V247 da auditoria 6×1 força 3 pessoas com folga no domingo (antes às vezes ficava com 0 avisos e falhava no GitHub).

### 2026-10-13 — Setores V249 — desfazer folga no domingo na escala à mão — Claude
- **O que mudou e por quê:** print do dono (Mercearia, escala à mão): escolheu por engano a folga fixa no domingo para uma pessoa e ela ficou apagada (“FOLGA FIXA NO DOMINGO”, checkbox `disabled`) sem jeito de desfazer ali — a caixa de folga do V223/V225 (`select[data-v225-fixa]`) só aparece em quem está **marcado** no domingo, e quem tem folga no domingo não pode ser marcado.
- **Onde no código:** bloco `/* ═════ V249 — DESFAZER FOLGA NO DOMINGO NA ESCALA À MÃO ═════ */` + `<style id="v249-desfazer-dom">`. Um MutationObserver em `#selecaoDomingosManual`/`#selecaoDomingosMista` põe `.v249-dom` (lista Segunda…Sábado/“a definir”) dentro de `.dom-func-main` das linhas `disabled` de pessoa ativa, não aprendiz, não liderança e com `folgaFixa===0`. Trocar chama `window.v225DefinirFolga(i,v)`; “a definir” antes tira o registro `v222DomManual` e põe `folgaFixa=2` (o mesmo que o V221 `normalizar` faz). A linha com a caixa fica com opacidade normal (`.v249-tem`).
- **Como foi testado:** teste V249 em `testes/rodar.js` (pessoa com folga no domingo fica apagada e com a lista; trocar para quarta → `folgaFixa 3`, linha volta a poder ser marcada, caixa some, registro V222 apagado; “a definir” → pendente). Suítes verdes.

### 2026-10-13 — Setores V248 — folga da liderança também em feriado — Claude
- **O que mudou e por quê:** print do dono (escala à mão, liderança do domingo 01/11/2026, folga fixa TER): escolheu a folga antes na segunda 26/10 e a depois devia ser a segunda 02/11, que não aparecia. `opcoesDsrLider` pulava feriados (02/11 = Finados). Para os outros funcionários a folga da semana (`dataDescansoPosterior`) nunca pulou feriado — a liderança agora segue a mesma regra.
- **Onde no código:** `opcoesDsrLider` (sem o `continue` do feriado), rótulo “· feriado” no `<option>` de `htmlDsrLider`, e o bloco `/* ═════ V248 … ═════ */`: embrulho de `aplicarFolgasFixasNosFeriados` tira de `trabalhoFeriado[d]` quem tem a folga da liderança (`liderancaManualDomingo[*].dsr[i].ant|pos`) naquele feriado (`window.v248DsrLiderNaData`). Sem isso, `statusDiaSet` mostraria o feriado trabalhado e a folga se perderia.
- **Como foi testado:** teste V248 em `testes/rodar.js` (02/11 na lista; quem folga no feriado sai de `trabalhoFeriado`); reprodução com dados fictícios (escolher seg 26/10 e seg 02/11 · feriado fica gravado). Suítes verdes.

### 2026-10-13 — Setores V247 — mais rápido em setores grandes — Claude
- **O que mudou e por quê:** o dono disse que o app travava muito e mandou a planilha real (412 pessoas; Frente de Loja = 168). A planilha ficou só na pasta temporária da conversa. Medição no celular simulado (CPU 4× mais lenta), etapa por etapa, com o Profiler do Chrome. Achados: no Gerar, 7,4 milhões de `folgaFixaAtivaNaData`, 8,9 milhões de `normalizeStr`, 1 milhão de `chaveFuncaoDistribuicao`, 913 mil `historicoManual`, 60 mil `feriados` (Páscoa recalculada); `candidatoPodeReceberDSRPorTurno` sempre dava true mas varria a equipe 2× por chamada; `planoTransicao` refeito por candidato; a prévia de folgas de feriado (168 × 35 células) redesenhada várias vezes por Gerar, inclusive escondida; rotinas de fundo (troca toque→clique, glossário, cartões recolhíveis) varrendo a tela inteira a cada 1–1,5 s e salvamento automático montando o histórico inteiro a cada 2 s.
- **Onde no código:** bloco `/* ═════ V247 — MAIS RÁPIDO EM SETORES GRANDES ═════ */` (memo de `domingosDoMes`/`feriados`/`chaveFuncaoDistribuicao`, índice em `statusHistoricoPorFuncionario` e `idxPessoaPrevista` durante “lote”, prévia adiada, `v247DomMudou`) + trechos no núcleo marcados `// V247` (`planoTransicao` com cache por domingo, `unidadeDoFuncionario` com Map, `__v247DiaSemana`, `auditarProtecao6x1Simulada` reescrita com o calendário pronto, `candidatoPodeReceberDSRPorTurno`, intervalos condicionados, salvamento 8 s) + `<style id="v247-desempenho">`.
- **Como foi testado:** comparação V246 × V247 com a planilha real em Frente de Loja, Mercearia, Depósito e Açougue, 3 meses cada (domingos, feriados, DSR, compensatórias, grade dia a dia, aviso e sugestões): **idênticos**. Testes novos em `testes/rodar.js` (gate V247): memo = conta original (72 meses), chave do cargo e “pode receber folga” = regra antiga, auditoria 6×1 = conta antiga (com avisos forçados), rotina de fundo não repete sem mudança na tela. Suítes rápida e completa verdes.
- **Antes → depois (tempo travado, celular simulado, Frente de Loja real):** parado 2,7 s → 0,3 s a cada 10 s; Feriados 4,0 → 1,6 s; Domingos 1,0 → 0,5 s; Gerar 19,7 → 12,0 s (maior trava 17,0 → 7,8 s); trocar o mês 2,0 → 1,2 s; marcar à mão 4,8 → 3,1 s; sugestões 7,6 → 3,3 s. Encarregados medido (32 pessoas): leve, sem mudança.
- **Para continuar:** o que sobra pesado está na seção 6 (previsão do mês seguinte refaz um Gerar inteiro; reações a cada toque na escala à mão espalhadas em várias camadas).

### 2026-10-13 — Documentação — manuais com o quadro de balanço — Claude
- **O que mudou e por quê:** pendência do PR #44 (combinada na revisão do ChatGPT). Manual da Escala de Setores: versão V246 e parágrafo “📦 Datas de balanço” + print do quadro, logo depois do parágrafo das Configurações. Manual do Encarregado: o item “Datas de balanço” (Mês e opções) explica o quadro e ganhou o print. Prints com dados fictícios (celular 390×844, escala 2).
- **Como foi testado:** `testes/rodar.js` (os apps não mudaram).

### 2026-10-13 — Setores V246 + Encarregados V175 — datas de balanço sem arquivo de texto — Claude
- **O que mudou e por quê:** pedido do dono — os balanços são em janeiro, março, junho e setembro; em vez do arquivo .txt, ele quer escolher as datas no app, que guarda e coloca no histórico JSON. Novo quadro “📦 Domingos de balanço de <ano>” (Setores: ⚙️ Configurações; Encarregados: 📅 Mês e opções → Mais opções) com 4 listas que só têm os domingos do mês, mais “Sem balanço”. Guardado na hora no aparelho e em `datasBalanco` (que já ia para `planejamento.datasBalanco` no histórico). Ao abrir um histórico, as datas dele entram no aparelho; o “sem balanço” escolhido no aparelho vale mais. Datas antigas de outros meses aparecem em “Também guardado” com 🗑️.
- **Onde no código:** bloco `/* ═════ V246|V175 — DATAS DE BALANÇO SEM ARQUIVO DE TEXTO ═════ */` + `<style id="v246-balancos">`/`v175-balancos` (código igual nos dois apps; no Setores, depois de mudar, chama `sincronizarFlagBalancoAutomatico(true); atualizarModoGeracao();`). Funções: `ler`, `gravar`, `unir` (aparelho vence), `sync` (a cada 1,5 s), `escolher`, `render`. Exposto em `window.v246Balancos` / `window.v175Balancos`.
- **Revisão do ChatGPT (comentário no PR #44) e ajustes:** (1) o .txt antigo ainda abre pelo “Tem o arquivo antigo de balanços?” do quadro — as datas do arquivo valem mais que as do aparelho (`doArquivo`); (2) o teste passou a usar o fluxo real e **achou um defeito**: abrir o histórico (`#arquivoProjetoJSON`) não lia `planejamento.datasBalanco` (o app só usa o arquivo para o mês passado e a equipe). Conserto: o bloco lê o próprio arquivo (escuta `change` do `#arquivoProjetoJSON` na captura) e junta as datas (`doHistorico`, o aparelho vale mais).
- **Como foi testado:** `testes/rodar.js` → `testarBalancos`, nos dois apps: quadro com 4 meses e .txt fora da tela; .txt antigo entra (setembro) e outubro aparece em “Também guardado”; escolher/“Sem balanço”; gera março, **guarda o histórico de verdade** e confere `planejamento.datasBalanco`; abre o arquivo num **contexto novo** (aparelho novo) → datas no quadro e no aparelho, e continuam depois de recarregar; num aparelho com março “Sem balanço”, o arquivo não desfaz. Suíte rápida e completa verdes. Print no celular (390×844) conferido.
- **Para continuar (responsável: Claude, logo depois do merge):** atualizar os manuais (Setores: ⚙️ Configurações; Encarregados: 📅 Mês e opções → Mais opções) com o print novo — dados fictícios.

### 2026-10-13 — Setores V245 + Encarregados V174 — consertos da investigação de erros — Claude
- **O que mudou e por quê:** o dono pediu uma investigação minuciosa de erros. Além da suíte (`--completo`), o Claude escreveu conferências próprias (fora do repositório) que geram meses seguidos com os dados fictícios e conferem a grade dia a dia (`statusDiaSet`/`statusDiaEnc`): 6×1 atravessando a virada do mês, DSR de quem trabalha domingo, afastado/aprendiz, feriado com folga fixa, folga de feriado (prazo, domingo, cair em DSR/folga fixa/outro feriado), com e sem domingo de balanço. Achados e consertos:
  1. **Encarregados — virada do mês (grave):** a folga da semana de depois do último domingo do mês passado sumia ao gerar o mês novo → até 10 dias seguidos de trabalho, sem aviso (11 casos em 24 meses). A conferência de 6×1 também tratava o domingo do mês passado como folga (a V229 só tinha consertado no Setores). Conserto: bloco V174 (`dsrDoMesPassado`, `domingoForaDoMes`, embrulho de `ehDescansoAssociado`) e a linha do 6×1 em `validarEscala`.
  2. **Encarregados — mês com balanço:** `gerarDomingosAncorados` decide os domingos fora de ordem; `podeDomingo` lê `trabalhoDomingo` (vazio durante a busca) e `todosNormaisRespeitamTresConsecutivos` não olhava o mês passado → 3 domingos seguidos (ex.: 25/01, 01/02, 08/02/2026). Conserto: embrulho de `todosNormaisRespeitamTresConsecutivos` com o histórico (balanço continua exceção).
  3. **Setores — folga de feriado no dia da folga fixa:** `candidatosFolgaFeriado` evitava o DSR mas não a folga fixa; no mês com balanço (DSR do balanço fora do dia fixo) a folga caía no dia fixo e a pessoa perdia a folga do feriado. Conserto: `if(temFolgaNormalNoDia(i,dt))continue;`.
  4. **Os dois — aviso falso de 3 domingos seguidos em mês com balanço:** `conformidadeMesSet`/`conformidadeMes` tiravam o balanço da lista e juntavam domingos não seguidos. Conserto: o balanço fica no lugar como exceção.
- **Testes novos (`testes/rodar.js`, gate V245/V174):** folga de feriado nunca na folga fixa; resumo do mês com balanço no meio (sem aviso falso, e 3 seguidos de verdade continua acusado); folga da virada do mês aparece (e não aparece para quem não trabalhou); a busca do mês com balanço barra último domingo + 1º + 2º.
- **Como foi testado:** suíte rápida e completa; conferências próprias depois do conserto: Encarregados 24 meses (prazo 20) e 12 meses com balanço (prazo 30), Setores Frente de Loja e CPD 12 meses com balanço — 0 problemas, 0 erro de JavaScript, e sem alarme falso de 6×1.
- **Para continuar:** ver pendências novas na seção 6 (balanços seguidos a 2 semanas; transformar as conferências dia a dia em teste fixo).

### 2026-10-12 — Documentação — regra de ouro com 16 itens (ideias da Taste Skill) — Claude
- **O que mudou e por quê:** o dono mostrou vídeos com ferramentas para o Claude e pediu para ficar só com o que o projeto precisa. Da *Taste Skill* (github.com/Leonxlnx/taste-skill, MIT) foram adaptados 6 itens para a lista da seção 4.1 do `AGENTS.md` (itens 11–16): um nome só para cada ação, contraste forte, cores fixas, números alinhados (`tabular-nums`), nada pula no celular (`100dvh`) e conferir antes de mexer. O resto da skill **não** serve (é para sites de propaganda; proíbe emoji em botão, pede React/Tailwind e fontes da internet) — **não instale a skill inteira**. Também avaliadas e descartadas: OmniRoute (manda o trabalho para robôs desconhecidos e mais fracos; o reserva do projeto é o ChatGPT), Claude Mem e Task Observer (o PASSAGEM e o `INICIO_NOVA_CONVERSA.txt` já fazem isso para os dois assistentes), Headroom, Awesome Design e Image to Code. Playwright já é usado nos testes.
- **Onde:** `AGENTS.md` seção 4.1; `docs/INICIO_NOVA_CONVERSA.txt` itens 1 e 13.
- **Como foi testado:** `testes/rodar.js` (os apps não mudaram).
- **Para continuar:** usar a lista de 16 itens na revisão da escala à mão (pendência da seção 6).

### 2026-10-12 — Documentação — arquivo de continuidade para conversas novas — Claude
- **O que mudou e por quê:** o dono pediu todas as regras de continuidade num arquivo de texto, para começar uma conversa nova (Claude ou ChatGPT) sem perder nada. Criado `docs/INICIO_NOVA_CONVERSA.txt` (mensagem para colar, jeito de falar com o dono, estado atual, rotina, como fazer versão, testes, Git/PR/assinatura, manuais, privacidade, regras de negócio, mapa rápido, armadilhas e pendências). `AGENTS.md`: regra da liderança atualizada (modo Por turno e CPD) e passos na ordem atual; `CLAUDE.md` e `README.md` apontam para o arquivo novo.
- **Ajuste na revisão (pedido do dono):** as regras mandavam reconhecer o PR do Claude pelo branch `ccr-…`, mas o branch do Claude muda de conversa para conversa (ex.: `claude/…`). Agora `AGENTS.md`, `docs/CHATGPT_COPILOTO.md` e o arquivo novo mandam reconhecer pelo **título** (`[Claude]` / `[ChatGPT]`) — assim o ChatGPT não deixa de ver um PR do Claude e não mexe no mesmo app ao mesmo tempo.
- **Onde:** `docs/INICIO_NOVA_CONVERSA.txt` (manter atualizado no mesmo PR de cada mudança, como o PASSAGEM).
- **Como foi testado:** `testes/rodar.js` (nada mudou nos apps).
- **Para continuar:** pendências no item 13 do arquivo novo e na seção 6 daqui.

### 2026-10-12 — Setores V244 — alerta de folgas por horário enxuto — Claude
- **O que mudou e por quê:** revisão da V243 do ChatGPT (PR #39). Numa escala gerada com os dados fictícios da Frente de Loja (50 pessoas) o cartão mostrava 61 avisos e tinha ~10 mil px de altura — no feriado quase todos folgam, e 2 pessoas de folga num horário de 20 também viravam aviso. O dono aprovou os ajustes: tirar a folga no feriado da conta, avisar só quando mais da metade do horário folga (inclui ninguém trabalhando) e mostrar um resumo curto, depois dos números do mês, com os detalhes fechados.
- **Onde no código:** no próprio bloco `/* ═════ V243 … ═════ */` (V244 mexeu nele): `nomesStatus` sem `ffol`; `auditar` conta o total de pessoas ativas por horário (`total`) e só devolve o grupo quando `k>=2 && k*2>n` (com `total` e `ficam`); `desenhar` monta um `.pm-card` com `<details class="v244-det">` e o coloca logo depois do 1º `.pm-card` (números do mês).
- **Como foi testado:** `testarFolgasHorarioEnxuto` (posição do cartão, feriado fora, cartão curto na escala normal, 2 de 5 não avisa e 3 de 5 avisa dizendo que ficam 2) + o teste da V243 do ChatGPT continua passando. Suítes rápida e completa.
- **Para continuar:** o Manual da Escala de Setores ganhou o cartão “Folgas por horário” no passo Gerar.

### 2026-10-12 — Escala de Setores V243 — alerta de folgas no mesmo horário — ChatGPT
- **O que mudou e por quê:** após o relato da usuária testadora, o resumo do mês passa a listar datas de segunda a sábado com duas ou mais pessoas ativas, de horário de trabalho idêntico, de folga na mesma data. O aviso mostra data, setor, horário, quantidade, nomes e motivo da folga.
- **Onde no código:** camada final `/* ═════ V243 — ALERTA INFORMATIVO DE FOLGAS NO MESMO HORÁRIO ═════ */`; `window.v243FolgasHorario.auditar` agrupa as folgas vistas por `statusDiaSet` e horário normalizado; `window.renderPainelMes` é embrulhada para inserir o cartão sem alterar a auditoria nem a escala. Não cria dado persistente.
- **Como foi testado:** teste novo `testarFolgasMesmoHorario` em `testes/rodar.js`: dois horários diferentes no mesmo dia, terceira pessoa do mesmo horário, redução para uma pessoa e preservação das folgas. A suíte automática do GitHub será conferida na PR; resultado pendente nesta passagem.
- **Para continuar:** revisar visualmente o cartão no celular e confirmar os Checks da PR. O alerta cobre folgas fixas, DSR, compensatórias e folgas em feriado de segunda a sábado; domingos ficam fora porque têm escala própria. Atualizar o Manual da Escala de Setores (hoje V242) após a revisão. — ChatGPT

Modelo de entrada:
```
### AAAA-MM-DD — <App Vnnn ou "Documentação"> — <título curto> — <Claude|ChatGPT>
- **O que mudou e por quê:** …
- **Onde no código:** bloco /* ═════ Vnnn ═════ */, funções …, chaves localStorage …, campos do histórico …
- **Como foi testado:** npm test (resultado), check do GitHub, teste manual …
- **Para continuar:** o que ficou faltando, ideias, cuidados.
```

### 2026-10-12 — Setores V242 + Encarregados V173 — sem Equipe.txt na tela — Claude
- **O que mudou e por quê:** o dono percebeu que o “Guardar histórico do mês” já leva a equipe inteira (Setores: quadro da loja desde a V219; Encarregados: `equipe`), então o Equipe.txt virou repetição. Saíram da tela a caixa do Equipe.txt e o “Baixar Equipe.txt”; o passo Equipe ganhou “📂 Abrir histórico guardado” (e, nos Encarregados, “📥 Planilha do RH”, que abre `v134Fonte.abrirModal`). Textos de aviso sem citar o Equipe.txt.
- **Onde no código:** bloco `/* ═════ V242|V173 — SEM EQUIPE.TXT NA TELA ═════ */` (igual nos dois apps): botão `[data-v242hist]`; o `#arquivoProjetoJSON` passa a aceitar .txt/.csv e, num listener de captura, repassa o arquivo ao `#arquivoTxt` com `DataTransfer`.
- **Como foi testado:** `testarSemTxt` no `testes/rodar.js` (os dois apps): caixa e botão escondidos, o botão novo aparece, um Equipe.txt fictício abre pelo histórico, e (Encarregados) a “📥 Planilha do RH” abre a janela do local da planilha. Suítes rápida e completa.
- **Para continuar:** o APK antigo com `Android.lerEquipe/salvarEquipe` continua igual (não mexi). Manual da Escala de Setores atualizado para a V242 (passo 1 sem Equipe.txt e com a data de admissão; ③ com o modo “Por turno” e o “Se faltar, entra”; quadro do “Por cargo”; 4 prints novos com dados fictícios).

### 2026-10-12 — Setores V241 — liderança por turno (Frente de Loja, Mercearia, CPD) — Claude
- **O que mudou e por quê:** o dono contou os cenários reais. Frente de Loja: Encarregado (abertura) + Sub (fechamento), ou Sub + Sub. Mercearia: Enc + Enc, Líder + Enc, Enc + Sub. CPD: Enc + Preparador de dados, Sub + Preparador ou 2 Preparadores — sempre 1 na abertura e 1 no fechamento. Nenhum modo antigo cobria isso: o “1 Encarregado + 1 Sub” proíbe Sub + Sub, e o “Várias” não olha o turno.
- **Onde no código:** `liderTurno()` / `definirLiderTurno(on,ab,fe,comp)` / `turnoLider(i)` (localStorage `escalaSetores.liderTurno`, por setor); `liderVarias`, `qtdLiderVarias`, `modoLideranca` e `definirModoLideranca` sabem do modo; botão “Por turno” em `htmlModoLider`; `calcularSugestaoLideranca` com o ramo por turno; meta 🌅/🌙 + “Se faltar liderança no turno, entra:” em `renderLiderancaVarias`; aviso em `atualizarAvisoLideranca`; `p.config.liderTurno` no histórico. Bloco `/* ═════ V241 … ═════ */`: linhas ⭐ do “Por cargo” e o embrulho de `metasFuncaoUsuario`, que soma +1 do cargo escolhido (`comp`) no turno que ficou sem liderança (motor, auditoria e conferência usam essa função).
- **Como foi testado:** `testarLiderTurno` no `testes/rodar.js` — Frente de Loja (sugestão 1 + 1 por turno, sem 3 seguidos) e um CPD fictício novo (`testes/dados/setores_cpd_6.txt`): motor gerando com Enc + Sub, Enc + Preparador e 2 Preparadores, sempre 1 + 1.
- **Para continuar:** o “Se faltar, entra” só vale no modo de cobertura “Por cargo” (é ele que usa `metasFuncaoUsuario`). Manual da Escala de Setores: seção Domingos precisa do modo “Por turno”.

### 2026-10-12 — Setores V240 — “Por cargo” com as lideranças — Claude
- **O que mudou e por quê:** o dono explicou que, no “Por cargo”, a pessoa escolhe quantas lideranças trabalham e quantos de cada cargo operacional. Antes a quantidade de lideranças ficava só no ③ “Quem lidera” (botões Uma só / 1+1 / Várias e a meta), longe do quadro dos cargos, e o total dizia “+ liderança (definida pela gerência)”.
- **Onde no código:** bloco `/* ═════ V240 … ═════ */`: `v240LinhaLider()` (linha ⭐ Lideranças, chamada dentro de `renderConfigFuncao`) e `v240QtdLider()` (uma = 1, encsub = 2, várias = `qtdLiderVarias()`). O − / + usa `definirLiderVarias` / `definirLiderancaUnica` (o mesmo dado do ③). `renderLiderancaDomingo` foi embrulhada para redesenhar o quadro do “Por cargo”. Texto da opção e do `#coberturaResumo` (em `atualizarModoCobertura`); exemplo CPD com id `v240ExGrupos`, só no modo Grupos.
- **Como foi testado:** `testarPorCargo` no `testes/rodar.js`: a linha existe, o total conta as lideranças, 1 = “Uma só”, + vira “Várias”, e mudar a meta no ③ atualiza o quadro. Suítes rápida e completa.
- **Para continuar:** o motor ainda não usa esse número para escolher lideranças sozinho — os nomes vêm do ③ (à mão ou 🤖 Sugerir liderança, que usa a meta). O Manual da Escala de Setores (seção Domingos) precisa citar a linha ⭐ Lideranças.

### 2026-10-12 — Setores V239 + Encarregados V172 — data de admissão editável (dd/mm/aaaa) — Claude
- **O que mudou e por quê:** o dono não conseguia pôr a data de admissão no Editar equipe e pediu o formato dd/mm/aaaa nos dois apps. No Setores o campo era só leitura e mostrava `AAAA-MM-DD`; nos Encarregados o campo nem existia.
- **Onde no código:** funções globais `admissaoBR` / `admissaoISO` e a máscara do campo `.ed-admissao` (bloco no `</head>`, igual nos dois apps; estilo `.adm-erro`). Setores: `renderEditorRows` e o cartão da V45, `coletarEquipeEditor` (valida e leva `admissao`), o salvar (`existente.admissao`, pessoa nova) e `equipeTextoDosDados`. Encarregados: `renderEditorRows`, `upgradeEmployeeEditor`, `coletarEquipeEditor`. **Defeito antigo corrigido no Setores:** o snapshot `escalaSetores.v64.state` guardava a equipe sem admissão/ERP e a restauração montava só 9 colunas — agora guarda e remonta as 14 colunas.
- **Como foi testado:** `testarAdmissao` no `testes/rodar.js` (Setores ≥ V239, Encarregados ≥ V172): o campo aceita digitação, `05031998` vira `05/03/1998` e fica `1998-03-05`, reabrir mostra `05/03/1998`, `31/02/2015` é recusada e a data continua depois de recarregar a página. Suítes rápida e completa ✅.
- **Para continuar:** os manuais (Claude Docs) citam a data de admissão na seção Equipe.

### 2026-10-12 — Encarregados V171 — passos iguais aos do Setores — Claude
- **O que mudou e por quê:** o dono pediu os mesmos passos nos dois apps: Equipe → Mês passado → Domingos → Feriados → Gerar. O “Mês” dos Encarregados saiu da barra e virou **📅 Mês e opções** (o app já escolhe o mês seguinte sozinho; o resto é opcional), igual ao ⚙️ Configurações do Setores.
- **Onde no código:** botão do índice 1 com a classe `mes-step-oculto`; barra de baixo (Próximo/Voltar e o rótulo) pula o índice 1; aviso `#v171Mes` no topo do Mês passado; item “Mês e opções” no menu ⋮ (bloco `/* ═════ V171 … ═════ */`). Textos: “passo 2 (Mês)” → “📅 Mês e opções”; 3→2, 4→3, 5→4, 6→5.
- **Como foi testado:** `testes/rodar.js` confere a ordem nos dois apps e que “Próximo” vai da Equipe ao Mês passado e o “📅 Mês e opções” abre o mês e volta. Suítes rápida e completa ✅. Captura no celular.
- **Documentação:** o dono decidiu que os manuais (Claude Docs) passam a ser atualizados pelo Claude. O Manual do Encarregado foi reescrito para a V171 (prints novos de uma simulação de nov/2026 com dados fictícios), o Roteiro do Beta foi para a V171 (+2 cenários: domingos à mão e app no celular) e foi criado o Manual da Escala de Setores (V238). Links na seção 1.

### 2026-10-12 — Setores V238 — mês passado antes dos domingos — Claude
- **O que mudou e por quê:** o dono pediu a ordem “Equipe → Mês passado → Domingos → Feriados → Gerar” também no Setores (igual à V170 dos Encarregados): o mês passado decide quem pode trabalhar no 1º domingo, e a auditoria ao vivo da escala à mão usa esse dado.
- **Onde no código:** botões e painéis reordenados (índices: Mês passado 2, Domingos 3, Feriados 4); `ir:` de `destinoConformidade`; os dois `labels` da barra de baixo; `v45GotoStep` do “usar arquivo como mês passado” e do `v206IrParaManual`; atalho “Carregar mês passado” (`.step[data-step="2"]`); slides do passo a passo de 1 minuto; lista da Ajuda e “Por onde começar?”. Números nos textos: 2→3, 3→4, 4→2, fora do comentário de histórico.
- **Como foi testado:** `testes/rodar.js` acha o passo Domingos pelo painel (`coberturaCard`) e confere a ordem nova. Suítes rápida e completa ✅.
- **Junto (passagem):** o diário foi reordenado (mais novo primeiro) e o “Modelo de entrada” foi para o topo da seção 5 — achados da revisão de documentação de 12/10.

### 2026-10-12 — Encarregados V170 — mês passado antes dos domingos — Claude
- **O que mudou e por quê:** o dono pediu a ordem “Equipe – Mês – Mês passado – Domingo – Feriados – Gerar”. Faz sentido: quem trabalhou nos 2 últimos domingos do mês passado decide quem pode trabalhar no 1º domingo (3 domingos seguidos), então ele vem antes de montar os domingos.
- **Onde no código:** os botões do passo e os painéis foram reordenados; o índice interno é a posição (Mês passado 2, Domingos 3, Feriados 4, Gerar 5). Atualizados os `ir:` (Conformidade, “O que falta”, marcos do Início) e os `v80GotoStep` (busca do Mês passado, atalhos da escala à mão). Números nos textos: 3→4 (Domingos), 4→5 (Feriados), 5→3 (Mês passado), fora do comentário de histórico.
- **Como foi testado:** `testes/rodar.js` confere a ordem nova e acha o passo Domingos pelo painel (não pelo número). Suítes rápida e completa ✅.

### 2026-10-12 — Encarregados V169 — domingos antes dos feriados — Claude
- **O que mudou e por quê:** o dono pediu que “a escala de domingo venha antes do feriado” na versão Encarregados. Agora os passos são 1 Equipe · 2 Mês · **3 Domingos** · 4 Feriados · 5 Mês passado · 6 Gerar (a mesma ordem do Setores: Domingos antes de Feriados). O passo 3 tem o “① Quem monta os domingos?” e os cartões da escala à mão (antes no Gerar). No Automático, ele explica que o app monta ao gerar e, depois de gerar, lista quem trabalha em cada domingo. No Gerar fica um resumo com o atalho “Ver ou mudar no passo 3”.
- **Feriados depois dos domingos:** quem foi marcado à mão num domingo não pode ser escalado no feriado que cai na folga (DSR) desse domingo (embrulho de `bloqueioFolgaFeriado`) — antes isso só aparecia depois de gerar.
- **Onde no código:** botão do passo com `data-step="2"` agora aponta para `#domingosEtapa`; tirados os dois “pulos” do índice 2 (`gotoStep` e `updateBottomBar`); números dos passos nos textos trocados só fora do comentário de histórico (3→4, 4→5, 5→6). Camada V167 com linhas `// V169` (`resumoAuto`, `resumoGerar`, `bloqueioFolgaFeriado`).
- **Como foi testado:** `testes/rodar.js` — a escala à mão abre no passo 3; nova conferência da ordem dos passos e do bloqueio do feriado 15/11/2027 (segunda) para quem foi marcado à mão no domingo 14/11; o teste antigo só clica no passo “Grupos” se ele ainda existir. Suítes rápida e completa ✅. Capturas no computador e no celular.
- **APK (V237/V168):** o dono confirmou que salvar dentro do APK e no navegador está funcionando e testado.

### 2026-10-12 — Setores V237 + Encarregados V168 — salvar arquivos dentro do APK (ApkForja) — Claude
- **O que mudou e por quê:** o dono transformou o link em APK (ApkForja V41, modo site) e, ao guardar o histórico, o Android mostrou “Nenhum aplicativo para abrir: blob:https://jottacostta.github.io/…”, enquanto o app dizia “guardado na pasta Downloads”. Causa: o WebView não baixa `blob:`; o ApkForja só conserta isso injetando a ponte em HTML empacotado, não no modo site. Os apps agora usam a ponte direto (`Android.salvarArquivo`) quando ela existe; sem ponte num WebView, avisam em vermelho e o lembrete do histórico não fica verde. Vale para todos os downloads: histórico do mês, Excel, backup (Encarregados), Equipe.txt e relatório do ano (Setores).
- **O que o dono precisa fazer no ApkForja:** etapa Arquivos → 🌐 Site → marcar **“🔌 Permitir que o site use os recursos do Android”** (o site é dele) → gerar o APK de novo (mesmo pacote e mesma chave, para atualizar por cima sem perder os dados).
- **Onde no código:** bloco `/* ═════ V237 — SALVAR ARQUIVOS DENTRO DO APK … ═════ */` no fim do Setores e `V168` no Encarregados (mesmo código); gancho `window.V237Apk` / `window.V168Apk` = `{temPonte, ehWebView}`. Junto: os comentários `'+new+'` do Setores V236 viraram “V236”.
- **Como foi testado:** novo `testarApk` em `testes/rodar.js` (nos dois apps): com uma ponte simulada o arquivo chega inteiro (nome, tipo e conteúdo com acento) e não vira download do navegador; num WebView sem ponte aparece “NÃO foi salvo”; no navegador comum o download continua igual. Fora da suíte: botão real “Guardar histórico do mês” e Excel do Encarregados com e sem ponte (lembrete continua “falta guardar” sem ponte). Suítes rápida e completa ✅.
- **Para continuar:** se o dono gerar o APK como HTML empacotado (não site), a ponte do ApkForja também funciona — a camada usa a mesma função. Abrir arquivo (input file) dentro do WebView depende do `onShowFileChooser` do molde do ApkForja; não foi testado no aparelho.

### 2026-10-12 — Encarregados V167 — escala à mão nos domingos (mesmos critérios do Setores) — Claude
- **O que mudou e por quê:** o dono pediu “uma versão de escala manual para a versão encarregados seguindo os mesmos critérios da versão setores”. No passo 5 entrou “① Quem monta os domingos?” (🤖 Automático / ✋ À mão / 🤝 Misto, os mesmos cartões da V206 do Setores) e, no À mão/Misto, um cartão por domingo com o que o Setores tem na escala à mão:
  - busca por matrícula ou nome com Enter (V207); lista separada por função (V226); filtros Ordenar e Função por cartão (V222/V223); “Mostrar: Todos | Só os escalados” (V215); ↻ Copiar o domingo anterior, pulando o balanço e quem cairia no 3º domingo seguido (V213);
  - 💡 Sugestão do app com “Outra sugestão” (V233–V235) — aqui ela usa o **mesmo cálculo do automático** (`escolherDomingo` original), então a divisão dos domingos fica igual à do automático;
  - folga antes/depois do domingo e a folga fixa no próprio cartão (V223/V225); quantos domingos a pessoa já tem no mês (V217);
  - 🛡️ Conferência ao vivo com 🔴/🟡 e selo por domingo, e bloqueio na hora de marcar com o motivo (V227/V228);
  - afastados e férias escondidos da lista (V230); quem tem folga fixa no domingo aparece em cinza.
  - Específico dos Encarregados: as regras são as do motor (3 pessoas, 1 Enc + 1 Sub, setores diferentes, 3 domingos seguidos contando o mês passado e o balanço; folga do domingo caindo num feriado trabalhado); quando o domingo já tem 3 pessoas, o cartão mostra só as 3 (a lista de 30 nomes cinza não ajudava); 📌 no 1º domingo, “Usar estas pessoas” coloca quem o app já tinha previsto no mês passado (as folgas antes desse domingo já foram avisadas).
- **O que ficou de fora de propósito:** a janela “☑️ Escolher na lista” do Setores (lá são até 120 pessoas; aqui o próprio cartão já mostra as ~30); escolha do horário de domingo (os Encarregados não têm horário de domingo no app); 6×1 na conferência (com a folga antes e depois de cada domingo trabalhado não dá para passar de 6 dias — conferido no código; `validarEscala` continua conferindo depois de gerar).
- **Onde no código:** veja o mapa técnico (seção 3, “Escala à mão (V167)”). Corrigido junto: dois comentários da V166 tinham saído com o texto do script (`'+new+'`) no lugar de “V166” (no Setores V236 também — pendência na seção 6).
- **Como foi testado:**
  - `testes/rodar.js`: novo `testarEncManual` (roda da V167 em diante): cartões, Gerar bloqueado com domingo vazio, pessoa do mesmo setor recusada (na tela e direto), busca por matrícula + Enter, 3 meses seguidos montados só pela 💡 sugestão (um com domingo de balanço) e gerados iguais ao que foi marcado, 📌 previsão, ↻ copiar sem 3º domingo seguido, folga “Domingo” no cartão, 🤝 Misto, memória depois de recarregar e campo `escalaMao` no histórico. O verificador independente dos Encarregados virou a função `verificarEnc` (o mesmo do automático).
  - suítes rápida e completa ✅;
  - equipe real (local): 12 meses (nov/2026 → out/2027), 53 domingos só pela sugestão, 0 regras quebradas, todos os meses “pronta”, e a mesma quantidade de domingos por pessoa do automático; cálculo da sugestão 10–45 ms por domingo.
- **Para continuar:** ideias na seção 6.

### 2026-10-12 — Setores V236 + Encarregados V166 — ícones coloridos iguais em qualquer aparelho — Claude
- **O que mudou e por quê:** o dono pediu “ícones bonitos”. Primeiro foram testados desenhos em linha e depois desenhos “cheios em dois tons”. Vendo uma captura, **o dono escolheu o estilo colorido do Noto Emoji** (o das figuras do Google), dentro de um quadrado azul-claro nos cartões dos setores.
  - Como cada aparelho desenha emoji de um jeito (Windows, iPhone, Android), as figuras do Noto foram **embutidas no próprio arquivo**: WebP 72 px em base64, ~150 KB no Setores e ~100 KB no Encarregados.
  - Ficam iguais em qualquer aparelho e funcionam sem internet.
  - Licença: Apache 2.0 (© Google), com o crédito no comentário do bloco.
- **Onde no código:**
  - bloco `/* ═════ V236 — ÍCONES COLORIDOS … ═════ */` (V166 no Encarregados) e CSS `#V236-icones` / `#V166-icones`;
  - uma camada troca o emoji por `<img class="gb-ic">` sem mexer nas palavras e vigia os redesenhos (`MutationObserver`);
  - a camada antiga de ícones em linha (V205, botões e menu) continua, mas deixou de mexer nos cartões dos setores (`.home-card`).
- **Ficaram como emoji de propósito:**
  - as etiquetas que o app compara pelo texto (`.v217-tag`, `.v217-alerta`, `.v222-t`, `.v226-fn`, `.v227-st`);
  - a lista de nomes de cada domingo (`.dom-funcs`, milhares de linhas, para não pesar);
  - campos e listas de opção.
- **Junto (Setores):** “Aceitar” as sugestões reaproveita a auditoria anterior: uma conferência por pessoa, não duas.
- **Depois (pedido do dono: “ícones coloridos com desenhos vivos” e “logo do Guanabara completo”):**
  - a camada antiga de ícones em linha (V205, função `iconizar`) foi **desligada** (`return;` no começo). Agora botões, menu ⋮ e barra do topo usam as figuras coloridas;
  - o `MAPA` passou a cobrir **todos** os emojis dos apps (100 figuras; apelidos: ↻/↺ → 🔄, ✚ → ➕, ★ → ⭐). Setas de texto (→ ← ↓) e marcas pequenas (✓ ✕) ficam como texto;
  - **logo:** a imagem embutida (`img.brand-logo`, 420×214) tinha a ponta de baixo do triângulo amarelo cortada desde a V150. Não havia o original no repositório. A ponta foi **reconstruída** (as duas bordas prolongadas até se encontrarem, com o mesmo amarelo e o mesmo chanfro 3D), e a imagem nova tem 420×276. CSS: `.top-header .brand-logo` e `.home-top .v202-logo` um pouco mais altos. **Se o dono mandar o arquivo original do logo, troque a imagem pelo original.**
- **Como foi testado:**
  - teste novo em `testes/rodar.js` nos dois apps (figuras presentes e nenhuma quebrada);
  - suítes rápida e completa ✅;
  - capturas de tela no computador e no celular;
  - planilha real (local): tempo de sugerir/aceitar na Frente de Loja igual ou melhor que na V235.
- **Teste:** `testes/rodar.js` também confere o logo completo (altura/largura > 0,6).
- **Para trocar/acrescentar figura:** as figuras vêm de `googlefonts/noto-emoji`, pasta `2D/png/72/emoji_uXXXX.png`, convertidas para WebP (qualidade 88). Com isso, monte o `IMG`/`MAPA`.

### 2026-10-12 — Documentação — regra de ouro de UX/UI — Claude
- **O que mudou e por quê:** o dono pediu que o app seja fácil de entender **como se fosse usado por uma criança de 10 anos aprendendo informática**. Isso virou regra para os dois assistentes: a seção **4.1 do `AGENTS.md`**, um checklist de 10 itens para conferir antes de todo PR que mexe em tela. Está repetida no `CLAUDE.md` e no texto de colar do ChatGPT.
- **Para continuar:** ao mexer numa tela, passe o checklist. A pendência de revisar as telas atuais está na seção 6.

### 2026-10-12 — Setores V235 — simulação de estresse das sugestões: horário, composição e 2 defeitos antigos da escala à mão — Claude
- **O que mudou e por quê:** o dono pediu uma simulação de estresse das sugestões da escala à mão. Com a planilha real (local), cada domingo foi preenchido só por sugestão, 3 meses seguidos, em todos os setores. Achados:
  - (1) **quem entrava pela sugestão ficava SEM horário de domingo** e o “Gerar” bloqueava. O teste da V233/V234 só olhava regra 🔴, e “sem horário” é 🟡. Corrigido: `horarioPadraoSugestao(d,i)` dá o horário oficial mais perto do habitual, no turno (regra da V209);
  - (2) **no Açougue a sugestão ignorava a composição** (açougueiros e balconistas por turno). Corrigido: em `candidatosDoDia`, quem completa o que falta (`coberturaOperacional`) entra primeiro;
  - (3) **defeito antigo — Açougue 13 × 11:** a escala à mão pedia `alvoCoberturaAtual()` = 13, mas `coberturaOperacionalAçougue` exige exatamente 11, e o motor também usa 11 (regra V102: “11 operacionais + 1 liderança”). Nenhuma escala à mão do Açougue passava. Corrigido: `alvoCoberturaAtual()` devolve 11 no Açougue (modo “metade”);
  - (4) **defeito antigo — “Gerar” da escala à mão:** comparava a escala com `alvosPorDomingo` (alvo variável do motor, ex.: 19 num domingo e 16 noutro) e bloqueava escalas certas com “18 de 19 pessoas” (Depósito, Tesouraria, Padaria). Corrigido: na escala à mão não se compara mais com o alvo do motor, porque a quantidade do cartão já foi conferida em `auditarSelecaoAntesDaGeracao`.
- **Casos difíceis (todos ✅):** marcados à mão continuam; tirar 2 e pedir de novo enche só as 2 vagas; lista desatualizada; duplo clique em Aceitar; modo Misto; setor de 4 pessoas.
- **Onde no código:**
  - bloco V233 com linhas `// V235` (`horarioPadraoSugestao`, `candidatosDoDia`, aceite);
  - `alvoCoberturaAtual()` (Açougue = 11);
  - no motor, a linha `if(esc.length<alvoDia && … modoGeracaoAtual!=='manual')`.
- **Testes novos:**
  - “quem entra pela sugestão já vem com horário de domingo válido”;
  - “mês inteiro preenchido só com sugestões e o Gerar aceita”.

  Os dois **falham na V234** (conferido) e passam na V235.
- **Simulação (planilha real, local):**
  - 14 setores × 3 meses (nov/2026 → jan/2027), 196 domingos preenchidos só por sugestão, 392 cliques, 0 erros de JavaScript;
  - nenhuma regra quebrada, nenhum nome repetido, nenhum não operacional, nenhum 3º domingo seguido (conferência independente, contando o mês passado);
  - virada do mês OK: o mês seguinte herda quem trabalhou o último domingo;
  - depois das correções, Açougue, Depósito, Tesouraria, Padaria e Mercearia: “validada e gerada” nos 3 meses;
  - Manutenção e ADM Geral continuam bloqueados por falta de gente apta (aviso legítimo, já conhecido).
- **Para continuar:** veja a pendência de velocidade (seção 6).

### 2026-10-12 — Setores V234 — sugestões da escala à mão: escolha entre 3 PRs e melhorias — Claude (V233 do ChatGPT, PR #31)
- **O que mudou e por quê:** o ChatGPT abriu três PRs com a mesma V233 (“💡 Sugestão de funcionários” em cada domingo da escala à mão): #29, #30 e #31. Os três tinham o teste do GitHub verde. O dono pediu limpeza e melhoria das ideias. Teste com a planilha real (loja recém-importada e com folgas definidas, Frente de Loja e Açougue):
  - **#29:** 0 sugeridos no Açougue e com folga “a definir”;
  - **#30:** 0 sugeridos em tudo;
  - **#31:** 77/77 e 13/13, sem regra quebrada.

  A #31 entrou neste PR (commits do ChatGPT preservados) e as três foram fechadas.
- **Por que #29/#30 falhavam:** comparavam o TEXTO dos avisos antes/depois. O aviso de cobertura do Açougue muda a cada pessoa (“0/3” → “1/3”) e virava “regra nova quebrada”. A #29 também pulava quem tem folga “a definir” (toda a loja logo após importar o ERP).
- **V234 (melhorias na #31):**
  - (1) só barra **regra quebrada (🔴) que cite a pessoa**, com a mesma classificação da auditoria ao vivo (`window.v227Pendente`, novo, exposto no bloco V227). Avisos 🟡 não barram. O aviso de 6×1, que não traz a data do domingo, agora barra. Nomes parecidos não se confundem (`cita`);
  - (2) mais rápida: a auditoria “antes” é feita uma vez por domingo e a conferência para em vagas + até 10 reservas (Frente de Loja ~3 s → ~1 s);
  - (3) no empate, quem tem folga fixa definida vem antes; “folga fixa a definir” aparece no candidato.
- **Onde no código:** bloco `/* ═════ V233 — sugestões de funcionários… ═════ */` com linhas `// V234` (`auditoriaCandidato`, `candidatosDoDia`, `renderSugestoes`, `window.v234Sugestoes`). No bloco V227: `window.v227Pendente`.
- **Testes:**
  - o teste da V233 aceitava “nenhum candidato” (por isso #29/#30 passavam) e agora exige candidatos;
  - novo: auditoria sem regra quebrada depois de aceitar;
  - novo: cobertura por função incompleta (simulada) não barra as sugestões.
- **Limpeza junto:** PRs #29/#30/#31 fechados; branches antigos do ChatGPT listados na seção 1 (não deu para apagar daqui); Node 22 no workflow; `testes/screenshots/` no `.gitignore` (a imagem fica como anexo da execução no GitHub).
- **Como foi testado:** suíte rápida e completa ✅; planilha real (local): Frente de Loja 77/77 e Açougue 13/13 em 3 domingos, 0 regras quebradas, 0 erros.
- **Para continuar:** veja a pendência de velocidade das sugestões (seção 6).

### 2026-10-11 — Setores V233 — sugestões na escala manual — ChatGPT
- **Objetivo:** reduzir o trabalho do gestor sugerindo funcionários por domingo, mantendo a decisão humana e a auditoria existente.
- **O que mudou:** adiciona um painel a cada cartão no modo Manual/Mista; gera candidatos ativos, aptos, não líderes, não escalados e sem folga fixa dominical; ordena pela menor carga de domingos considerada; permite aceitar candidatos marcados ou rejeitar sugestões sem alterar a escala.
- **Validação:** no aceite, o sistema revalida candidato por candidato com a função existente `auditarSelecaoAntesDaGeracao`, limita as inclusões às vagas restantes, evita duplicidade, preserva escolhas existentes e chama a auditoria ao vivo depois da inclusão.
- **Arquivos:** `Escala_de_Setores_V233.html`, `setores/index.html`, `versoes_anteriores/Escala_de_Setores_V232.html`, `testes/rodar.js`, `AGENTS.md`, `README.md`, `CHANGELOG.md` e esta passagem.
- **Teste:** foram adicionados testes de interface para o painel, geração e rejeição sem alterar seleções. A execução #150 do GitHub Actions passou na suíte rápida e na completa (12 meses). Logs confirmam painel, geração, aceite com elegibilidade/duplicidade, rejeição sem alteração e ausência de erro JavaScript.
- **Claude:** esta passagem e a descrição/comentário da PR registram o escopo, regras e pontos de revisão para continuidade pelo Claude. Não fazer merge sem autorização explícita do dono.

### 2026-10-11 — Setores V232 — versão visível e prevenção de regressão — ChatGPT
- **O que mudou e por quê:** a inspeção do HTML da V231 confirmou que o nome do arquivo e o histórico estavam em V231, mas o título da aba e o rodapé ainda exibiam V230. A V232 alinha ambos os textos ao número atual. A V231 é preservada em `versoes_anteriores/`.
- **Onde no código:** `Escala_de_Setores_V232.html`: `<title>`, `div.menu-version` e primeira linha do comentário `HISTÓRICO DE VERSÕES`; `setores/index.html` é cópia exata da V232.
- **Prevenção:** `testes/rodar.js` verifica separadamente título, rodapé e primeira entrada do histórico contra o número do nome do arquivo. `AGENTS.md` torna essa conferência obrigatória antes de abrir PR.
- **Documentação:** README, CHANGELOG e passagem de bastão atualizados com a nova versão e a armadilha descoberta.
- **Como foi testado:** GitHub Actions, execução #92, suíte rápida e completa passaram. O teste de empréstimo foi reforçado para simular Açougue → Padaria e validar explicitamente setor de destino, origem identificada, sinalização de empréstimo, status ativo e aptidão para a escala/domingo, além de contagens e persistência. Os checks serão executados novamente após esta ampliação.
- **Para continuar:** conferir os checks gerados por esta atualização da passagem e aguardar autorização explícita antes do merge. Assinado: ChatGPT

### 2026-10-11 — Setores V231 — funcionário emprestado entre setores — ChatGPT
- **Regra implementada:** EP continua como cadastro único no setor de origem; aparece lá como registro visual de empréstimo, fica fora da contagem disponível e não participa da escala de origem. O setor de destino recebe uma visão operacional derivada do mesmo cadastro, apta para a escala e incluída na contagem do destino. A matrícula não é duplicada em `todasEquipes`.
- **Editor e persistência:** ao selecionar EP, o editor exige o setor de destino e impede escolher o próprio setor de origem. O campo `SetorEmprestimo` é mantido no `Equipe.txt` e no quadro geral do histórico JSON. A V230 foi movida para `versoes_anteriores/Escala_de_Setores_V230.html`; `setores/index.html` aponta para a V231.
- **Onde no código:** `Escala_de_Setores_V231.html`, camada `v231-emprestimo-setores-js`, `equipeDoSetor()`, editor de equipe, parser/exportador do Equipe.txt e montagem/restauração do histórico.
- **Testes:** foi acrescentado teste de regressão para origem/destino, contagem e matrícula única. A validação automatizada do GitHub Actions ainda deve ser conferida no PR antes do merge.
- **Para continuar:** revisar o fluxo no celular e navegador, confirmar que a escala manual e automática aceitam o emprestado apenas no destino, validar importação/exportação de Equipe.txt e histórico após reload. **Não fazer merge sem autorização explícita do dono.** Assinado: ChatGPT

### 2026-10-11 — Setores V230 — filtro da escala manual — ChatGPT
- **O que mudou e por quê:** a lista de seleção manual/mista passa a exibir somente operacionais ativos. Lideranças reconhecidas por `ehLiderancaDomingo`, afastados (AF) e emprestados (EP) são ocultados; operacionais ativos com folga fixa no domingo continuam visíveis. O filtro atua apenas na renderização da lista, sem remover funcionários do cadastro nem alterar o motor.
- **Onde no código:** `Escala_de_Setores_V230.html`, na montagem de `cards` em `renderSelecaoDomingosGeracao()`; cópia publicada em `setores/index.html`.
- **Como foi testado:** teste de regressão V230 passou com dados fictícios. `npm test` e `npm run test:completo` passaram no GitHub Actions (execução 45, check “Testes” verde). A captura da lista manual foi guardada no artefato `capturas-setores-v230`.
- **Para continuar:** revisar a captura da lista manual e confirmar que a alteração não afeta a geração automática, o domingo de balanço, o histórico nem a persistência. A PR foi mesclada no `main` pela PR #26; o histórico acima descreve o estado daquela entrega antes do merge. Assinado: ChatGPT


### 2026-10-11 — Setores V229 — virada do mês no 6×1 e no feriado da segunda — Claude (investigação pedida pelo ChatGPT)
- **Resultado de cada item de `docs/PROPOSTAS_CORRECOES_AUDITORIA_V228.md`:**
  - **6×1 na fronteira do mês — CONFIRMADO e corrigido.** O domingo do mês passado era tratado como “não trabalhado” em 3 lugares: `trabalharBaseNaData` (motor), `auditarProtecao6x1` (Gerar) e `auditarProtecao6x1Simulada` (escala à mão). Junto veio um defeito na exceção do feriado da segunda: `feriadoFixaObrigatoria` lia `trabalhoDomingo[dAnterior.getDate()]`, e quando o feriado é na segunda **dia 1º** (01/05/2028, 01/01/2029) o domingo anterior é do mês passado. Assim a exceção valia para todos, e quem trabalhou o domingo e tem folga na segunda podia trabalhar o feriado e ficar 7 dias seguidos. Corrigido com `domingoForaDoMesTrabalhado`.
  - **Estado usado pelo bloqueio — melhorado.** O bloqueio comparava com `ultimo` (a última auditoria guardada), que podia estar velha depois de trocar de mês ou setor. Agora o “antes” é a auditoria SEM aquela marcação, calculada na hora (uma auditoria a mais por clique, 6–18 ms).
  - **`auditarDescansosSimulados` não acusa nada — NÃO é defeito.** É a antiga trava de capacidade de folgas por dia/turno, que virou meta (ver Armadilhas). Está vazia assim desde a V204.
  - **`domsDe` com data inválida ou de dia útil — não reproduz.** Todo aviso com data no início usa `formatarDataDomingo(d)` de um domingo da escala. O caso de outro mês/ano já é testado.
  - **Classificação 🔴/🟡 (P2) e custo das auditorias (P2):** sem mudança. A classificação segue a regex `PEND` (cobertura funcional = 🟡, porque se resolve marcando mais gente). Custo medido: 6–18 ms por auditoria.
- **Onde no código:** `domingoForaDoMesTrabalhado` (logo antes de `feriadoFixaObrigatoria`); linhas `// V229` em `feriadoFixaObrigatoria`, `trabalharBaseNaData`, `auditarProtecao6x1`, `auditarProtecao6x1Simulada` e no bloqueio do bloco V227; bloco `/* ═════ V229 ═════ */` no fim.
- **Como foi testado:**
  - novo teste "virada do mês" em `testes/rodar.js` (maio/2028). Ele **falhava na V228** (folga da segunda "livre" para quem trabalhou 30/04; 6×1 não acusava 30/04–06/05) e passa na V229;
  - suíte rápida e suíte completa ✅;
  - dados reais (só local): abril → maio/2028 nos 14 setores, V228 e V229 geram a mesma escala, 0 erros. Na planilha real ninguém tem folga fixa na segunda, então o defeito ainda não tinha atingido a loja.
- **Para continuar:** as propostas de estresse (seção 6). O verificador independente de 6×1 para a escala GERADA ainda não existe no `rodar.js`. A conferência da virada usa as funções do app, com dados forçados.

### 2026-10-11 — Documentação — proposta de correções para auditoria V228 — ChatGPT
- **O que mudou e por quê:** criado `docs/PROPOSTAS_CORRECOES_AUDITORIA_V228.md` com hipóteses técnicas, referências de código, prioridades e critérios de aceitação para a auditoria ao vivo.
- **Escopo deliberado:** não altera o HTML nem regras de negócio; os achados precisam ser reproduzidos antes de corrigir.
- **Para quem continuar:** Claude é o responsável por investigar e implementar as correções, atualizar testes/versão se necessário, revisar os checks e decidir/executar o merge no `main`. Este PR não deve ser tratado como autorização para o ChatGPT integrar código do aplicativo.
- **Como foi testado:** revisão estática do código V228 e dos testes existentes; os testes automatizados não foram executados neste PR.
- **Para continuar:** seguir a ordem P1/P2 e os critérios de aceitação do documento. Assinado: ChatGPT

### 2026-10-11 — Documentação — propostas de teste de estresse (Setores) — ChatGPT (PR #22), registrado pelo Claude
- **O que mudou e por quê:** o ChatGPT criou `docs/PROPOSTAS_ESTRESSE_SETORES.md`, uma lista de testes que valeria acrescentar, em ordem de prioridade:
  - regras: 6×1 atravessando o mês, domingos seguidos e balanço, feriados e prazo de 20 dias;
  - limites: equipe inviável, nomes parecidos, auditoria ao vivo;
  - histórico: salvar, restaurar e reimportar;
  - conferências negativas e "testes de mutação".
  Só documento: nenhum teste novo ainda e o app não mudou. O PR saiu sem entrada aqui porque este arquivo ainda não estava no `main`; o Claude registrou depois do merge.
- **Como foi testado:** check "Testes" ✅ no PR.
- **Para continuar:** veja a pendência "Transformar as propostas em testes" (seção 6).

### 2026-10-11 — Documentação — passagem de bastão — Claude (PR #21)
- **O que mudou e por quê:** o dono pediu que toda mudança fique explicada para o outro assistente continuar. Foram criados este arquivo e a regra 10 do `AGENTS.md`. O `testes/rodar.js` agora confere se este arquivo cita a versão atual de cada app.
- **Para continuar:** em toda mudança, siga "Como atualizar" no topo deste arquivo.
- O texto que o dono cola no ChatGPT está na Parte 2 do `docs/CHATGPT_COPILOTO.md`. Se o ambiente não rodar os testes, vale o check "Testes" do PR.

### 2026-10-11 — Documentação — regra de assinatura — Claude (PR #20)
- **O que mudou e por quê:** seção 9 do `AGENTS.md`: cada um assina tudo como Claude ou ChatGPT:
  - título do PR: `[Claude]` ou `[ChatGPT]`;
  - linha `Assinado:` no commit e no PR;
  - `— *Nome*` no CHANGELOG;
  - `Vnnn [Nome] —` no HISTÓRICO DE VERSÕES.

### 2026-10-11 — Setores V228 — auditoria ligada ao domingo certo + testes no GitHub — Claude, com ideias do ChatGPT (PR #19)
- **O que mudou e por quê:**
  - Na V227, só os avisos que começavam com a data acendiam o selo de um domingo, e a ligação usava só o dia.
  - Agora, a função `domsDe` (no bloco V227, exposta como `window.v228DomsDe`) liga cada aviso ao domingo certo:
    - data no início, só se for do mês da escala;
    - período `dd/mm/aaaa a dd/mm/aaaa`, usado pelo aviso de 6×1;
    - sem data: os domingos em que a pessoa está marcada.
  - `auditarProtecao6x1Simulada` passou a escrever o período.
  - "Folga fixa a definir" virou um aviso por domingo, com a data (ideia do ChatGPT).
  - O bloqueio usa `cita()` para não confundir nomes parecidos.
- **Testes:**
  - corrigida a conferência tautológica do quadro no histórico (achado do ChatGPT);
  - nova conferência "auditoria ligada ao domingo certo";
  - novo workflow `.github/workflows/testes.yml`.
- **Como foi testado:** suíte rápida e suíte completa ✅ local e no GitHub.

### 2026-10-11 — Setores V227 — auditoria ao vivo na escala à mão/mista — Claude (PR #18)
- **O que mudou e por quê:**
  - A cada marcação, `auditar()` roda `auditarSelecaoAntesDaGeracao`, com `preencherHorarioLiderancaManual` desligado temporariamente.
  - Os avisos são separados com a regex `PEND`: 🟡 "falta completar" contra 🔴 "regra quebrada".
  - Aparecem no painel `.v227-aud` e no selo `.v227-st` de cada domingo.
  - Uma marcação que cria aviso 🔴 com o nome da pessoa é desfeita na hora, com uma mensagem.
- **Para continuar:** regra nova → coloque em `auditarSelecaoAntesDaGeracao`. Se for "falta completar", e não regra quebrada, acrescente o texto na regex `PEND`.

### Versões anteriores (resumo)
- **V226:** escala à mão agrupada por função, com filtro "Função" por domingo.
- **V225:** folga fixa no cartão do domingo (`v225DefinirFolga`).
- **V224:** alinhamento dos cartões; liderança "escolhida em ③".
- **V223:** folga antecipada/posterior no cartão; filtros por cartão.
- **V222:** folga no domingo escolhida à mão (`v222DomManual`); menu ⋮ com rolagem.
- **V221:** todos os ativos aptos ao domingo.
- **V220:** tempo de serviço no histórico.
- **V219:** quadro da loja no histórico.
- **V218:** tudo que mostra número é clicável.
- **Encarregados:**
  - V166: ícones coloridos e logo completo;
  - V165: rolagem do menu;
  - V164: folga fixa bloqueia feriado;
  - V163: cartões clicáveis;
  - V162: sem passo Grupos.

O detalhe de cada versão está no `CHANGELOG.md`.
- **V318 — o “✅ Concordo” é clicado sozinho nos testes:** `novaPagina` (em `testes/rodar.js`) aceita a janela do Por cargo automaticamente. Um teste que queira ver a janela precisa ligar `window.__v318Manual = true` logo depois do `goto`.
- **V319 — a área de botões do passo 5 depende da tela:** o 🚀 Gerar termina depois do clique (tela “gerando”). Quem acrescentar algo que dependa da escala pronta deve observar `#domingosCard`/`#domingosArea` (como o V319), não só embrulhar `gerarSetores`.
- **V318 — cenário novo é sorteado:** no Automático + Por cargo, dois cliques em Gerar dão escalas diferentes de propósito. Teste que compara duas gerações seguidas nesse modo precisa aceitar o cenário antes (ou chamar `gerarSetores()` direto, que não troca a semente).

---

## 6. Pendências e ideias (atualize ao resolver ou criar)

- **Auditoria documental de 17/10/2026:** validar as referências e confrontar integralmente PRD, TRD, fluxos, Design System, modelo de dados e plano com os apps atuais, Setores V286, Encarregados V190 e `testes/rodar.js`. A auditoria confirmou que os seis pilares são mapas iniciais, não validados por completo; não declarar a documentação concluída antes de registrar evidências por documento. Conferir também o resultado final do workflow da PR #82.
- **Motor 5×2 — feito na V303/V199 (Claude, 23/10/2026):** alvo de 2 descansos contando o domingo de folga, ≤5 dias seguidos com a fronteira 15/16/12, compensatória fora do descanso, plano montado depois do Gerar e sem plano fantasma do mesmo mês. **Falta:** limite de cobertura por dia no motor oficial (#116 item 2, decisão do Gerente), CCT mensal com 2 descansos na média (**base feita na V362/V231 — Portaria MTE 2.041/2026, 24/11/2026: o app calcula o mínimo mensal `⌈dias×2÷7⌉` e confere com `window.v362Compensatorio`; falta LIGAR no gerador para distribuir as folgas**), e homologação com dados reais. Texto anterior: ligar `window.escalaMotor` a um dispatcher separado, gerar duas folgas semanais de verdade sem apenas trocar o limite de dias consecutivos, carregar o estado dos últimos 7 dias na fronteira 15/16/12/2026, manter domingos 2×1 no app de Encarregados, auditar o mesmo plano usado na geração e persistir `motorPolicy`/`engineSegments` no histórico sem permitir que históricos antigos mudem a política vigente.
- **Área experimental V292/V196:** manter o ensaio somente como ferramenta de avaliação. Investigar as três sequências de seis dias observadas no Setores sobre escala oficial, a idempotência da geração oficial dos Encarregados e os timers de manutenção antes de ampliar qualquer promessa do teste.
- **Ensaio à mão (Setores) — lógica validada para o motor oficial (issue #116, coordenação Manus):** rodízio 2×1 dos domingos, feriados (rodízio H/f, DSR prevalece), folga compensatória do feriado em **até 20 dias corridos** (seg–sáb, podendo cair em semana seguinte; a semana que recebe fica com 3 folgas, decisão do dono em 23/10/2026), ≤5 dias seguidos e os rótulos T (trabalha domingo) / t (trabalha feriado) / F (folga no domingo ou feriado) / DSR1·DSR2 (folgas da semana) / F02… (compensatória do feriado). Está só no ensaio à mão (`window.v292Manual5x2`), sem validade real. No go-live (16/12/2026) o que deu certo deve ser incorporado ao motor 5×2 oficial — não reimplementar por conta própria sem a coordenação do Manus.
- **Simulação intercalada V292/V196:** resultados quantitativos e a limitação de regravação do rascunho no boot do Encarregados estão no [relatório de teste](RELATORIO_TESTE_5x2_INTERCALADO_V292_V196.md); não converter os percentuais experimentais em promessa de cobertura ou jornada.
- **Gabriel — pendências condicionadas a pedido do gerente:** ARH-04 (mês conflitante: vale o primeiro aberto); ARH-11 (aprendizado atrasado de 2,5 s); ARH-12 (`esc` conta cada marcação); ARH-08 (avisar quando o histórico não traz aprendizado); ARH-24 via `http://`; chat e “o que falta” ainda não explicam a confirmação V266; testar V267 com equipe fictícia de Açougue; concluir fases futuras da issue #68 conforme autorização.
- **Testes do Gabriel:** seguir a issue #78. Rodar no Chromium os dois apps, usar dados fictícios, calcular o esperado a partir do estado real, manter conjunto cego congelado e medir acerto/falsos positivos/alucinações. A bateria ativa `testes/bateria-gabriel-100.js` executa 100 chamadas (50 por app) e o CI publica `relatorio-gabriel-100.json`; ela testa respostas vazias/fallbacks, erros, verificações semânticas, estado da equipe e mutação, mas não prova acurácia. A antiga `testes/relatorio-gabriel-500.json` permanece apenas como registro histórico. A nova `testes/dialogos-gabriel.json` contém 50 diálogos (250 turnos) com evidências e expectativas candidatas por app; `testarDialogosGabriel` executa os turnos em sequência nos dois apps e confere respostas vazias, “Não entendi”, identidade/versão, encaminhamento administrativo, estado real 6×1/5×2, erros JavaScript e estado da equipe/escala. Os testes diretos também contrastam assunto interno, encaminhamento externo claro, termo ambíguo, pergunta desconhecida e remuneração versus folga compensatória. As listas de expectativas/contraexemplos ainda são material exploratório, não um gabarito semântico automatizado completo. A bateria de 66 perguntas da issue #68 continua proposta/documentação até execução própria com gabarito verificável.
- ~~**Manuais (Claude Docs)** desatualizados~~ — **feito em 27/10/2026 (Claude):** Setores V246→V337 (13 prints novos: tela inicial, passo 3 com Gerar, à mão com concordância, prévia clicável + janela do horário, Resumo, Modelo 6×1/5×2, 2ª folga, Gabriel), Encarregados V171→V204 (6 prints: passo 1, Modelo, 2ª folga, gerado, Gabriel) e Roteiro do Beta (V204, cenários 15 Modelo 6×1/5×2 e 16 Gabriel). **Ficaram com prints antigos (tela igual ou quase):** início do setor, passos 1 e 2, quantas pessoas/Por turno/Por cargo, sugestão, feriados, cartão do domingo, escala do mês, configurações e menu (Setores); e os prints de passos 2–4 e do Resumo antigo (Encarregados). **2ª rodada (V338):** Setores ganhou mais 10 prints e as seções V266/V267; Encarregado mais 6 prints — o que continua antigo está listado no Diário da V338.
- ~~**Encarregados V208 — confirmar com o Gerente:** a composição do domingo (3 pessoas) continuava obrigatória no modo À mão~~ — **Resolvido na V223 (Manus, 12/11/2026):** só o total deixou de ser fixo; continuam obrigatórios 1 Enc + 1 Sub, setores diferentes e as demais regras comuns. Automático/Misto seguem com 3.
- ~~**Setores — texto do passo 5 (Resumo) desatualizado no app**~~ — **feito na V338** (caixa azul, tour, 5 respostas do Gabriel e a resposta do balanço).

- **Manutenção e ADM Geral** (dados reais) mostram aviso de capacidade no domingo. O aviso é legítimo: falta gente apta, não é defeito.
- **Encarregados — folga de feriado "sem data"** com o prazo de 20 dias: em meses com muitos feriados (ex.: outubro), algumas folgas ficam sem data possível. O app avisa. Com 30 dias (CLT) não acontece. Uma ideia seria sugerir automaticamente a troca de prazo.
- ~~GitHub Actions com Node 20~~ — trocado para **Node 22** na limpeza de 12/10/2026.
- ~~Investigar a auditoria ao vivo da V228~~ — **feito na V229** (resultado de cada item no Diário).
- **Promotores (V258):** regra definida na PR #51: 1 promotor por domingo no automático e na escala à mão em modo 50%; para escalar 2, usar “Por cargo”. Cartazista não trabalha domingo.
- **Transformar as propostas de `docs/PROPOSTAS_ESTRESSE_SETORES.md` em testes de verdade** em `testes/rodar.js`, uma prioridade por PR.
  - Comece pelos **testes de mutação**: quebrar uma regra de propósito (ex.: marcar o 3º domingo seguido direto nos dados) e conferir que o verificador acusa.
  - O `rodar.js` já tem um verificador independente das regras dos **domingos** (quem não pode trabalhar, liderança, pessoa repetida, 3 domingos seguidos) dentro de `testarSetores`/`testarEncarregados`. Os feriados, o 6×1 e as folgas compensatórias **ainda não** têm verificador próprio: são as lacunas de maior valor. Amplie o verificador existente, não crie outro.
  - Só crie versão nova do app se um teste achar um defeito.
- ~~V233 — revisão das sugestões~~ — feita: escolhida a #31, melhorada na V234 (ver Diário).
- ~~Manuais: quadro “📦 Domingos de balanço” (V246/V175)~~ — **feito em 13/10/2026** (texto + print fictício nos dois manuais; o Manual do Encarregado continua marcado V171 no resto — ver a pendência dele).
- **Desempenho — o que ainda pesa (V247):** (1) `preverPrimeiroDomingoSeguinteSetores` roda um `gerarSetoresCore` inteiro do mês seguinte (≈ 1/3 do Gerar) — só para prever o 1º domingo; dá para simular só o 1º domingo, mas mexe em regra (combinar com o dono); (2) na escala à mão, cada toque dispara 8–10 camadas (auditoria ao vivo, cartões, glossário, ícones, lembrete) de 0,1–0,3 s cada; juntar num só “depois do toque” ajudaria; (3) `montarEscalaFeriados` monta ~6 mil `<option>` (uma lista de datas por pessoa e feriado) — listas sob demanda deixariam a tela leve.
- **Encarregados — dois balanços com 2 semanas de diferença** (ex.: último domingo de fev e 2º domingo de mar): quem trabalha o 1º domingo do mês fica com balanço + domingo + balanço e o “Gerar” pede revisão. O balanço é exceção, então o aviso é exagerado; cenário raro (achado na investigação de 13/10/2026). Se o dono usar balanços assim, ajustar `validarEscala` para não contar sequência com balanço.
- **Transformar as conferências dia a dia da investigação de 13/10/2026 em teste fixo** (6×1 com a virada do mês, folgas de feriado no DSR/folga fixa, meses com balanço) — hoje os testes cobrem os 4 consertos de forma pontual. Cuidado com o tempo da suíte.
- **Revisar as telas atuais com a regra de ouro (seção 4.1 do AGENTS.md, lista de 16 itens):** começar pela escala à mão (passo 2 ④), que acumulou muitas camadas (filtros, sugestões, auditoria, folga no cartão) e é a parte mais usada.
- ~~**Manuais (Claude Docs):** incluir o 🤖 Assistente RH~~ — **feito em 27/10/2026** (seção “🤖 Gabriel, o assistente de RH” nos dois manuais, com print fictício).
- **Assistente RH — próximas etapas** (só com pedido do dono): usar o aprendizado na 💡 Sugestão; resumo do ano.
- **Apagar os branches antigos do ChatGPT** no GitHub (lista na seção 1) — só o dono consegue.
- **Encarregados — escala à mão (V167), ideias:** (1) a sugestão segue o motor, que prefere a dupla 2×1 (quem trabalhou o domingo anterior) — por isso um mês usa ~6–8 pessoas diferentes, igual ao automático; se o dono quiser “espalhar mais”, a mudança é no `escolherDomingo` (vale para os dois modos). (2) Revisar a tela da escala à mão com o checklist da seção 4.1 do `AGENTS.md` junto com o dono.
- **Sugestões da escala à mão (V235):** alguns cliques levaram 2–4 s em setores pequenos (Salgado, Padaria, Cozinha), provavelmente no salvamento automático depois de aceitar — investigar. Na Frente de Loja cada toque leva ~1–2 s, porque cada candidato roda a auditoria do mês inteiro. Se precisar de mais velocidade: auditar só a pessoa testada (3 domingos seguidos, folga fixa no domingo, 6×1) em vez do mês todo.
