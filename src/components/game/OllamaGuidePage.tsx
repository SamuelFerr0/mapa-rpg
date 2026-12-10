import { Link } from 'react-router-dom';
import { BookOpen, ArrowRight, Play, Info as InfoCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function OllamaGuidePage() {
  return (
    <div className="min-h-screen bg-[#0b0c10] text-slate-200">
      <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-[#1f232a] bg-[#0b0c10]/90 px-5 py-4 backdrop-blur">
        <Link to="/" className="glass-btn px-3 py-2" aria-label="Voltar para início"><ArrowRight className="rotate-180" size={17} /></Link>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent-500/30 bg-accent-500/10 text-accent-300"><BookOpen size={20} /></div>
        <div>
          <h1 className="font-serif text-xl font-bold">Guia da IA Mestre com Ollama</h1>
          <p className="text-xs text-slate-500">100% local, grátis e sem chave de API</p>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-8">
        <div className="glass-panel mb-6 p-5">
          <div className="flex items-start gap-3">
            <InfoCircle className="mt-0.5 shrink-0 text-accent-400" size={18} />
            <div>
              <p className="font-semibold text-slate-100 mb-1">O que é isso?</p>
              <p className="text-sm text-slate-400">
                O Forja de Mapas usa uma IA rodando <b>no seu próprio computador</b> (via Ollama) para narrar sessões, sugerir cenários e montar rascunhos de mapas no editor. Não envia dados para nenhuma API externa e não custa nada.
              </p>
            </div>
          </div>
        </div>

        <ol className="space-y-6">
          {[
            {
              num: 1,
              title: 'Instale o Ollama no computador do mestre',
              body: 'Baixe e instale em <code className="bg-[#0b0c10] px-1.5 py-0.5 rounded border border-[#1f232a] text-accent-300 text-xs">ollama.com</code>. Depois abra o terminal e baixe um modelo:',
              code: 'ollama pull llama3',
              hint: 'Pode usar também mistral, phi3 ou gemma2: ollama pull mistral',
            },
            {
              num: 2,
              title: 'Rode o proxy Ollama (este projeto)',
              body: 'O navegador não conversa diretamente com o Ollama por questões de segurança/CORS, então este projeto inclui um pequeno proxy na pasta <code className="bg-[#0b0c10] px-1.5 py-0.5 rounded border border-[#1f232a] text-accent-300 text-xs">ollama-proxy</code>. Deixe essa janela aberta enquanto jogar:',
              code: 'cd ollama-proxy\nnpm install\nnpm start',
              hint: 'O proxy fica disponível em http://localhost:3001',
            },
            {
              num: 3,
              title: 'Configure a URL no site',
              body: 'No Forja, abra a página de configuração da IA (painel do mestre ou configurações) e cole a URL do proxy:',
              code: 'http://localhost:3001',
              hint: 'Se o Ollama estiver em outro computador da rede, use o IP dele, ex: http://192.168.1.50:3001. Clique em "Testar conexão".',
            },
            {
              num: 4,
              title: 'Comece uma campanha solo',
              body: 'Abra o Modo solo, personalize seu personagem e descreva a cena inicial no chat. O mestre usará o histórico da campanha, pedirá dados quando necessário e criará o mapa 3D automaticamente quando você mudar de local. A campanha fica salva no navegador e cada mapa pode ser aberto no editor.',
              code: null,
              hint: 'Se a narrativa aparecer sem mapa, use o botão “Gerar mapa desta cena”. O gerador organiza peças e modelos existentes; modelos 3D próprios podem ser importados no editor.',
            },
          ].map((step) => (
            <li key={step.num} className="glass-panel p-5 mb-2">
              <div className="flex gap-3 mb-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-accent-500/20 border border-accent-500 flex items-center justify-center text-accent-300 font-bold text-xs">{step.num}</div>
                <div>
                  <div className="font-semibold text-slate-100">{step.title}</div>
                  <div className="mt-1 text-sm text-slate-400 leading-relaxed">{step.body}</div>
                </div>
              </div>
              {step.code && (
                <div className="bg-[#0b0c10] p-3 rounded border border-[#1f232a] mb-3">
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Terminal</div>
                  <div className="font-mono text-xs text-accent-300 whitespace-pre-line">{step.code}</div>
                </div>
              )}
              {step.hint && <div className="text-xs text-slate-500">{step.hint}</div>}
              {step.num === 4 && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <Link to="/solo" className="glass-btn"><Play size={15} className="mr-1" /> Modo solo</Link>
                  <Link to="/editor" className="glass-btn"><Play size={15} className="mr-1" /> Editor</Link>
                  <Link to="/campaigns" className="glass-btn"><Play size={15} className="mr-1" /> Sala</Link>
                </div>
              )}
            </li>
          ))}
        </ol>

        <div className="mt-8 glass-panel p-5">
          <div className="flex items-start gap-3 mb-4">
            <AlertTriangle className="mt-0.5 shrink-0 text-amber-400" size={18} />
            <h2 className="font-semibold text-slate-100">Não está funcionando?</h2>
          </div>
          <div className="space-y-3 text-sm text-slate-400 leading-relaxed">
            <p><span className="font-bold text-slate-200">Conexão recusada:</span> verifique se o Ollama está rodando (<code className="bg-[#0b0c10] px-1 rounded text-accent-300">ollama serve</code>) e se o proxy foi iniciado em <code className="bg-[#0b0c10] px-1 rounded text-accent-300">http://localhost:3001</code>.</p>
            <p><span className="font-bold text-slate-200">Modelo não encontrado:</span> rode <code className="bg-[#0b0c10] px-1 rounded text-accent-300">ollama pull llama3</code> (ou o modelo que escolheu na configuração).</p>
            <p><span className="font-bold text-slate-200">Resposta demora muito:</span> modelos grandes dependem da sua placa de vídeo/RAM. Tente o <code className="bg-[#0b0c10] px-1 rounded text-accent-300">phi3</code>, que é mais leve.</p>
            <p><span className="font-bold text-slate-200">Erro de JSON:</span> atualize o Ollama para uma versão com suporte a respostas estruturadas e tente outro modelo. A narrativa continua disponível mesmo quando a geração do mapa falha.</p>
            <p><span className="font-bold text-slate-200">Dica:</span> peça à IA algo como "descreva um porão úmido, cheiro de mofo, uma porta trancada e sussurros nas paredes" e depois construa esse cenário no editor de mapas.</p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Link to="/" className="glass-btn-primary"><CheckCircle2 size={16} className="mr-1" /> Entendi, voltar ao início</Link>
        </div>
      </div>
    </div>
  );
}
