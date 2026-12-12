import { useState } from 'react';
import { Cloud, ShieldCheck, Sparkles } from 'lucide-react';
import { aiClient, BROWSER_MODELS, supportsBrowserAI } from '@/lib/ai-client';
import type { AIProvider } from '@/lib/ai-client';

export default function AIConfig({ isMaster }: { isMaster: boolean }) {
  const [provider, setProvider] = useState<AIProvider>(() => aiClient.getProvider());
  const [model, setModel] = useState(() => aiClient.getBrowserModel());
  if (!isMaster) return null;

  const updateProvider = (next: AIProvider) => {
    setProvider(next);
    aiClient.setProvider(next);
  };
  const updateModel = (next: string) => {
    setModel(next);
    aiClient.setBrowserModel(next);
  };

  return (
    <div className="rounded-lg border border-[#1f232a] bg-[#0b0c10]/60 p-4">
      <div className="mb-3 flex items-center gap-2"><Cloud size={17} className="text-emerald-400" /><h3 className="text-sm font-semibold">IA automática e gratuita</h3></div>
      <p className="mb-3 text-[11px] leading-5 text-slate-500">O servidor tenta Gemini, GPT-OSS na Groq, Z.AI, Cloudflare e OpenRouter Free, conforme as chaves configuradas. Nenhuma cobrança é habilitada.</p>
      <label className="block text-xs text-slate-400">Execução
        <select value={provider} onChange={(event) => updateProvider(event.target.value as AIProvider)} className="input-field mt-1 w-full text-xs">
          <option value="auto">Nuvens grátis + contingência</option>
          <option value="browser" disabled={!supportsBrowserAI()}>Somente no navegador</option>
        </select>
      </label>
      <label className="mt-3 block text-xs text-slate-400">Modelo da contingência
        <select value={model} onChange={(event) => updateModel(event.target.value)} className="input-field mt-1 w-full text-xs">
          {BROWSER_MODELS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <p className="mt-3 flex items-start gap-2 text-[10px] leading-4 text-slate-500"><ShieldCheck size={13} className="mt-0.5 shrink-0 text-emerald-400" /> As chaves ficam nas Edge Functions. O navegador recebe apenas o texto produzido.</p>
      <p className="mt-2 flex items-center gap-2 text-[10px] text-slate-500"><Sparkles size={12} className="text-accent-400" /> A troca de motor não apaga a memória da campanha.</p>
    </div>
  );
}
