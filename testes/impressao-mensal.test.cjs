'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

test('Setores: imprimir tabela limpa e totais de folgas em folha separada', async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
    await page.route('https://**', route => route.abort());
    await page.goto(pathToFileURL(process.env.ESCALA_HTML || path.join(__dirname, '../setores/index.html')).href);
    await page.locator('#comeceFechar:visible').click({ timeout: 1600 }).catch(() => {});
    await page.locator('[data-home-setor="FLV"]').evaluate(el => el.click());
    await page.locator('.is-abrir:visible').first().evaluate(el => el.click());
    await page.evaluate(() => {
      // Resultado sintético; nenhum roster nem acesso à nuvem.
      const byId = id => document.getElementById(id);
      const dias = Array.from({ length: 31 }, (_, i) => '<th>'+ (i+1) +'</th>').join('');
      const linhas = Array.from({ length: 5 }, (_, i) => '<tr><td>Pessoa exemplo '+(i+1)+'</td><td>Repositor</td><td>FLV</td>'+
        Array.from({ length: 31 }, (_, d) => '<td>'+(d===30?'DSR':'')+'</td>').join('')+'</tr>').join('');
      byId('tabelaEscala').innerHTML = '<thead><tr><th>Funcionário</th><th>Cargo</th><th>Setor</th>'+dias+
        '</tr></thead><tbody>'+linhas+'</tbody>';
      byId('tabelaCard').style.display = byId('domingosCard').style.display = 'block';
      byId('domingosArea').innerHTML = '<div class="sun-card">CARTAO SINTETICO</div>';
      byId('tabelaCard').insertAdjacentHTML('beforeend',
        '<div id="avisoTeste" class="v217-lembra falta">AVISO AMARELO <button>Baixar uma cópia</button></div>');
      ultimaEscala = { mes: 0, ano: 2027, setor: byId('setorSelecionado').value };
      folgasDaTabelaMensal = { mes: 0, ano: 2027, porDia: Array.from({ length: 32 }, (_, d) => d % 6) };
      window.print = () => { window.printSolicitado = true; };
      document.querySelector('[data-action="print"]').click();
    });
    await page.waitForFunction(() => window.printSolicitado === true, null, { timeout: 5000 });
    const aviso = page.locator('#avisoTeste');
    assert.equal(await aviso.isVisible(), true, 'o aviso continua na tela');
    assert.equal(await page.locator('#domingosCard').isVisible(), true);
    const folha = page.locator('#v404FolgasPrint');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.equal(await folha.isVisible(), false, 'o relatório separado é só para impressão');
    await page.emulateMedia({ media: 'print' });
    for (const selector of ['#printHead','#tabelaCard .section-title','#tabelaCard .v384-legenda-pdf','#tabelaEscala th:last-child'])
      assert.equal(await page.locator(selector).isVisible(), true, selector);
    for (const selector of ['#avisoTeste','#v217Lembrete','#domingosCard','#tabelaCard .actions','#otimizarFolgasArea','#validacao'])
      assert.equal(await page.locator(selector).isVisible(), false, selector);
    assert.equal(await page.locator('#tabelaEscala th:last-child').textContent(), '31');
    assert.equal(await page.locator('#tabelaEscala thead').evaluate(el => getComputedStyle(el).display), 'table-header-group');
    assert.equal(await folha.isVisible(), true);
    assert.equal(await folha.evaluate(el => getComputedStyle(el).breakBefore), 'page');
    assert.equal(await folha.locator('tbody tr').count(), 5);
    assert.equal(await folha.locator('tbody tr').first().locator('td').first().textContent(), '—');
    assert.equal(await folha.locator('[data-dia="6"] b').textContent(), '0');
    assert.equal(await folha.locator('[data-dia="31"] b').textContent(), '1');
    assert.deepEqual(await folha.locator('td[data-dia]').evaluateAll(els => els.map(el => +el.querySelector('b').textContent)),
      Array.from({ length: 31 }, (_, i) => (i+1)%6));
    if (process.env.ESCALA_PDF_TESTE)
      await page.pdf({ path: process.env.ESCALA_PDF_TESTE, preferCSSPageSize: true, printBackground: true });
    await page.evaluate(() => {
      folgasDaTabelaMensal.mes=1;
      window.dispatchEvent(new Event('beforeprint'));
    });
    assert.equal(await folha.isVisible(), false, 'não imprime totais de outro mês');
    await page.emulateMedia({ media: 'screen' });
    assert.equal(await aviso.isVisible(), true, 'o aviso volta a aparecer após a impressão');
  } finally {
    await browser.close();
  }
});
