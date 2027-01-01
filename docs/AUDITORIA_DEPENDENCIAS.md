# Corregedoria — auditoria de dependências

A auditoria semanal é uma rotina técnica. A primeira execução detectou a CVE-2026-16633 no PDF.js 5.6.205 utilizado pelo Setores V450. A proposta V451 atualiza biblioteca e worker para 6.2.108; Encarregados V237, Qwen, dados e regras de escala permanecem inalterados.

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

A versão declarada é auditada contra os avisos do registry npm; dependências transitivas do lock temporário são resolvidas agora e podem não corresponder à composição histórica exata dos bundles. Isso não substitui SBOM completo, verificação de integridade de CDN, revisão de Edge Functions, ação sobre um alerta ou testes no app. A auditoria não afirma inexistência de vulnerabilidades. O inventário inicial detectou PDF.js 5.6.205 e Supabase JS 2.58.0. A versão 6.2.108 do PDF.js é a primeira corrigida indicada pelo fornecedor: https://github.com/mozilla/pdf.js/security/advisories/GHSA-hq66-cqwq-w95j. O pacote npm oficial desta versão tem integridade SHA-512 `sha512-YxFb+SQcodN2rnX9Tn3dHYlqfb7NjlzzfONPpJd+AKoKtUjEdevTfbC07d5TcczzOK6261auRkP/M8OBHs9vFQ==`; foram usados os dois arquivos `legacy/build/` assim como na versão anterior. O leitor Moavi continua com isEvalSupported desativado e define enableScripting como falso. A V451 regenera o manifesto e cache PWA. Supabase JS permanece em 2.58.0. O precache de Setores já valida SHA-256 em seus testes próprios.

— ChatGPT
