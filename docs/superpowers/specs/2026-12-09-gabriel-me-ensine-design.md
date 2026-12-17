# V382 — "Não era isso? Me ensine" no Gabriel (Setores)

> **Renumerado para V383 em 10/12/2026:** a V382 virou a das folgas (PR #207). Este desenho continua valendo; onde diz V382, leia V383, em cima da V382 das folgas.


Desenho curto. Assinado: Claude. Data: 09/12/2026.

## Para que serve

O dono quer treinar o Gabriel com frases reais. Hoje o Gabriel não guarda nenhuma pergunta, por privacidade.
O botão deixa quem usa o Setores mandar, por vontade própria, a frase que o Gabriel não entendeu ou respondeu errado.
Com essa lista, o Claude ensina frases novas às regras locais (V379 e anteriores) e coloca exemplos no Qwen (V381).

- **Objetivo:** juntar frases reais com o que a pessoa queria saber, sem nenhum dado pessoal.
- **Fora do escopo:**
  - o Gabriel aprender sozinho;
  - fine-tuning;
  - tela para ler a lista (o dono pede ao Claude numa conversa);
  - o Encarregados.
- **Seria um fracasso se:**
  - nome de funcionário ou matrícula sair do aparelho;
  - o botão atrapalhar a conversa;
  - aparecer um botão que não funciona (por exemplo, sem código do setor).

## Caminhos considerados

1. **Tabela no Supabase, liberada pela mesma trava do Qwen (escolhido pelo dono).** Fica tudo num lugar só, nada se perde e não dá trabalho para quem usa. Precisa de migração.
2. **Mensagem pronta para o WhatsApp do dono.** Não muda nada no servidor, mas depende de a pessoa enviar, o dono junta tudo à mão e o número dele ficaria no código.
3. **Tabela e uma Edge Function nova.** Faz o mesmo que o caminho 1 com mais peças. Descartado.

## Decisões do dono

- O que se envia: a **frase** e a linha opcional **"O que você queria saber?"** (opção B).
- Onde fica: no Supabase, só para quem entrou com o código do setor (caminho 1).

## Decisões do Claude (o dono pode corrigir)

**Tela (regra de ouro: uma criança de 10 anos entende)**
- Embaixo de **cada resposta** do Gabriel aparece um botão pequeno: **"🙋 Não era isso? Me ensine"**.
  - Não aparece na saudação, nem no aviso "Vou pensar melhor…", nem nas respostas do próprio "Me ensine".
- Só aparece se o aparelho tem sessão de código do setor. Sem código, não há botão.
- Ao tocar, abre ali mesmo:
  - um campo "O que você queria saber? (pode deixar em branco)", com até 200 letras;
  - os botões **Enviar** e **Cancelar**.
- Depois de enviar, o Gabriel responde: "Obrigado! Vou aprender essa. 💪" e o botão daquela resposta some.

**Privacidade**
- Antes de enviar, o app troca, na frase, na linha opcional e no trecho da resposta:
  - o nome completo e o primeiro nome (com 3 letras ou mais) de cada pessoa da equipe carregada por **[pessoa]**, sem diferenciar maiúscula nem acento;
  - as matrículas da equipe por **[matrícula]**.
- **O que vai para a tabela:**
  - a frase, até 200 letras;
  - o que a pessoa queria saber, até 200 letras;
  - os primeiros 300 caracteres da resposta do Gabriel, sem HTML;
  - a versão do app;
  - o setor (escopo da sessão).
- **O que não vai:** o PIN, o código, o aparelho e a escala. O `usuario` (uid anônimo) fica só para contar o limite.

**Servidor (migração, só com o aval do dono)**
- Tabela `private.gabriel_ensino`:
  - colunas `id`, `criado_em`, `usuario`, `escopo`, `frase`, `queria`, `resposta`, `versao`;
  - RLS ligado e acesso revogado para `anon` e `authenticated`.
- Função `public.gabriel_ensinar(p_frase, p_queria, p_resposta, p_versao) returns text`, do tipo security definer, com `search_path ''` e execute só para `authenticated`:
  - devolve `sem-codigo` se o aparelho não tem sessão de código nos últimos 30 dias (mesma regra de `gabriel_qwen_liberar`);
  - devolve `limite` acima de 20 envios em 24 h por aparelho;
  - devolve `invalido` se a frase estiver vazia ou o texto passar do tamanho;
  - nos outros casos devolve `ok`.
- A cada envio, a própria função apaga as linhas com mais de 180 dias. Não precisa de agendador.

**Sem internet**
- O envio fica numa fila no aparelho (`localStorage`, até 10 itens), já com os nomes trocados.
- A fila é enviada quando a internet voltar ou quando o app abrir de novo.
- O Gabriel agradece do mesmo jeito.

**Testes**
- Playwright com o RPC simulado:
  - o botão some sem código;
  - os nomes e a matrícula são trocados antes do envio;
  - o campo opcional pode ficar vazio;
  - funcionam o limite e a falta de internet, com a fila enviada depois;
  - a escala não muda.
- No Supabase, depois de aplicar a migração: a função chamada como `anon` é recusada, e a tabela não pode ser lida pela API.

## Fica para quem constrói

- Nomes internos, CSS e onde exatamente encaixar o código no V382.
- Versionamento conforme o AGENTS.md: V381 vira `versoes_anteriores/`, criar a V382 e `setores/index.html`, com HISTÓRICO e rodapé.
- A V382 nasce em cima da V381 (PR #204, ainda não mergeado). PR novo, empilhado, ou no mesmo PR: decidir no plano.
