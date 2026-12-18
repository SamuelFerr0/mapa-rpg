import { describe, expect, it } from 'vitest';
import type { Character } from '@/types';
import {
  buildCharacterImagePrompt,
  clampTokenFraming,
  createCharacterVisualProfile,
  parseAppearanceFromDescription,
  parseVisualFromAttributes,
  resolveCharacterMapTokenMode,
  serializeVisualToAttributes,
} from './character-visuals';

function makeChar(overrides?: Partial<Character>): Character {
  return {
    id: 'char-1',
    owner_id: 'user-1',
    name: 'Lyra',
    description: 'Elfa arqueira de cabelos prateados longos, olhos verdes, manto verde e arco',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    attributes: { forca: 1, agilidade: 3, intelecto: 2, presenca: 2, vigor: 1 },
    inventory: [],
    is_npc: false,
    is_visible: true,
    created_at: '2026-12-18T00:00:00Z',
    updated_at: '2026-12-18T00:00:00Z',
    ...overrides,
  };
}

describe('character-visuals', () => {
  it('interpreta raça, cabelos, olhos, roupas, equipamentos e traços especiais a partir da descrição PT-BR', () => {
    const appearance = parseAppearanceFromDescription(
      'Elfa jovem de pele clara, cabelos prateados longos, olhos verdes, capa verde, arco e cicatriz no rosto',
      'Arqueira',
    );
    expect(appearance.species).toBe('elfo');
    expect(appearance.apparentAge).toBe('jovem');
    expect(appearance.hairStyle).toBe('longo');
    expect(appearance.hairColor).toBe('#cfd4db');
    expect(appearance.eyeColor).toBe('#3f9c63');
    expect(appearance.primaryColor).toBe('#284a36');
    expect(appearance.equipment).toContain('arco');
    expect(appearance.specialTraits).toContain('cicatriz');
  });

  it('limita enquadramento de token com segurança (zoom e deslocamentos)', () => {
    const framing = clampTokenFraming({ zoom: 9, offsetX: -5, offsetY: 3, shape: 'medallion', ringColor: '#ffaa00' });
    expect(framing.zoom).toBe(2.5);
    expect(framing.offsetX).toBe(-1);
    expect(framing.offsetY).toBe(1);
    expect(framing.shape).toBe('medallion');
    expect(framing.ringColor).toBe('#ffaa00');
  });

  it('serializa e recupera perfil visual nos atributos e distingue modo uploaded vs original', () => {
    const originalProfile = createCharacterVisualProfile('Mago idoso de barba branca e oculos', 'Mago');
    const serialized = serializeVisualToAttributes({ forca: 0, intelecto: 4 }, originalProfile);
    const parsed = parseVisualFromAttributes(serialized);
    expect(parsed?.appearance.specialTraits).toContain('barba');
    expect(parsed?.appearance.specialTraits).toContain('oculos');

    const origMode = resolveCharacterMapTokenMode(makeChar({ attributes: serialized }));
    expect(origMode.mode).toBe('original_procedural');
    expect(origMode.hasReferenceImage).toBe(false);

    const uploadedProfile = createCharacterVisualProfile('Retrato fornecido', 'Investigador', {
      mode: 'uploaded',
      referenceImageUrl: 'https://example.com/hero.png',
      rightsConfirmed: true,
      framing: { zoom: 1.4, offsetX: 0.1, offsetY: -0.2, shape: 'medallion' },
    });
    const uploadedAttrs = serializeVisualToAttributes({ intelecto: 3 }, uploadedProfile);
    const upMode = resolveCharacterMapTokenMode(makeChar({ portrait_url: 'https://example.com/hero.png', attributes: uploadedAttrs }));
    expect(upMode.mode).toBe('uploaded_reference');
    expect(upMode.hasReferenceImage).toBe(true);
    expect(upMode.framing.shape).toBe('medallion');
  });

  it('gera prompt estruturado para criação visual fiel do personagem original', () => {
    const app = parseAppearanceFromDescription('Tiefling de olhos dourados e armadura vermelha com espada', 'Paladino');
    const prompt = buildCharacterImagePrompt('Kael', 'Paladino', 'Ex-cavaleiro exilado', app);
    expect(prompt).toContain('Kael');
    expect(prompt).toContain('tiefling');
    expect(prompt).toContain('espada');
  });
});
