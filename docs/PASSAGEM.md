**V427 (proposta):** `Escala_de_Setores_V427.html` — cobertura dominical prioriza quem é das 06h e considera pessoas habilitadas para uma entrada oficial até 07h quando necessário, sem alterar vagas por cargo ou escolhas confirmadas. — *ChatGPT*

**V426 (produção, #243):** `Escala_de_Setores_V426.html` corrige a regressão V425: no modo Por cargo, a cobertura mínima usa as vagas já configuradas, troca somente pessoas elegíveis da mesma função quando necessário e não sobrescreve horários explícitos da V267. Mantém escolhas confirmadas, 5×2, rodízio e cobertura mínima dos demais modos. CI e GitHub Pages confirmados.

**V425 (proposta):** `Escala_de_Setores_V425.html` distribui os domingos por cargo e hora habitual; duplas revezam uma pessoa por domingo, respeitando cobertura até 07:00, 5×2 e escolhas confirmadas. O mínimo busca evitar domingos vazios e cobrir as duas pontas em setores com dois turnos, usando os horários reais de entrada e saída.

**V424 (proposta):** `Escala_de_Setores_V424.html` distingue a abertura da loja às 07:00 da faixa genérica da manhã e procura cobertura dos cargos essenciais até esse horário, usando as opções dominicais configuradas. Quando o setor tem equipe habitual das 06:00, pelo menos uma pessoa dessa equipe deve cobrir a abertura; entradas tardias não contam.

**V423 (proposta):** `Escala_de_Setores_V423.html` consolida o filtro de intermediários da V421, a prioridade de cobertura de sexta e sábado da V422 e a proteção da abertura dos cargos essenciais no domingo, quando há pessoa apta. A divisão automática considera quem foi escolhido para o balanço, evitando o terceiro domingo consecutivo antes de fechar a escala.

**V422 (PR #239):** `Escala_de_Setores_V422.html` reduz a concentração de folgas automáticas na sexta e no sábado, preservando as folgas fixas, a cobertura e o 5×2.

**V421 (PR #238):** `Escala_de_Setores_V421.html` adiciona o filtro **Só intermediários** na seleção de domingo, inclusive no balanço, sem alterar as marcações.

Warning: truncated output (original token count: 64125)

**V420 (proposta):** `Escala_de_Setores_V420.html` distribui as sobras de vagas de domingo por cargo e turno no Misto, inclusive em meses de cinco domingos. Também prioriza uma liderança em cada domingo normal quando houver pelo menos duas no setor e sinaliza quando não houver ajuste válido. No feriado da prévia, o cartão pergunta se a pessoa folga pelo feriado, usa DSR ou trabalha, sem gravar ajustes inválidos.

**V419 (proposta):** `Escala_de_Setores_V419.html` oculta AF e EP indisponíveis na tabela mensal do setor, preservando o cadastro e os índices da escala.

**V418 (proposta):** `Escala_de_Setores_V418.html` corrige a contagem na virada com histórico incompleto e evita DSR da liderança na segunda após o balanço.

**V417 (proposta):** `Escala_de_Setores_V417.html` equilibra abertura e fechamento no Automático e no Misto, preservando as escolhas manuais e os limites por cargo.

**V416 (proposta):** `Escala_de_Setores_V416.html` reúne a abertura leve do editor e a verificação do recibo da nuvem (reconciliação da PR #228 sobre a V414). V414 continua em produção até o deploy.
Total output lines: 1276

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

- **V455 (proposta):** nomes da escala importada na mesma posição do PDF da Moavi.
- **V454 (proposta):** marca JCSOLUTIONS no rodapé da tela inicial do Setores.
- **V453 (produção, #269):** a importação da Moavi copia o PDF; só **Otimizar folgas** redistribui a escala importada. **Gerar escala** não a altera. Detalhes no Diário.
- **V450 (proposta):** limite de cinco dias consecutivos no Setores inclusive na virada de semana e mês; 6+3 desativado e auditoria exige correção antes de aprovar. Preserva a escala anterior e a V449 de impressão múltipla; prioriza a menor carga de domingos do mês entre candidatos elegíveis, com histórico para desempate.

- **V427 / PR #244 (candidata):** cobertura de domingo considera a disponibilidade de quem pode entrar até 07h; mantém preferência pelas 06h, vagas por cargo e escolhas confirmadas. V426 é a versão em produção; publicação da V427 autorizada após todos os checks verdes.
- **V426 (branch `chatgpt/setores-v426-cobertura-por-cargo`):** correção da V425 (#242, main `0c11744`). Gerente autorizou atualizar documentação, corrigir, testar e publicar somente depois de CI verde. PRs antigas #210/#211/#212/#215 permanecem abertas, fora deste escopo.

| App | Versão atual (arquivo na raiz) | Link fixo |
|---|---|---|
| Escala de Setores | `Escala_de_Setores_V455.html` | `setores/index.html` (cópia idêntica) |
| Escala 2×1 de Encarregados | `Escala_2x1_encarregados_V238.html` | `encarregados/index.html` (cópia idêntica) |

- **Testes no GitHub:** `.github/workflows/testes.yml` roda a suíte rápida (inclui 50 diálogos/250 turnos por app, com classificação de intenção interna/externa/ambígua/desconhecida), a completa de 12 meses e a bateria exploratória Gabriel de **100 perguntas (50 por app)** via `npm run test:gabriel-100`. O relatório ativo é `testes/relatorio-gabriel-100.json`; `testes/relatorio-gabriel-500.json` é histórico e não representa a bateria atual. Em cada PR, push no `main` e execução manual, o workflow mantém um único job com timeout de 60 minutos e cancelamento de execução obsoleta; após instalar o Playwright, as três etapas continuam mesmo se uma reprovar, para preservar o diagnóstico e o relatório. O resultado aparece na aba **Checks** do PR.
- **Hierarquia (atualizada em 18/10/2026 — topo do `AGENTS.md`):** JottaCostta é o **Gerente de Projetos**, Manus é o **Coordenador de Projetos**, Claude é o **Encarregado**, ChatGPT/Codex é o **Subencarregado** e Grok é o **Auxiliar de Projeto** (subordinado ao ChatGPT). JottaCostta mantém a decisão e autorização finais.
- **PRs e branches:** consulte o GitHub para saber o estado atual; não mantenha uma contagem manual de PRs abertas. Já incorporadas ao `main`: #54, #56, #59, #62, #63, #64, #69, #71, #72, #75, #76, #77, #80 (Setores V277 / Encarregados V185), #81 (Setores V275 / Encarregados V183), #82 (seis pilares), #83 (auditoria documental), #84 (página inicial), #85 (portal em `docs/` para GitHub Pages) e #86 (hierarquia e assinaturas), #87 (correção pós-merge da #86). A #55 foi fechada sem merge; as ideias viraram a seção 2.1 do `AGENTS.md`.
- **PR #86 (Manus):** hierarquia e assinaturas documentadas; mesclada em 17/10/2026 no merge commit `923da8e`. O branch `chatgpt/hierarquia-manus` foi mantido.
- **PR #80 (Manus):** mesclada em 17/10/2026; merge commit `854fcc8`. O branch `chatgpt/gabriel-bateria-500` foi mantido.
- **PR #88 (Manus):** Setores V279 / Encarregados V187, bateria de diálogos e separação de intenções do Gabriel; mesclada em 18/10/2026 no merge commit `8f1e2fb`; o branch `chatgpt/gabriel-responde-versao` foi mantido.
- **Conversa nova?** Comece por [`docs/INICIO_NOVA_CONVERSA.txt`](INICIO_NOVA_CONVERSA.txt): regras de continuidade e a mensagem para colar.
- **Branches antigos do ChatGPT** (todos já incorporados ao `main` ou com PR fechado): `chatgpt/teste-integracao`, `chatgpt/propostas-*`, `chatgpt/setores-filtro-escala-manual`, `chatgpt/setores-v231-…`, `chatgpt/setores-v232-…`, `chatgpt/sugestoes-escala-manual` e os dois `chatgpt/setores-v233-…`. **Não use nenhum deles.** O Claude não consegue apagar branches deste ambiente; o dono pode apagá-los no GitHub (aba **Branches** → 🗑️).
- **Próximo número de versão:** Setores **V456**, Encarregados **V239**.
- **Política automática atual:** no Setores, gerar/recalcular usa só 5×2; 6×1 é histórico. Semana segunda–domingo, duas folgas totais: domingo trabalhado = duas de segunda a sábado; domingo de folga = uma de segunda a sábado. Uma fixa opcional permanece; o motor escolhe as demais. Seis dias consecutivos na virada só com aviso e fixa preservada; sete são rejeitados. Encarregados mantém política própria.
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

### V427 — abertura de domingo
- `horariosMinimos` não descarta os demais abridores antes de verificar elegibilidade. A escolha favorece cobertura já escalada, depois a pessoa das 06h; o candidato alternativo precisa ter entrada oficial que cubra a abertura. `qualificadoAberturaDomingo` admite a faixa de abertura até 07h quando houver pessoal habitual das 06h.

### V426 — equipe mínima e vagas por função
- No bloco `horariosMinimos` de `gerarSetoresCore`, `propostas` seleciona dentro das metas da função (`metasFuncoesGlobal`), conserva confirmados e grupos essenciais; `projetar` usa a atribuição real da V267 e restaura o mapa de horários. Horários oficiais explícitos continuam sob controle de `v267HorFuncao.slots`; não são sobrescritos pelo mínimo operacional. Se não houver candidato apto dentro das vagas confirmadas, sinalizar revisão, sem falsear cobertura ou criar vaga extra. Não muda o armazenamento, UI ou Encarregados.

### V409 — motor semanal e importação
- A chave da semana é segunda a domingo; o plano aprovado prevalece sobre projeções de DSR antigas no mês atual. `folgaPendente` distingue ausência de fixa; `auditar` exige alvo semanal exato em semanas completas e registra `avisosJornada` para a exceção de seis dias na virada, sem aceitar sete. O rodízio continua independente.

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
  - V169: `window.bloqueioFolgaFeriado` é embrulhado — no À mão/Misto, a folga (DSR, `descansosDoCandidato`) de quem foi marcado num domingo bloqueia o feriado nesse dia, mesmo antes de gerar. No Gerar, `#v169Resumo` mostra o modo e…48125 tokens truncated… melhor que na V235.
- **Teste:** `testes/rodar.js` também confere o logo completo (altura/largura > 0,6).
- **Para trocar/acrescentar figura:** as figuras vêm de `googlefonts/noto-emoji`, pasta `2D/png/72/emoji_uXXXX.png`, convertidas para WebP (qualidade 88). Com isso, monte o `IMG`/`MAPA`.

## 4. Armadilhas — atualização V426

- **Escala importada da Moavi (V453):** nenhum caminho automático pode redistribuir. Muita coisa clica em `#btnGerar` (barra de baixo, menu, atalho, passos 3 e 4); até a V452 isso chamava o otimizador sem o usuário pedir. Só `#btnOtimizarFolgas` chama `otimizarImportado(h)`.
- V425: escolher primeiro um fechador habitual não escalado podia elevar de 7 a 8 operadores no Por cargo; além disso o mapa `horariosMinimos` podia sobrescrever os slots configurados na V267. Prefira quem já está escalado e, se necessário, substitua dentro do cargo e das vagas elegíveis; valide a atribuição projetada antes de mexer na equipe.

- Não confundir descanso projetado do mês anterior com descanso já realizado na semana atual. Auditar e renderizar o plano aprovado; não remover dados históricos nem contar uma terceira folga.
- Os testes antigos que exigiam sempre cinco dias seguidos não cobrem a exceção de virada aprovada pelo Gerente; exigir aviso explícito e rejeitar sete.
- A main V407 já continha um trecho truncado literalmente neste documento. Preservamos o texto disponível e registramos a recuperação do trecho perdido como pendência, sem inventar informações.

## 5. Diário — entradas recentes

### 2027-01-02 — Setores V455 — nomes na ordem da Moavi — Claude
- **O que mudou e por quê:** pedido do Gerente, para conferir a tela ao lado do PDF. `render(h)` do bloco V437 ordenava por cargo e nome; agora usa a posição em `h.pessoas`. Em `leitor.mjs`, `combinarMoavi` monta essa posição pelo PDF do mês aberto (antes, com dois PDFs, valia a do mês anterior).
- **Não muda:** `renderTabela` das escalas geradas no Gabriel continua por cargo e nome.
- **Testes:** "V453" (posição ao importar, depois de Gerar, reabrir e Otimizar) e "V455" (mais de um PDF) em `testes/moavi-importacao.test.cjs`; falhavam antes.
- **Atenção:** histórico importado com dois PDFs antes da V455 guarda a posição antiga; importar de novo corrige.

### 2027-01-02 — Setores V454 — marca no rodapé — Claude
- **O que mudou e por quê:** pedido do Gerente. Em `#homeSetores`, o bloco `.jcsolutions-signature` saiu de cima dos setores e foi para depois de `.home-rod`. Não foi para o cabeçalho porque o logo é azul-escuro e sumiria no azul. A marca do menu ⋮ continua igual.
- **Encarregados:** conferido; a marca já ficava no rodapé da página inicial, então continua na V238.
- **Testes:** teste "V454" em `testes/pwa-cache.test.cjs` confere a posição; telas de computador e celular vistas com o app vazio.

### 2027-01-02 — Setores V453 — Moavi entra igual ao PDF — Claude
- **O que mudou e por quê:** o Gerente pediu que o Gabriel reproduza fielmente a escala da Moavi e só redistribua ao tocar em **Otimizar folgas**. A leitura já copiava certo; dois botões mudavam a escala: "Gerar proposta 1×1" (abria a escala já otimizada) e "Gerar escala" (chamava o otimizador, decisão da V443, agora substituída).
- **Onde no código:** bloco V437 de `setores/index.html`: `v437AbrirMoavi(dados,opcoes,origem,setor)` perdeu o parâmetro `proposta`; a troca de `gerarSetores`/`gerarSetoresCore` só redesenha, avisa e confere. Em `setores/moavi/interface.mjs` saíram a prévia da proposta, o CSV e a impressão dela. Motor, leitor e `worker.mjs` não mudaram.
- **Testes:** teste "V453" em `testes/moavi-importacao.test.cjs` compara cada pessoa e dia com o PDF fictício ao importar, depois de Gerar escala e depois de reabrir; falhava antes. `rodar.js` verde antes e depois. Não testado com PDF real.
- **Decisão do Gerente:** na tabela, os dias úteis trabalhados continuam em branco (regra da V443); o horário do PDF fica guardado e aparece ao tocar no dia.
- **Para continuar:** o Manual da Escala de Setores (V343) é anterior à importação da Moavi; falta incluir esse assunto.

### 2027-01-01 — Setores V452 / Encarregados V238 — ChatGPT
- Assinatura institucional JCSOLUTIONS em ambos os aplicativos e na Central, com PNG transparente aprovado. Não altera motores, histórico, nuvem ou dados.
- PR #268; precache dos dois aplicativos atualizado; a integridade SHA-256 do Setores inclui o novo PNG. CI integral pendente antes da publicação.

**2026-12-21 — V426:** V425 ultrapassava a meta de operadores (7 → 8) no passo de cobertura. Correção localizada em `gerarSetoresCore` e inclusão de `testes/cobertura-minima-v426.test.cjs`: reproduziu 3 falhas na V425 e 5/5 aprovados na V426 com dados fictícios; `rodar.js` imprime diagnóstico se o recibo fictício não chegar, sem afrouxar a espera. CI real Playwright + Chromium, rápido, completo e Gabriel ainda pendente. Versões anteriores preservadas e index fixo idêntico. — ChatGPT

**2026-12-21 — V424:** Proteção do primeiro horário dos cargos essenciais, com substituição dentro da abertura e respeito ao horário escolhido. — ChatGPT

**2026-12-21 — V423:** Cobertura de abertura dos cargos essenciais no domingo, respeitando escolhas manuais e descanso. — ChatGPT

**2026-12-21 — V422 (PR #239):** Prioridade de cobertura para sexta e sábado na geração e na otimização. — ChatGPT

**2026-12-21 — V421 (PR #238):** Filtro de intermediários na seleção de domingos e balanço, com teste de navegador. — ChatGPT

### 2026-12-18 — Setores V409 — ChatGPT
- **O que mudou:** consolidação #213/#224/#226 sobre a V407, reposicionando as folgas pendentes/legadas e mantendo o rodízio dominical. Semana segunda–domingo; exatamente duas folgas; fixa opcional preservada. Seis dias na virada com aviso; sete nunca aceitos.
- **Testes:** regressões unitárias e de navegador incorporadas; CI integral pendente. Encarregados V237 e Supabase não alterados.
- **Para continuar:** confirmar checks verdes e autorização do Gerente antes da integração; atualizar manual externo e recuperar a parte antiga truncada desta passagem.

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

- **V426:** confirmar CI integral no SHA da PR (em especial a regressão de horário por função e o recibo do histórico fictício); somente fazer merge quando verde e verificar o deploy do endereço fixo. A causa exata do timeout de salvamento da V425 ainda deve ser confirmada pelo teste de integração; não alterar dados reais.

- **Integridade do diário:** a main V407 já continha um marcador literal de truncamento; recuperar o trecho antigo a partir de commits anteriores em uma revisão documental separada (não reconstruir por suposição).
- **V409 — consolidação #213/#224/#226:** código e regressões consolidados; conferir CI rápido, completo e Gabriel no SHA da nova PR, inclusive tabela/PDF, virada do mês e cobertura por turno. Manual externo no Claude Docs precisa de texto atualizado sobre a fixa opcional e o aviso de seis dias; não atualizado aqui. Merge apenas após aprovação do Gerente.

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

### 2026-12-15 — V401 — Abrir escala da nuvem

O histórico abre diretamente no Resumo e mostra a tabela do mês salvo, sem gerar outra escala. A abertura sinaliza carregamento, permite tentar novamente e não altera o histórico de outros meses quando a pendência não o inclui.

### 2026-12-15 — V402 — Liderança com a equipe

No Setores, a liderança passa a participar da mesma seleção e conta uma única vez na meta do domingo, sem mudar o cargo do cadastro. A geração tenta revezar a liderança sem substituir escolhas manuais, violar folgas ou perder a cobertura. Escolhas antigas de liderança são incorporadas à seleção ao abrir a escala e os resultados já salvos não são regenerados. Encarregados e o banco não mudam.

### 2026-12-16 — V403 — Seleção manual no balanço e férias

- Em Domingos, o usuário escolhe a equipe de cada balanço, em qualquer modo. Não há preenchimento automático, mínimo de pessoas ou exigência de incluir todos.
- A seleção é guardada com o mês. Férias programadas seguem fora da escala e aparecem como FÉRIAS na tabela mensal, inclusive no balanço.
- As regras de elegibilidade e 5×2 continuam ativas; sem alterações no Encarregados ou Supabase.
- O quadro separado de folgas da liderança não aparece mais em Domingos; a lista única e as regras de folga existentes foram mantidas.
- Em Domingos, cartões das pessoas de férias ficam vermelhos, com o rótulo FÉRIAS e sem permitir seleção nas datas do período.

### 2026-12-16 — V404 — Impressão da tabela mensal

- PDF mantém a tabela, o cabeçalho e a legenda em A4 paisagem, sem cartões de domingos e feriados, controles ou avisos de salvamento.
- Os totais de folgas de cada dia saem em uma folha separada, por semana, com a mesma contagem do Resumo.
- A tela, a escala e o salvamento permanecem iguais.

### 2026-12-16 — V405 — Proteção do rascunho

- Libera somente a reserva técnica do próprio app para o rascunho atual; se a quota continuar indisponível, tenta a cópia de recuperação no IndexedDB.
- Com acesso à filial validado, a falta de espaço na fila local não impede por si só o envio à nuvem; o app só confirma o envio direto quando recebe o recibo correto.

### 2026-12-17 — V407 — Folga de previsão do mês anterior

- Setores recalcula semanas inteiras do mês atual, sem importar folga projetada do mês anterior como já cumprida. Semanas atravessadas, feriados e rodízio de domingos mantêm o fluxo anterior.
- Teste: domingo 24 continua trabalhado; semana de 25 a 31 exibe só quinta e domingo, sem apagar a origem da projeção.
