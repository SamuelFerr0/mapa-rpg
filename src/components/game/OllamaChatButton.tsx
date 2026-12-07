import { useState } from 'react';
import { Bot, RefreshCw } from 'lucide-react';
import { ollamaClient } from '@/lib/ollama-client';

interface OllamaChatButtonProps {
  roomId: string;
  isMaster: boolean;
  lastMessages: string[];
  onNarration: (text: string) => void;
}

export default function OllamaChatButton({ roomId, isMaster, lastMessages, onNarration }: OllamaChatButtonProps) {
  if (!isMaster) return null;

  const [narrating, setNarrating] = useState(false);

  const narrate = async () => {
    setNarrating(true);
    try {
      const prompt = `Contexto da sessão:\n${lastMessages.join('\n')}\n\nNarre o que acontece a seguir, de forma imersiva e sombria, em português do Brasil.`;
      const response = await ollamaClient.narrate(prompt);
      onNarration(response);
    } catch (err: any) {
      onNarration(`[Erro da IA] ${err.message}`);
    } finally {
      setNarrating(false);
    }
  };

  return (
    <button
      onClick={narrate}
      disabled={narrating}
      className="w-full glass-btn text-xs justify-between flex items-center gap-2 border-accent-500/30"
    >
      <span className="flex items-center gap-2">
        <Bot size={16} className={narrating ? 'animate-spin' : ''} />
        {narrating ? 'IA narrando...' : 'Narrar com IA'}
      </span>
      <RefreshCw size={14} className="opacity-50" />
    </button>
  );
}
