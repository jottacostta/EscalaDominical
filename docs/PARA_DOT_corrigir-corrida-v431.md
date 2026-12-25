# Para o Dot — corrigir a corrida do salvamento automático (V431) antes do merge do #212

Pedido preparado em 24/12/2026 a partir da auditoria autorizada por Jonatas. O merge do #212 (V432) está segurado por decisão dele até esta correção. Merge de qualquer PR só com autorização pontual do dono.

## O que falhou

- CI pós-merge da main V431 (commit `1d5427e`), workflow Testes #876, job Playwright + Chromium: https://github.com/jottacostta/EscalaDominical/actions/runs/51598173158/job/159480028185
- Único step falhado: "Validar proteção do rascunho com pouco espaço". Suíte completa e Gabriel 100 passaram. Sem timeout.
- Teste: `V431: gerações e otimização salvam somente após autorização da filial, com fila offline` (`testes/nuvem-fila.test.cjs:140`), assert na linha 218:
  `assert.deepEqual(ot.depois, ot.atual)` — o plano dentro do payload enviado à nuvem (`envios[4].p_payload.resultado.motor5x2.designadas`) difere do plano atual na tela (`motor5x2.plano().designadas`) em quase todas as datas de 01/12/2026 a 02/01/2027. Exemplo: 25/12 existe no payload enviado (`[5,3,1]`) e não existe no plano atual.
- Intermitente: o mesmo código passou no CI do PR #210 (10:33) e no CI do #212 sobre a mesma main (11:37), e falhou na main (11:11).

## Causa provável (auditoria)

Corrida entre a otimização de folgas e o salvamento automático da V431: ou o salvamento enviou um plano intermediário antes de a otimização fechar o plano final, ou o plano mudou depois do envio sem reenvio imediato. Nas duas leituras, a nuvem pode ficar com uma escala diferente da que o usuário vê, pelo menos até um próximo salvamento. Não tratar como "só flakiness do teste" sem provar.

## Correção pedida

1. O salvamento automático só dispara depois que a otimização termina e o plano está fechado/estável, enviando um retrato (snapshot) desse plano final — nunca um estado intermediário.
2. Se o plano mudar depois de um envio, reenviar o plano novo automaticamente (a fila guarda o estado mais recente), sem depender de outro clique.
3. Não enfraquecer o assert da linha 218: payload enviado tem que ser igual ao plano atual. Se o teste precisar esperar estabilidade, esperar o plano parar de mudar e o envio correspondente chegar, mantendo a comparação.
4. Provar a correção rodando `testes/nuvem-fila.test.cjs` repetidas vezes (a falha é intermitente; uma passada só não prova).
5. Rodar a suíte completa antes e depois, como de costume.

## Onde corrigir

- Preferência do auditor: correção como nova versão sobre a main V431, e o #212 reconcilia/renumera depois. Se preferir corrigir dentro do próprio #212, avise o dono antes — a decisão é dele.
- PR em rascunho, sem merge: o dono autoriza o merge pontualmente depois do CI verde.
- Sem dados reais de funcionários em testes, logs ou commits.
