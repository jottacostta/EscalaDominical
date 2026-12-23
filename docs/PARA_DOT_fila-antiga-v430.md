# Para o Dot — fila antiga sobre a V430 (ordem aprovada por Jonatas em 23/12/2026)

Main atual: V430, produção confirmada. Fila aberta: #210, #211, #212, #215 (rascunhos, bases antigas).
Ordem aprovada pelo dono: fechar #215/#211 → #210 como V431 → restante do #212.
Merge e fechamento de cada PR só com autorização pontual do dono, um por um. Não mergear nada por conta própria.

## 1. Confirmar e fechar #215 e #211 (sem merge)

- **#215 (V397, Editar equipe mais rápido):** a auditoria indica que entrou via #228/#234 na V416, e `testes/otimizar-folgas.test.cjs` na main já verifica abrir o editor com zero cálculos automáticos e calcular só no botão. Confirme se restou algo do #215 fora da main. Se não restou, avise o dono para ele autorizar o fechamento sem merge.
- **#211 (V393, ordem alfabética por cargo):** a ordenação foi extraída para a main pelo #214 (V396). Confirme se a tabela mensal e a impressão da V430 ordenam por cargo e alfabeticamente como o #211 previa. Se sim, avise o dono para autorizar o fechamento sem merge; se falta algum trecho, aponte exatamente qual.

## 2. #210 reconciliado como V431

- Reconciliar o #210 (salvamento automático na nuvem) sobre a main V430, gerando a **V431**.
- Trazer só o que falta: após o primeiro salvamento autorizado, novas gerações e otimizações enviadas sem outro clique, com fila offline e cópia de segurança quando não houver espaço local.
- Não reintroduzir o que já existe: salvar/reabrir na nuvem (V399/V401) e verificação do recibo (V416) já estão na main.
- Rodar a suíte completa antes e depois; CI verde na base V430.
- PR em rascunho, sem merge: o dono autoriza o merge pontualmente depois de ver o CI verde.

## 3. Restante do #212 (depois da V431 mergeada)

- A regra das duas folgas no 5×2 já foi consolidada/superada pelo motor atual (V409→V430): não trazer de volta.
- Avaliar só o restante: aviso quando matrículas não constam no cadastro de referência da filial e o passo de teste da pendência FPRE815 no banco local.
- Se o aviso já existir na main, avisar o dono para fechar o #212 sem merge. Se não existir, preparar como **V432** sobre a V431, CI verde, rascunho, merge só com autorização pontual.

## Regras que continuam valendo

- Uma versão por vez; se a main andar durante o trabalho, reconciliar de novo antes de pedir merge.
- Nenhum merge, deploy ou migração sem autorização pontual do dono para aquela ação.
- Sem dados reais de funcionários em testes, logs ou commits.
