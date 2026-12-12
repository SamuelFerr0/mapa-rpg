import { useState } from 'react';
import { Bot, RefreshCw } from 'lucide-react';
import { aiClient } from '@/lib/ai-client';

interface AIChatButtonProps {
  isMaster: boolean;
  lastMessages: string[];
  onNarration: (text: string) => void;
}

export default function AIChatButton({ isMaster, lastMessages, onNarration }: AIChatButtonProps) {
  const [narrating, setNarrating] = useState(false);
  if (!isMaster) return null;

  const narrate = async () => {
    setNarrating(true);
    try {
      const prompt = `Contexto da sessão:\n${lastMessages.join('\n')}\n\nNarre o que acontece a seguir, de forma imersiva e sombria, em português do Brasil.`;
      onNarration(await aiClient.narrate(prompt));
    } catch (error) {
      onNarration(`[Erro da IA] ${error instanceof Error ? error.message : 'falha inesperada'}`);
    } finally {
      setNarrating(false);
    }
  };

  return (
    <button onClick={narrate} disabled={narrating} className="glass-btn flex w-full items-center justify-between gap-2 border-accent-500/30 text-xs">
      <span className="flex items-center gap-2"><Bot size={16} className={narrating ? 'animate-spin' : ''} />{narrating ? 'IA narrando...' : 'Narrar com IA'}</span>
      <RefreshCw size={14} className="opacity-50" />
    </button>
  );
}
