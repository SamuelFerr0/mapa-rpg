import { generateWorld } from '../core/WorldEngine';
import type { LocationDefinition } from '../schemas/LocationDefinition.schema';
import type { SceneTransition } from '../schemas/WorldBrief.schema';
import type { WorldDefinition } from '../schemas/WorldDefinition.schema';

export type WorldGenerationStatus = 'queued' | 'planning' | 'building' | 'rendering' | 'ready' | 'failed';

export interface CoordinatorState {
  status: WorldGenerationStatus;
  world: WorldDefinition | null;
  activeLocation: LocationDefinition | null;
  error: string | null;
}

export class CampaignWorldCoordinator {
  private state: CoordinatorState = {
    status: 'ready',
    world: null,
    activeLocation: null,
    error: null,
  };

  public getState(): CoordinatorState {
    return this.state;
  }

  public restoreWorld(world: WorldDefinition): CoordinatorState {
    const activeLocation = world.locations[world.activeLocationId] ?? Object.values(world.locations)[0] ?? null;
    this.state = {
      status: 'ready',
      world,
      activeLocation,
      error: null,
    };
    return this.state;
  }

  public async handleTransition(
    campaignId: string,
    transition: SceneTransition,
    campaignContext?: string,
    worldPlan?: import('../schemas/WorldPlan.schema').WorldPlan,
  ): Promise<CoordinatorState> {
    if (transition.action === 'none' || transition.action === 'stay') {
      return this.state;
    }

    try {
      this.state = { ...this.state, status: 'planning', error: null };
      this.state = { ...this.state, status: 'building' };

      const result = generateWorld({
        campaignId,
        transition,
        campaignContext,
        previousWorldState: this.state.world,
        worldPlan,
      });

      this.state = {
        status: 'ready',
        world: result.world,
        activeLocation: result.activeLocation,
        error: null,
      };
      return this.state;
    } catch (err) {
      this.state = {
        ...this.state,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Unknown world generation error',
      };
      return this.state;
    }
  }

  public applyPlayerModification(
    kind: 'add_prop' | 'remove_prop' | 'move_prop' | 'state_change',
    targetId: string,
    payload: Record<string, unknown>,
  ): void {
    if (!this.state.world || !this.state.activeLocation) return;
    const mod = {
      id: `mod-${Date.now()}`,
      kind,
      targetId,
      payload,
      timestamp: new Date().toISOString(),
    };
    const updatedLoc: LocationDefinition = {
      ...this.state.activeLocation,
      playerModifications: [...this.state.activeLocation.playerModifications, mod],
    };
    this.state = {
      ...this.state,
      activeLocation: updatedLoc,
      world: {
        ...this.state.world,
        locations: {
          ...this.state.world.locations,
          [updatedLoc.id]: updatedLoc,
        },
        updatedAt: new Date().toISOString(),
      },
    };
  }
}
