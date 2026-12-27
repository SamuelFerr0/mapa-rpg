import type { BiomeType } from '../schemas/WorldBrief.schema';

export interface CityStreetTemplate {
  id: string;
  name: string;
  preferredBiomes: BiomeType[];
  /** Ruas em coordenadas relativas à praça (metros) */
  branches: Array<{
    kind: 'main_road' | 'secondary_path';
    width: number;
    points: Array<[number, number]>;
  }>;
}

/**
 * Malhas viárias compactas inspiradas em centros medievais reais (cruzamento comercial,
 * anel murado e porto costeiro). Permitem cidades orgânicas com travessas e quarteirões
 * sem depender de chamadas de rede em tempo de execução.
 */
export const CITY_TEMPLATES: CityStreetTemplate[] = [
  {
    id: 'crossroads_market',
    name: 'Encruzilhada Comercial',
    preferredBiomes: ['plains', 'rural', 'temperate_forest', 'urban', 'valley'],
    branches: [
      { kind: 'secondary_path', width: 3.4, points: [[0, -58], [2, -28], [0, 0], [-2, 28], [0, 58]] },
      { kind: 'secondary_path', width: 3.0, points: [[-34, -22], [0, -24], [34, -22]] },
      { kind: 'secondary_path', width: 3.0, points: [[-34, 22], [0, 24], [34, 22]] },
    ],
  },
  {
    id: 'walled_ring',
    name: 'Anel Murado',
    preferredBiomes: ['urban', 'mountainous', 'rocky', 'blighted', 'snowy'],
    branches: [
      { kind: 'secondary_path', width: 3.2, points: [[0, -52], [0, 0], [0, 52]] },
      { kind: 'secondary_path', width: 2.8, points: [[-28, -28], [0, -34], [28, -28], [34, 0], [28, 28], [0, 34], [-28, 28], [-34, 0], [-28, -28]] },
    ],
  },
  {
    id: 'coastal_port',
    name: 'Porto Costeiro',
    preferredBiomes: ['coast', 'swamp'],
    branches: [
      { kind: 'secondary_path', width: 3.4, points: [[-22, -48], [-18, -12], [0, 0], [24, 18], [46, 26]] },
      { kind: 'secondary_path', width: 3.0, points: [[0, 0], [0, -32], [28, -32]] },
    ],
  },
];

export function pickCityTemplate(biome: BiomeType, rng: () => number): CityStreetTemplate {
  const matches = CITY_TEMPLATES.filter((t) => t.preferredBiomes.includes(biome));
  const pool = matches.length > 0 ? matches : CITY_TEMPLATES;
  return pool[Math.floor(rng() * pool.length)] ?? CITY_TEMPLATES[0];
}
