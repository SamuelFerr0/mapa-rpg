import { useState, useCallback } from 'react';
import { Dice6, Plus, Minus, Send, Play } from 'lucide-react';
import { useRoomRealtime } from '@/hooks/useRoomRealtime';
import { useStore } from '@/store/gameStore';
import { rollDice, formatRollResult } from '@/lib/dice';
import { getSupabase } from '@/lib/supabase';

const DICE_TYPES = [
  'd4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', 'd30', 'd24', 'd16', 'd14', 'fate', 'percentile',
];

export default function DicePanel({ roomId }: { roomId: string }) {
  const [diceType, setDiceType] = useState('d20');
  const [quantity, setQuantity] = useState(1);
  const [modifier, setModifier] = useState(0);
  const [advantage, setAdvantage] = useState(false);
  const [disadvantage, setDisadvantage] = useState(false);
  const [explosive, setExplosive] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState<any[]>([]);

  const { sendEvent, connected } = useRoomRealtime(
    roomId,
    { user_id: 'local', user_name: 'Você', user_role: 'player' } as any,
    () => {},
    () => {}
  );

  const supabase = getSupabase();

  const doRoll = useCallback(async () => {
    setRolling(true);
    await new Promise((r) => setTimeout(r, 600));
    const result = rollDice(diceType, {
      quantity,
      modifier,
      advantage,
      disadvantage,
      explosive,
    });
    setLastResult(result);
    setRolling(false);

    const rollPayload = {
      formula: result.formula,
      dice_type: result.diceType,
      quantity: result.quantity,
      modifier: result.modifier,
      rolls: result.rolls,
      total: result.total,
      advantage: result.advantage,
      disadvantage: result.disadvantage,
      kept_highest: result.keptHighest,
      kept_lowest: result.keptLowest,
      exploded: result.exploded,
    };

    supabase
      .from('dice_rolls')
      .insert(rollPayload)
      .then(() => {
        sendEvent({ type: 'dice.roll', payload: rollPayload } as any);
        setHistory((h) => [rollPayload, ...h].slice(0, 50));
      });
  }, [diceType, quantity, modifier, advantage, disadvantage, explosive, sendEvent, supabase]);

  return (
    <div className="glass-panel p-5 h-full flex flex-col animate-slide-up">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Dice6 className="w-5 h-5 text-accent-400" />
          <h3 className="font-semibold text-slate-200">Dados</h3>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full ${connected ? 'bg-green-900/30 text-green-400 border border-green-900/40' : 'bg-red-900/30 text-red-400 border border-red-900/40'}`}>
          {connected ? 'Sincronizado' : 'Offline'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="flex flex-col gap-2">
          <label className="text-xs text-slate-500 uppercase">Tipo</label>
          <select
            value={diceType}
            onChange={(e) => setDiceType(e.target.value)}
            className="input-field text-sm"
          >
            {DICE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === 'fate' ? 'Fate/Fudge' : t === 'percentile' ? 'Percentil (d100)' : t.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-xs text-slate-500 uppercase">Qtd.</label>
          <div className="flex items-center gap-2">
            <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="px-2 py-1.5 bg-[#1a1a1e] rounded hover:bg-[#24242a] text-slate-300">−</button>
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-10 text-center bg-[#0b0c10] border border-[#1f232a] rounded text-slate-200 text-sm focus:outline-none"
            />
            <button onClick={() => setQuantity((q) => q + 1)} className="px-2 py-1.5 bg-[#1a1a1e] rounded hover:bg-[#24242a] text-slate-300">+</button>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-xs text-slate-500 uppercase">Mod.</label>
          <div className="flex items-center gap-2">
            <button onClick={() => setModifier((m) => m - 1)} className="px-2 py-1.5 bg-[#1a1a1e] rounded hover:bg-[#24242a] text-slate-300">−</button>
            <input
              type="number"
              value={modifier}
              onChange={(e) => setModifier(parseInt(e.target.value) || 0)}
              className="w-10 text-center bg-[#0b0c10] border border-[#1f232a] rounded text-slate-200 text-sm focus:outline-none"
            />
            <button onClick={() => setModifier((m) => m + 1)} className="px-2 py-1.5 bg-[#1a1a1e] rounded hover:bg-[#24242a] text-slate-300">+</button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <button
          onClick={() => setAdvantage((a) => !a)}
          disabled={disadvantage}
          className={`px-3 py-2 rounded-lg text-sm font-medium transition-all border ${advantage ? 'bg-accent-500/20 border-accent-500 text-accent-300' : 'bg-[#1a1a1e] border-[#1f232a] text-slate-400 hover:bg-[#24242a]'}`}
        >
          Vantagem
        </button>
        <button
          onClick={() => setDisadvantage((d) => !d)}
          disabled={advantage}
          className={`px-3 py-2 rounded-lg text-sm font-medium transition-all border ${disadvantage ? 'bg-red-900/20 border-red-900 text-red-400' : 'bg-[#1a1a1e] border-[#1f232a] text-slate-400 hover:bg-[#24242a]'}`}
        >
          Desvantagem
        </button>
      </div>

      <div className="mb-4 flex items-center gap-2">
        <input
          type="checkbox"
          checked={explosive}
          onChange={() => setExplosive((e) => !e)}
          className="w-4 h-4 rounded bg-[#1a1a1e] border-[#1f232a] text-accent-500 focus:ring-accent-500"
        />
        <label className="text-xs text-slate-400 cursor-pointer">Dados explosivos</label>
      </div>

      <button
        onClick={doRoll}
        disabled={rolling}
        className="w-full py-3 bg-accent-500/15 border border-accent-500/40 text-accent-300 rounded-lg font-semibold hover:bg-accent-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
      >
        <Play size={18} className={rolling ? 'animate-spin' : ''} />
        {rolling ? 'Rolando...' : 'Rolar dado'}
      </button>

      {lastResult && (
        <div className="mt-4 pt-4 border-t border-[#1f232a]">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-accent-500/20 flex items-center justify-center text-accent-400 font-bold">
              {diceType.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-200">{lastResult.formula}</div>
              <div className="text-[1.1rem] font-serif font-bold text-accent-400">{lastResult.total}</div>
            </div>
          </div>
          <div className="text-xs text-slate-500 mb-1">
            {formatRollResult(lastResult)}
          </div>
        </div>
      )}

      <div className="mt-auto pt-4 border-t border-[#1f232a]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-400 uppercase">Histórico da sessão</span>
          <span className="text-xs text-slate-500">{history.length} roladas</span>
        </div>
        <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
          {history.length === 0 ? (
            <p className="text-xs text-slate-600 text-center py-2">Nenhuma rolagem ainda.</p>
          ) : (
            history.map((r, i) => (
              <div key={i} className="text-xs text-slate-400 flex justify-between items-center">
                <span className="truncate max-w-[140px]">{r.formula}</span>
                <span className="font-mono text-accent-400">{r.total}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
