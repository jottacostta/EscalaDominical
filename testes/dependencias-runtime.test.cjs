'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { versionPdf, versionSupabase, readRuntimeInventory } = require('../ferramentas/auditar-dependencias.cjs');

test('inventário das dependências reais dos dois apps está completo', () => {
  const inventory = readRuntimeInventory();
  assert.equal(inventory[0].package, 'pdfjs-dist');
  assert.equal(inventory[0].assets.length, 2);
  assert.match(inventory[0].version, /^\d+\.\d+\.\d+$/);
  assert.ok(inventory[0].assets.every(asset => /^[a-f0-9]{64}$/.test(asset.sha256)));
  const supabase = inventory.filter(entry => entry.package === '@supabase/supabase-js').flatMap(entry => entry.assets);
  assert.deepEqual(supabase.map(asset => asset.file).sort(), ['encarregados/index.html', 'setores/index.html']);
});

test('versão de PDF.js ausente, ambígua ou divergente falha de forma fechada', () => {
  assert.throws(() => versionPdf('arquivo sem versão', 'fixture'), /ausente/);
  assert.throws(() => versionPdf(' * pdfjsVersion = 1.2.3\n * pdfjsVersion = 2.3.4', 'fixture'), /ambígua/);
  assert.throws(() => readRuntimeInventory(file => Buffer.from(
    file.includes('worker') ? ' * pdfjsVersion = 2.3.4' : ' * pdfjsVersion = 1.2.3'
  )), /diferentes/);
});

test('Supabase exige versão numérica exata e URL esperada', () => {
  const source = version => `var SUPA_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${version}/dist/umd/supabase.min.js';`;
  assert.equal(versionSupabase(source('2.58.0'), 'fixture'), '2.58.0');
  assert.throws(() => versionSupabase(source('latest'), 'fixture'), /ausente/);
  assert.throws(() => versionSupabase(source('2.58.0').replace('cdn.jsdelivr.net', 'example.invalid'), 'fixture'), /ausente/);
  assert.throws(() => versionSupabase(source('2.58.0') + '\n' + source('2.59.0'), 'fixture'), /ambígua/);
});

test('inventário cobre versões diferentes dos dois apps sem unir as auditorias', () => {
  const fixture = file => Buffer.from(file.endsWith('.mjs')
    ? ' * pdfjsVersion = 1.2.3'
    : `var SUPA_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${file.startsWith('setores') ? '2.58.0' : '2.59.0'}/dist/umd/supabase.min.js';`);
  const inventory = readRuntimeInventory(fixture);
  assert.deepEqual(inventory.map(entry => entry.version), ['1.2.3', '2.58.0', '2.59.0']);
});
