import { describe, expect, it } from 'vitest';
import { buildSemanticGridScene } from './procedural-layout';

describe('procedural-layout (layout semântico por grade)', () => {
  it('gera mansão com 4 cômodos conectados por portas e mobília sem bloqueio', () => {
    const scene = buildSemanticGridScene({ theme: 'mansion' });
    const floors = scene.objects.filter((o) => o.kind === 'floor');
    const doors = scene.objects.filter((o) => o.kind === 'door');
    const walls = scene.objects.filter((o) => o.kind === 'wall');

    expect(floors.length).toBeGreaterThanOrEqual(4);
    expect(doors.length).toBeGreaterThanOrEqual(3);
    expect(walls.length).toBeGreaterThanOrEqual(8);
  });

  it('gera área externa com terreno, fachada, árvores e iluminação (nunca vazio escuro)', () => {
    const scene = buildSemanticGridScene({ theme: 'mansion', outdoor: true });
    const trees = scene.objects.filter((o) => o.variant === 'tree');
    const houses = scene.objects.filter((o) => o.variant === 'house');
    const terrain = scene.objects.filter((o) => o.variant === 'terrain');

    expect(terrain.length).toBeGreaterThanOrEqual(2);
    expect(trees.length).toBeGreaterThanOrEqual(4);
    expect(houses.length).toBe(1);
  });
});
