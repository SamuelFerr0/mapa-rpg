import { useState, useCallback, useRef } from 'react';
import { Heart, RotateCw, Terminal, Play, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ollamaClient } from '@/lib/ollama-client';

export default function SoloPage() {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'master'; content: string }>>([
    {
      role: 'master',
      content: 'Bem-vindo ao Forja de Mapas — Modo Solo. Sou o seu Mestre de RPG, impulsionado por IA local (Ollama).\n\nDescreva o que seu personagem faz e eu narraré o mundo ao seu redor. Quando quiser, posso sugerir um cenário para você construir ou importar no editor de mapas.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState('llama3');
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text) return;

    const userMsg = { role: 'user' as const, content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    scrollToBottom();

    try {
      const response = await ollamaClient.narrate(text);
      const masterMsg = { role: 'master' as const, content: response };
      setMessages((prev) => [...prev, masterMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'master',
          content: `Erro ao conectar com o Ollama: ${err.message}\n\nCertifique-se de que o Ollama está rodando em http://localhost:11434 e que você baixou um modelo (ex: ollama pull llama3).`,
        },
      ]);
    } finally {
      setLoading(false);
      scrollToBottom();
    }
  }, [input]);

  return (
    <div className="h-screen flex flex-col bg-[#0b0c10]">
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#1f232a] bg-[#0b0c10]/80 backdrop-blur z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-green-900/30 border border-green-900/50 flex items-center justify-center">
            <Heart className="w-5 h-5 text-green-400" />
          </div>
          <div>
            <h1 className="text-lg font-serif font-bold text-slate-100">RPG Solo — Mestre IA</h1>
            <p className="text-xs text-slate-500 uppercase tracking-wider">Ollama Local · 100% Grátis</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="input-field text-sm w-32"
          >
            <option value="llama3">Llama 3</option>
            <option value="llama3.1">Llama 3.1</option>
            <option value="phi3">Phi 3</option>
            <option value="mistral">Mistral</option>
          </select>
          <button
            onClick={() => {
              setMessages([
                {
                  role: 'master',
                  content: 'Nova campanha iniciada. Qual é o seu primeiro movimento?',
                },
              ]);
            }}
            className="glass-btn text-xs"
          >
            <RotateCw size={16} /> Novo
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6" ref={scrollRef}>
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`max-w-[85%] animate-fade-in ${
              msg.role === 'user' ? 'ml-auto' : 'mr-auto'
            } mb-4`}
          >
            <div className={`flex justify-${msg.role === 'user' ? 'end' : 'start'} mb-1`}>
              <span className={`text-[10px] font-bold uppercase tracking-wider ${
                msg.role === 'user'
                  ? 'text-slate-400'
                  : 'text-green-400'
              }`}>
                {msg.role === 'user' ? 'JOGADOR' : 'MESTRE IA'}
              </span>
            </div>
            <div className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-accent-500/10 border border-accent-500/20 text-slate-200'
                : 'bg-[#121214]/60 border border-[#1f232a] text-slate-300'
            }`}>
              {msg.content.split('\n').map((line, idx) => (
                <div key={idx} className="whitespace-pre-line">
                  {line}
                </div>
              ))}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-center mb-4">
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <div className="w-3 h-3 rounded-full bg-accent-500 animate-pulse"></div>
              Mestre pensando...
            </div>
          </div>
        )}
      </div>

      <footer className="border-t border-[#1f232a] bg-[#0b0c10]/80 backdrop-blur p-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="O que seu personagem faz? (Ex: entro na sala escura com a lanterna)"
            className="input-field flex-1"
          />
          <button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            className="glass-btn-primary px-6"
          >
            <Play size={18} />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            <Terminal className="w-4 h-4 inline mr-1 text-accent-400" /> Rodando localmente via Ollama — sem custos, sem limite de API
          </span>
          <Link to="/guia-ollama" className="inline-flex items-center gap-1 text-accent-300 hover:underline">
            <ArrowRight size={12} /> Guia do Ollama
          </Link>
        </div>
      </footer>
    </div>
  );
}
