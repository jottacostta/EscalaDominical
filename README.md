# EscalaDominical

**V450 (proposta):** 5×2 estrito, máximo de cinco dias consecutivos mesmo na virada; duas folgas por semana, sem 6+3. — *ChatGPT*

**V427 (proposta):** cobertura dominical prioriza quem é das 06h e considera pessoas habilitadas para uma entrada oficial até 07h quando necessário, sem alterar vagas por cargo ou escolhas confirmadas. — *ChatGPT*

**V426 (produção, #243):** `Escala_de_Setores_V426.html` corrige a regressão V425: no modo Por cargo, a cobertura mínima usa as vagas já configuradas, troca somente pessoas elegíveis da mesma função quando necessário e não sobrescreve horários explícitos da V267. Mantém escolhas confirmadas, 5×2, rodízio e cobertura mínima dos demais modos. CI e GitHub Pages confirmados.

**V418 (proposta):** `Escala_de_Setores_V418.html` corrige a contagem na virada com histórico incompleto e evita DSR da liderança na segunda após o balanço.

**V417 (proposta):** `Escala_de_Setores_V417.html` equilibra abertura e fechamento no Automático e no Misto, preservando as escolhas manuais e os limites por cargo.

**V416 (proposta):** `Escala_de_Setores_V416.html` reúne a abertura leve do editor e a verificação do recibo da nuvem (reconciliação da PR #228 sobre a V414). V414 continua em produção até o deploy.
Projeto escala de setores — Supermercados Guanabara.

Cada arquivo `.html` é o app completo: é só abrir no navegador (funciona sem internet).

**Endereços fixos (GitHub Pages)** — cada gestão usa só o seu link, que sempre abre a versão mais nova:

- Escala de Setores: https://jottacostta.github.io/EscalaDominical/setores/
- Escala de Encarregados: https://jottacostta.github.io/EscalaDominical/encarregados/

`setores/index.html` e `encarregados/index.html` são **cópias da versão atual** de cada app (não redirecionam), para o endereço nunca mudar. A cada versão nova, copie o arquivo novo por cima do `index.html` da pasta (o teste automático avisa se esquecer). Endereços antigos com número de versão caem no `404.html`, que leva ao endereço fixo.

No Setores, a geração usa o motor 5×2; o 6×1 fica apenas no histórico. A semana conta de segunda a domingo, com duas folgas: domingo de descanso conta como uma; mantém uma fixa opcional e o motor distribui as demais. Seis dias consecutivos na virada só com aviso e preservação da fixa, nunca sete. No app de Encarregados, a regra dos domingos continua separada no 2×1.
As versões V292/V196 também têm uma área 🧪 para simular o 5×2 em memória, sem validade real e sem alterar a escala oficial, domingos, histórico, Excel ou dados guardados.

| Arquivo | O que é |
|---|---|
| `Escala_de_Setores_V451.html` | **Versão neste branch** da Escala de Setores |
| `Escala_2x1_encarregados_V237.html` | **Versão atual** da Escala de Encarregados |
| [`versoes_anteriores/`](versoes_anteriores/) | versões anteriores (V204–V450 e V150–V236), guardadas para comparação |
| [`CHANGELOG.md`](CHANGELOG.md) | o que mudou em cada versão |
| [`docs/INICIO_NOVA_CONVERSA.txt`](docs/INICIO_NOVA_CONVERSA.txt) | regras de continuidade para começar uma conversa nova com Manus, Claude ou ChatGPT/Codex |
| [`docs/PRD.md`](docs/PRD.md) | produto, usuários, requisitos e aceitação |
| [`docs/TRD.md`](docs/TRD.md) | arquitetura e requisitos técnicos |
| [`docs/FLUXOS.md`](docs/FLUXOS.md) | fluxos do usuário e erros |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | princípios visuais e componentes |
| [`docs/MODELO_DADOS.md`](docs/MODELO_DADOS.md) | dados, persistência e privacidade |
| [`docs/PLANO.md`](docs/PLANO.md) | frentes e critérios de conclusão |
| [`docs/PLANO_5x2.md`](docs/PLANO_5x2.md) | plano de ação da EC 141/2026 e transição para o regime 5×2 |
| [`docs/INVESTIGACAO_SIMULACAO_5x2.md`](docs/INVESTIGACAO_SIMULACAO_5x2.md) | investigação técnica e simulação das folgas em 42h e 40h |
| [`docs/RELATORIO_TESTE_5x2_INTERCALADO_V292_V196.md`](docs/RELATORIO_TESTE_5x2_INTERCALADO_V292_V196.md) | resultados da simulação de folgas intercaladas na área experimental, sem validade real |
| [`testes/`](testes/) | testes automáticos com dados fictícios (`cd testes && npm install && npm test`), incluindo a bateria exploratória do Gabriel com 100 perguntas (50 por app); rodam sozinhos no GitHub em todo Pull Request (aba **Actions** / “Checks” do PR) |
| Manuais de uso (Claude Docs) | [Manual do Encarregado](https://claude.ai/code/artifact/29a1157b-f657-465e-ae85-2eb06a58c726) · [Manual da Escala de Setores](https://claude.ai/code/artifact/9ed54c8f-d381-4733-a6f4-220f6282f197) · [Roteiro do Beta](https://claude.ai/code/artifact/ef9b9858-da19-4cbc-a0cc-663115b007e9) — com prints de dados fictícios |
| [`AGENTS.md`](AGENTS.md) | regras do projeto para assistentes de IA (Manus, Claude e ChatGPT/Codex) |
| [`docs/PASSAGEM.md`](docs/PASSAGEM.md) | **passagem de bastão** entre Manus, Claude e ChatGPT/Codex: estado atual, mapa do código, armadilhas, diário e pendências |
| [`docs/CHATGPT_COPILOTO.md`](docs/CHATGPT_COPILOTO.md) | passo a passo para ligar o ChatGPT ao GitHub e trabalhar em dupla com o Claude |

O histórico de mudanças de cada versão também fica no comentário `HISTÓRICO DE VERSÕES` no topo de cada arquivo.

O histórico de cada mês é guardado em `Historico_<Setor>_<mês>_<ano>.json` (ex.: `Historico_Frente_de_Loja_11_2026.json`). No mês seguinte, abra esse arquivo em ⋮ → Abrir histórico guardado. Na Escala de Setores o arquivo leva também o quadro da loja inteira (com tempo de serviço e situação) e a seção “Funcionários por tempo de serviço” daquele mês (setor e loja): aberto num aparelho novo, tudo volta. Na Escala de Setores, ⋮ → Relatório do ano (por pessoa) junta esses arquivos e mostra quantos domingos e feriados cada pessoa trabalhou.

**Privacidade:** a planilha do RH e os históricos têm dados de funcionários. Não coloque esses arquivos no repositório (o `.gitignore` já bloqueia `*.xlsx` e `Historico_*.json`).

**Créditos:** as figuras coloridas dos apps são do [Noto Emoji](https://github.com/googlefonts/noto-emoji) (© Google, licença Apache 2.0), embutidas nos arquivos para funcionar sem internet.
