# Corregedoria — auditoria de dependências

Esta rotina técnica não altera Setores V450, Encarregados V237, PWA, Qwen, dados ou regra de negócio. Não gera nova versão de app.

- Em PRs e pushes para main, o workflow Testes roda a suíte já existente e a auditoria de dependências, em jobs independentes.
- O mesmo workflow executa uma rotina toda segunda às 07h37 UTC. Nessa execução, somente o job de auditoria roda.
- A auditoria dos testes usa o lockfile existente. A auditoria de runtime identifica as versões reais declaradas nos dois bundles HTML e nos dois arquivos PDF.js vendorizados, registra hashes SHA-256 dos dois PDF.js e exige que biblioteca e worker tenham a mesma versão.
- A auditoria npm do runtime usa um lockfile temporário por pacote/versão, apenas para metadados. Não instala/executa pacotes, não envia dados de loja, não atualiza dependências automaticamente e não altera o projeto.
- O nível alto/crítico faz o job falhar; os níveis inferiores continuam visíveis no resultado de npm audit. Erros no registry também são falhas da auditoria, não indicação de segurança confirmada.

## Comandos

```bash
node --test testes/dependencias-runtime.test.cjs
node ferramentas/auditar-dependencias.cjs --inventario
cd testes && npm audit --package-lock-only --audit-level=high --ignore-scripts
```

A auditoria runtime completa roda com `node ferramentas/auditar-dependencias.cjs` no CI Linux (precisa de acesso ao registry npm). O inventário não precisa de rede.

## Limites

A versão declarada é auditada contra os avisos do registry npm; dependências transitivas do lock temporário são resolvidas agora e podem não corresponder à composição histórica exata dos bundles. Isso não substitui SBOM completo, verificação de integridade de CDN, revisão de Edge Functions, ação sobre um alerta ou testes no app. A auditoria não afirma inexistência de vulnerabilidades. O inventário inicial é PDF.js 5.6.205 e Supabase JS 2.58.0, sem alteração de versões. O precache de Setores já valida SHA-256 em seus testes próprios.

— ChatGPT
