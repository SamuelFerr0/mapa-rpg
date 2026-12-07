import { X, BookOpen, Terminal, ArrowRight } from 'lucide-react';

interface OllamaTutorialProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function OllamaTutorial({ isOpen, onClose }: OllamaTutorialProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-[#121214] border border-[#1f232a] rounded-xl p-6 w-[620px] max-w-95% shadow-2xl animate-fade-in">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-accent-400" />
            <h2 className="text-lg font-serif font-bold text-slate-100">Passo a passo — IA Mestre no Multiplayer</h2>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={20} /></button>
        </div>

        <ol className="space-y-5 text-sm text-slate-300">
          <li className="flex gap-3">
            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-accent-500/20 border border-accent-500 flex items-center justify-center text-accent-300 font-bold text-xs">1</div>
            <div>
              <div className="font-semibold text-slate-100 mb-1">Instale o Ollama no PC do mestre</div>
              <div className="text-slate-500">Baixe em <code className="bg-[#0b0c10] px-1 rounded">ollama.com</code>. Depois no terminal rode:</div>
              <div className="mt-1 bg-[#0b0c10] p-2 rounded border border-[#1f232a] text-xs font-mono text-accent-300">ollama pull llama3</div>
            </div>
          </li>

          <li className="flex gap-3">
            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-accent-500/20 border border-accent-500 flex items-center justify-center text-accent-300 font-bold text-xs">2</div>
            <div>
              <div className="font-semibold text-slate-100 mb-1">Rode o proxy Ollama</div>
              <div className="text-slate-500">Na pasta do proxy, rode no terminal:</div>
              <div className="mt-1 bg-[#0b0c10] p-2 rounded border border-[#1f232a] text-xs font-mono text-accent-300">npm install\nnpm start</div>
              <div className="mt-2 text-slate-500">Deixe essa janela aberta. O proxy fica em <code className="bg-[#0b0c10] px-1 rounded">http://localhost:3001</code></div>
            </div>
          </li>

          <li className="flex gap-3">
            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-accent-500/20 border border-accent-500 flex items-center justify-center text-accent-300 font-bold text-xs">3</div>
            <div>
              <div className="font-semibold text-slate-100 mb-1">Configure a URL no site</div>
              <div className="text-slate-500">No painel "IA Mestre (Ollama)", coloque a URL do proxy. Mesmo PC: <code className="bg-[#0b0c10] px-1 rounded">http://localhost:3001</code> · Rede local: IP do mestre (ex: <code className="bg-[#0b0c10] px-1 rounded">http://192.168.1.50:3001</code>). Clique em "Testar conexão".</div>
            </div>
          </li>

          <li className="flex gap-3">
            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-accent-500/20 border border-accent-500 flex items-center justify-center text-accent-300 font-bold text-xs">4</div>
            <div>
              <div className="font-semibold text-slate-100 mb-1">Use o botão "Narrar com IA"</div>
              <div className="text-slate-500">No chat da sala, o mestre vê o botão <span className="bg-[#1a1a1e] px-1.5 py-0.5 rounded text-accent-300 border border-accent-500/30 text-xs">IA Narrar</span>. Clique e a IA narra para todos em tempo real.</div>
            </div>
          </li>

          <li className="flex gap-3">
            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-accent-500/20 border border-accent-500 flex items-center justify-center text-accent-300 font-bold text-xs">5</div>
            <div>
              <div className="font-semibold text-slate-100 mb-1">100% grátis e local</div>
              <div className="text-slate-500">Não paga API. O processamento é no PC do mestre. Só precisa de internet para sincronizar a sala (Supabase).</div>
            </div>
          </li>
        </ol>

        <div className="mt-6 pt-4 border-t border-[#1f232a]">
          <p className="text-[11px] text-slate-500">
            <Terminal className="w-4 h-4 inline mr-1 text-accent-400" /> Dica: peça à IA para "descreva um porão úmido com cheiro de mofo e uma porta trancada" e depois construa esse cenário no editor de mapas.
          </p>
        </div>

        <div className="mt-6 flex justify-end">
          <button onClick={onClose} className="glass-btn-primary">
            <ArrowRight size={16} className="mr-1" /> Entendi, fechar
          </button>
        </div>
      </div>
    </div>
  );
}
