#!/usr/bin/env node
/**
 * Sincroniza catálogo de modelos/texturas CC0 da API pública da Poly Haven.
 * Uso:
 *   node scripts/sync-cc0-assets.mjs --type=models --limit=20
 *   node scripts/sync-cc0-assets.mjs --type=textures --category=wood --limit=15
 *
 * Não requer chave de API. Respeita os Termos da Poly Haven enviando User-Agent único.
 * Gera um manifesto JSON enxuto em docs/asset-sync-manifest.json sem engordar public/assets.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const USER_AGENT = 'ForjaDeMapasRPG/1.0 (https://mapa-rpg.vercel.app; CC0 RPG map builder)';

function getArg(name, fallback) {
  const prefix = `--${name}=`;
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const assetType = getArg('type', 'models');
const category = getArg('category', '');
const limit = Math.max(1, Math.min(100, Number(getArg('limit', '20')) || 20));
const outFile = resolve(process.cwd(), getArg('out', 'docs/asset-sync-manifest.json'));

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ao consultar ${url}`);
  }
  return res.json();
}

async function main() {
  const qs = new URLSearchParams({ type: assetType });
  if (category) qs.set('categories', category);
  const catalogUrl = `https://api.polyhaven.com/assets?${qs.toString()}`;
  console.log(`[sync-cc0-assets] Consultando ${catalogUrl}`);

  const assets = await fetchJson(catalogUrl);
  const entries = Object.entries(assets).slice(0, limit);

  const manifest = {
    source: 'Poly Haven (CC0)',
    generatedAt: new Date().toISOString(),
    type: assetType,
    category: category || 'all',
    items: entries.map(([id, meta]) => ({
      id,
      name: meta.name ?? id,
      categories: Array.isArray(meta.categories) ? meta.categories : [],
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      dimensions: meta.dimensions ?? null,
      license: 'CC0',
      filesEndpoint: `https://api.polyhaven.com/files/${id}`,
    })),
  };

  writeFileSync(outFile, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`[sync-cc0-assets] Manifesto salvo em ${outFile} (${manifest.items.length} itens).`);
}

main().catch((err) => {
  console.error('[sync-cc0-assets] Erro:', err);
  process.exit(1);
});
