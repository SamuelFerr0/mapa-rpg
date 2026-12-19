import { describe, expect, it } from 'vitest';
import {
  buildCoopMasterPrompt,
  createCoopCampaignState,
  getPlayersAtLocation,
  getVisibleMessagesForPlayer,
  moveCoopPlayerToLocation,
} from './coop-engine';

describe('coop-engine (campanha com amigos e IA como mestre)', () => {
  it('separa jogadores em locais diferentes sem vazar mensagens/descobertas entre grupos', () => {
    let state = createCoopCampaignState('room-1', 'Mistério da Mansão', 'investigation');
    state.players = {
      u1: { userId: 'u1', characterName: 'Elena', locationId: 'mansao', position: { x: 0, y: 0, z: 0 }, rotationY: 0, health: 18, maxHealth: 20 },
      u2: { userId: 'u2', characterName: 'Marcus', locationId: 'jardim', position: { x: 2, y: 0, z: 4 }, rotationY: 0, health: 20, maxHealth: 20 },
    };

    state.messages.push(
      {
        id: 'm1',
        senderId: 'gm',
        senderName: 'Narrador',
        role: 'assistant',
        channel: 'ic',
        locationId: 'mansao',
        content: 'Elena encontra uma passagem secreta atrás da estante.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'm2',
        senderId: 'gm',
        senderName: 'Narrador',
        role: 'assistant',
        channel: 'ic',
        locationId: 'jardim',
        content: 'Marcus ouve passos perto do portão de ferro.',
        createdAt: new Date().toISOString(),
      },
    );

    const elenaMsgs = getVisibleMessagesForPlayer(state, 'u1');
    const marcusMsgs = getVisibleMessagesForPlayer(state, 'u2');

    expect(elenaMsgs.map((m) => m.id)).toEqual(['m1']);
    expect(marcusMsgs.map((m) => m.id)).toEqual(['m2']);

    const promptMansao = buildCoopMasterPrompt(state, 'mansao', [{ characterName: 'Elena', action: 'Entro na passagem' }]);
    expect(promptMansao).toContain('Elena');
    expect(promptMansao).not.toContain('Marcus');

    // Marcus se reúne com Elena na mansão
    state = moveCoopPlayerToLocation(state, 'u2', 'mansao');
    expect(getPlayersAtLocation(state, 'mansao')).toHaveLength(2);
  });
});
