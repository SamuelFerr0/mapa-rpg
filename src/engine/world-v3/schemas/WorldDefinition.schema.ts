import { z } from 'zod';
import { LocationDefinitionSchema } from './LocationDefinition.schema';

export const WorldDefinitionSchema = z.object({
  schemaVersion: z.literal(3),
  id: z.string(),
  campaignId: z.string(),
  name: z.string(),
  seed: z.string(),
  activeLocationId: z.string(),
  locations: z.record(z.string(), LocationDefinitionSchema),
  updatedAt: z.string(),
});
export type WorldDefinition = z.infer<typeof WorldDefinitionSchema>;
