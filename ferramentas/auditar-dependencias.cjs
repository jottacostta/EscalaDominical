'use strict';
// Corregedoria: inventário de dependências de produção sem executar os apps.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');

function versionPdf(source, label) {
  const versions = [...source.matchAll(/^\s*\* pdfjsVersion = (\d+\.\d+\.\d+)\s*$/gm)];
  if (versions.length !== 1) throw new Error(`Versão PDF.js ausente ou ambígua em ${label}`);
  return versions[0][1];
}

function versionSupabase(source, label) {
  const versions = [...source.matchAll(/^\s*var SUPA_CDN = 'https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@(\d+\.\d+\.\d+)\/dist\/umd\/supabase\.min\.js';\s*$/gm)];
  if (versions.length !== 1) throw new Error(`Versão exata do Supabase ausente ou ambígua em ${label}`);
  return versions[0][1];
}

function readRuntimeInventory(read = file => fs.readFileSync(path.join(ROOT, file))) {
  const pdfFiles = ['setores/moavi/vendor/pdf.min.mjs', 'setores/moavi/vendor/pdf.worker.min.mjs'];
  const pdf = pdfFiles.map(file => {
    const bytes = read(file);
    return { file, version: versionPdf(String(bytes), file), sha256: createHash('sha256').update(bytes).digest('hex') };
  });
  if (pdf[0].version !== pdf[1].version) throw new Error('Versões do PDF.js e worker são diferentes.');
  const supabase = ['setores/index.html', 'encarregados/index.html'].map(file => ({
    file, version: versionSupabase(String(read(file)), file),
  }));
  return [
    { package: 'pdfjs-dist', version: pdf[0].version, assets: pdf },
    ...[...new Set(supabase.map(asset => asset.version))].map(version => ({
      package: '@supabase/supabase-js', version,
      assets: supabase.filter(asset => asset.version === version),
    })),
  ];
}

// O lock temporário consulta somente metadados do registry npm, não instala
// nem executa o código dos pacotes. As dependências diretas correspondem
// às versões encontradas; as transitivas são resolvidas agora e não provam
// a composição exata de um bundle minificado já publicado.
function auditOne(entry) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'escala-audit-'));
  try {
    fs.writeFileSync(path.join(temp, 'package.json'), JSON.stringify({
      name: 'escala-audit-runtime', version: '1.0.0', private: true,
      dependencies: { [entry.package]: entry.version },
    }));
    console.log(`Auditoria npm: ${entry.package}@${entry.version}`);
    for (const args of [
      ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'],
      ['audit', '--package-lock-only', '--audit-level=high', '--ignore-scripts'],
    ]) {
      const result = spawnSync('npm', args, { cwd: temp, stdio: 'inherit', timeout: 180000 });
      if (result.error) throw result.error;
      if (result.status !== 0) return false;
    }
    return true;
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function main() {
  const inventory = readRuntimeInventory();
  console.log(JSON.stringify(inventory, null, 2));
  if (process.argv.includes('--inventario')) return;
  let ok = true;
  for (const entry of inventory) {
    if (!auditOne(entry)) ok = false;
  }
  if (!ok) {
    console.error('Auditoria de dependências encontrou risco alto/crítico ou falhou; revisar os logs, sem atualizar versões automaticamente.');
    process.exitCode = 1;
  }
}

module.exports = { versionPdf, versionSupabase, readRuntimeInventory };
if (require.main === module) main();
