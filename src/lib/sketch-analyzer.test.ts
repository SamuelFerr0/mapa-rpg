import { describe, expect, it } from 'vitest';
import {
  buildReferenceSketchPresets,
  evaluateFloorplanFidelity,
  extractFloorplanFromImageData,
} from './sketch-analyzer';
import { compileFloorplanIRToScene } from './floorplan-ir';
import { ASSET_CATEGORIES, POLYHAVEN_MODELS, searchAssetCatalog, UNIFIED_ASSET_CATALOG } from './asset-library';
import { REAL_ASSETS } from './map-generation';

describe('asset-library e exposição CC0', () => {
  it('expõe os 20 modelos CC0 locais e organiza assets em 8 categorias especializadas', () => {
    expect(ASSET_CATEGORIES).toHaveLength(8);
    expect(POLYHAVEN_MODELS).toHaveLength(20);
    expect(REAL_ASSETS).toHaveLength(20);
    expect(UNIFIED_ASSET_CATALOG.length).toBeGreaterThanOrEqual(70);

    for (const cat of ASSET_CATEGORIES) {
      expect(searchAssetCatalog(cat.id).length).toBeGreaterThan(0);
    }
    expect(searchAssetCatalog('lighting', 'poste').some((e) => e.assetId === 'street_lamp_01')).toBe(true);
    expect(searchAssetCatalog('vegetation', 'samambaia').some((e) => e.assetId === 'fern_02')).toBe(true);
  });
});

describe('sketch-analyzer e floorplan-ir', () => {
  const presets = buildReferenceSketchPresets();

  it('reconstrói fielmente sala única (2:1) com porta e janela sem inventar móveis', () => {
    const preset = presets[0];
    const ir = extractFloorplanFromImageData(preset.image, { maxGridSize: 60, targetLongestMeters: 20 });
    const fidelity = evaluateFloorplanFidelity(ir, preset.expected);

    expect(fidelity.roomCountMatch).toBe(true);
    expect(fidelity.doorMatch).toBe(true);
    expect(fidelity.windowMatch).toBe(true);
    expect(fidelity.objectCountMatch).toBe(true);
    expect(fidelity.aspectRatioError).toBeLessThanOrEqual(0.1);

    const scene = compileFloorplanIRToScene(ir, { cutawayMode: 'full' });
    expect(scene.objects.some((o) => o.kind === 'floor')).toBe(true);
    expect(scene.objects.some((o) => o.kind === 'door')).toBe(true);
    expect(scene.objects.some((o) => o.kind === 'window')).toBe(true);
    // Zero móveis inventados
    expect(scene.objects.filter((o) => o.kind === 'furniture' || o.kind === 'asset')).toHaveLength(0);
  });

  it('detecta dois cômodos separados por divisória interna e portas de conexão', () => {
    const preset = presets[1];
    const ir = extractFloorplanFromImageData(preset.image, { maxGridSize: 60, targetLongestMeters: 18 });
    const fidelity = evaluateFloorplanFidelity(ir, preset.expected);

    expect(ir.metrics.roomCount).toBe(2);
    expect(ir.metrics.partitionWallCount).toBeGreaterThanOrEqual(1);
    expect(ir.metrics.doorCount).toBeGreaterThanOrEqual(2);
    expect(fidelity.overallScore).toBeGreaterThanOrEqual(0.85);
    expect(ir.rooms.some((rm) => rm.connectedRoomIds.length > 0)).toBe(true);
  });

  it('segmenta planta com 3 cômodos, corredor, divisórias, janela e 2 móveis sem alucinar extras', () => {
    const preset = presets[2];
    const ir = extractFloorplanFromImageData(preset.image, { maxGridSize: 64, targetLongestMeters: 24 });
    const fidelity = evaluateFloorplanFidelity(ir, preset.expected);

    expect(ir.metrics.roomCount).toBe(3);
    expect(ir.metrics.corridorCount).toBe(1);
    expect(ir.metrics.partitionWallCount).toBeGreaterThanOrEqual(2);
    expect(ir.metrics.doorCount).toBeGreaterThanOrEqual(3);
    expect(ir.metrics.windowCount).toBeGreaterThanOrEqual(1);
    expect(ir.metrics.objectCount).toBe(2);
    expect(fidelity.overallScore).toBe(1);

    const scene = compileFloorplanIRToScene(ir, { cutawayMode: 'diorama', wallMaterial: 'stone', floorMaterial: 'tile' });
    const placedAssets = scene.objects.filter((o) => o.kind === 'asset' || o.kind === 'furniture');
    expect(placedAssets).toHaveLength(2);
    expect(placedAssets.some((o) => o.assetId === 'fern_02')).toBe(true);
    expect(placedAssets.some((o) => o.assetId === 'WoodenTable_01' || o.assetId === 'Sofa_01')).toBe(true);
  });
});
