import { useState } from 'react';
import { Save, Wifi, ShieldCheck } from 'lucide-react';
import { ollamaClient } from '@/lib/ollama-client';
import type { OllamaConfig } from '@/lib/ollama-client';

interface OllamaConfigProps {
  onConfigChange: (config: OllamaConfig) => void;
  isMaster: boolean;
}

export default function OllamaConfig({ onConfigChange, isMaster }: OllamaConfigProps) {
  if (!isMaster) return null;

  const [config, setConfig] = useState<OllamaConfig>(ollamaClient.getConfig());
  const [connected, setConnected] = useState<boolean | null>(null);
  const [testing, setTesting] = useState(false);
  const [models, setModels] = useState<string[]>([]);

  const testConnection = async () => {
    setTesting(true);
    setConnected(null);
    try {
      const ok = await ollamaClient.testConnection();
      setConnected(ok);
      if (ok) {
        const modelList = await ollamaClient.listModels();
        setModels(modelList);
      } else {
        setModels([]);
      }
    } catch {
      setConnected(false);
      setModels([]);
    } finally {
      setTesting(false);
    }
  };

  const save = () => {
    ollamaClient.setConfig(config);
    onConfigChange(config);
  };

  let statusIcon: JSX.Element;
  let statusText: string;
  let statusClass: string;

  if (connected === null) {
    statusIcon = <Wifi size={16} className={testing ? 'animate-pulse' : ''} />;
    statusText = testing ? 'Testando...' : 'Testar conexão';
    statusClass = 'border-[#1f232a] text-slate-400';
  } else if (connected) {
    statusIcon = <ShieldCheck size={16} />;
    statusText = 'Conectado';
    statusClass = 'border-green-900 text-green-400';
  } else {
    statusIcon = <Wifi size={16} />;
    statusText = 'Sem conexão';
    statusClass = 'border-red-900 text-red-400';
  }

  return (
    <div className="glass-panel p-5 h-full flex flex-col animate-slide-up">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Save className="w-5 h-5 text-accent-400" />
          <h3 className="font-semibold text-slate-200">IA Mestre (Ollama)</h3>
        </div>
        <button onClick={save} className="glass-btn text-xs">
          <Save size={16} /> Salvar
        </button>
      </div>

      <div className="space-y-3 flex-1 overflow-y-auto">
        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">URL do Proxy Ollama</label>
          <input
            value={config.url}
            onChange={(e) => setConfig({ ...config, url: e.target.value })}
            placeholder="http://localhost:3001"
            className="input-field text-sm"
          />
          <p className="text-[10px] text-slate-500 mt-1">
            Mesmo PC: <code className="bg-[#1a1a1e] px-1 py-0.5 rounded text-accent-300">http://localhost:3001</code> · Rede local: <code className="bg-[#1a1a1e] px-1 py-0.5 rounded text-accent-300">http://192.168.x.x:3001</code>
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Modelo</label>
          <select
            value={config.model}
            onChange={(e) => setConfig({ ...config, model: e.target.value })}
            className="input-field text-sm"
          >
            <option value="llama3">Llama 3</option>
            <option value="llama3.1">Llama 3.1</option>
            <option value="phi3">Phi 3</option>
            <option value="mistral">Mistral</option>
            <option value="gemma2">Gemma 2</option>
          </select>
          <p className="text-[10px] text-slate-500 mt-1">
            No terminal do mestre rode: <code className="bg-[#1a1a1e] px-1 py-0.5 rounded text-accent-300">ollama pull llama3</code>
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Instrução do Sistema (System Prompt)</label>
          <textarea
            value={config.systemPrompt}
            onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
            rows={4}
            className="input-field text-sm font-mono"
            placeholder="Você é um Mestre de RPG..."
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={testConnection}
            disabled={testing}
            className={`flex-1 glass-btn text-xs justify-center ${statusClass}`}
          >
            {statusIcon} {statusText}
          </button>
          {models.length > 0 && (
            <span className="text-xs text-slate-500 bg-[#1a1a1e] px-2 py-1 rounded">
              Modelos: {models.slice(0, 3).join(', ')}{models.length > 3 ? '...' : ''}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
