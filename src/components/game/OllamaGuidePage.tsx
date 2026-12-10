import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BookOpen, CheckCircle2, Cpu, Download, Info as InfoCircle, Play, Sparkles } from 'lucide-react';

function CodeBlock({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 rounded-lg border border-[#1f232a] bg-[#0b0c10] p-3">
      <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">Terminal</div>
      <code className="whitespace-pre-line font-mono text-xs leading-5 text-accent-300">{children}</code>
    </div>
  );
}

export default function OllamaGuidePage() {
  return (
    <div className="min-h-screen bg-[#0b0c10] text-slate-200">
      <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-[#1f232a] bg-[#0b0c10]/90 px-5 py-4 backdrop-blur">
        <Link to="/" className="glass-btn px-3 py-2" aria-label="Voltar para início"><ArrowRight size={17} className="rotate-180" /></Link>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent-500/30 bg-accent-500/10 text-accent-300"><BookOpen size={20} /></div>
        <div>
          <h1 className="font-serif text-xl font-bold">Como ativar a IA no modo solo</h1>
          <p className="text-xs text-slate-500">Modelo Forja Mestre · local, privado e sem cobrança por uso</p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-5 py-8">
        <section className="glass-panel p-5">
          <div className="flex items-start gap-3">
            <InfoCircle className="mt-0.5 shrink-0 text-accent-400" size={19} />
            <div className="text-sm leading-6 text-slate-400">
              <p className="font-semibold text-slate-100">Antes de começar</p>
              <p className="mt-1">Hoje o modelo roda <b>no computador de cada jogador</b> ou em um servidor Ollama compartilhado. A Vercel hospeda o site, mas não executa o modelo. Se o Ollama e o proxy não estiverem rodando, o modo solo ficará offline.</p>
              <p className="mt-2">Ao usar <code className="text-accent-300">localhost</code>, o navegador procura o Ollama no dispositivo de quem está jogando — não no servidor do site.</p>
            </div>
          </div>
        </section>

        <section className="glass-panel border-emerald-900/40 bg-emerald-950/10 p-5">
          <div className="flex items-center gap-2">
            <Download size={19} className="text-emerald-400" />
            <h2 className="font-serif text-lg font-semibold">Baixar o Forja Mestre Offline completo</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-400">O pacote inclui o <b>aplicativo, o proxy e o modelo personalizado para RPG e criação de mapas</b>. Você não precisa baixar o código do projeto nem usar o GitHub.</p>
          <a href="/forja-mestre-offline.zip" download className="glass-btn-primary mt-4 border-emerald-500/30 bg-emerald-500/10 text-emerald-300"><Download size={17} /> Baixar Forja Mestre Offline (.zip)</a>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-400">
            <li>Extraia o ZIP em uma pasta de sua preferência.</li>
            <li>Com Ollama e Node.js instalados, execute <code className="text-accent-300">powershell -ExecutionPolicy Bypass -File .\setup-forja-mestre.ps1</code>. A primeira instalação precisa de internet para baixar o modelo.</li>
            <li>Depois da instalação, execute <code className="text-accent-300">powershell -ExecutionPolicy Bypass -File .\start-forja-mestre.ps1</code>.</li>
            <li>Abra <code className="text-accent-300">http://localhost:3001/solo</code>. <b>A partir daí, aplicativo, campanha e IA funcionam sem internet.</b></li>
          </ol>
          <p className="mt-3 text-xs leading-5 text-slate-500">O mesmo proxy também permite usar a IA local com o site online. Não exponha esse proxy na internet sem autenticação.</p>
        </section>

        <section className="glass-panel p-5">
          <div className="flex items-center gap-2">
            <Download size={19} className="text-emerald-400" />
            <h2 className="font-serif text-lg font-semibold">Alternativa: usar os scripts do repositório</h2>
          </div>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-slate-400">
            <li>
              Instale o Ollama pelo <a href="https://ollama.com/download" target="_blank" rel="noreferrer" className="text-accent-300 hover:underline">site oficial</a> ou execute:
              <CodeBlock>winget install Ollama.Ollama</CodeBlock>
            </li>
            <li>Abra o aplicativo Ollama e deixe-o executando.</li>
            <li>
              Na raiz do projeto, execute o instalador do Forja Mestre:
              <CodeBlock>npm run solo:setup</CodeBlock>
              O script baixa o modelo recomendado, cria o <code className="text-accent-300">forja-mestre</code> e instala o proxy.
            </li>
            <li>
              Deixe o proxy aberto enquanto jogar:
              <CodeBlock>npm run solo:proxy</CodeBlock>
            </li>
            <li>Abra o <Link to="/solo" className="text-accent-300 hover:underline">Modo solo</Link>, selecione <b>Forja Mestre (recomendado)</b> e confirme que aparece <b>Ollama conectado</b>.</li>
          </ol>
        </section>

        <section className="glass-panel p-5">
          <div className="flex items-center gap-2">
            <Play size={18} className="text-accent-400" />
            <h2 className="font-serif text-lg font-semibold">Como começar a campanha</h2>
          </div>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-400">
            <li>Personalize nome, arquétipo, vida e inventário do personagem.</li>
            <li>No chat, descreva quem você é e onde a história começa.</li>
            <li>A IA narra com o histórico, cria o primeiro mapa e coloca seu personagem na cena.</li>
            <li>Ao mudar de local na ficção, um mapa novo é gerado. Não crie outro mapa para cada mensagem: só quando a história mudar de lugar.</li>
            <li>Quando o mestre pedir um teste, use o botão da rolagem. O resultado volta para a IA e influencia a narrativa.</li>
          </ol>
          <p className="mt-4 text-xs leading-5 text-slate-500">Se uma resposta vier sem mapa, use <b>Gerar mapa desta cena</b>. Você também pode abrir o mapa no editor e ajustar qualquer objeto.</p>
        </section>

        <section className="glass-panel p-5">
          <div className="flex items-center gap-2">
            <Cpu size={19} className="text-accent-400" />
            <h2 className="font-serif text-lg font-semibold">Qual modelo escolher</h2>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-500">
                <tr className="border-b border-[#1f232a]"><th className="py-2">Memória disponível</th><th>Modelo</th><th>Download</th><th>Indicação</th></tr>
              </thead>
              <tbody className="divide-y divide-[#1f232a] text-slate-400">
                <tr><td className="py-3">Cerca de 8 GB</td><td><code className="text-accent-300">qwen2.5:3b</code></td><td>1,9 GB</td><td>Mais rápido, mas menos consistente.</td></tr>
                <tr className="bg-emerald-950/10"><td className="py-3">Cerca de 16 GB</td><td><code className="text-emerald-300">qwen2.5:7b</code></td><td>4,7 GB</td><td><b className="text-emerald-300">Recomendado para começar.</b></td></tr>
                <tr><td className="py-3">Cerca de 32 GB</td><td><code className="text-accent-300">qwen2.5:14b</code></td><td>9 GB</td><td>Melhor narrativa, porém mais lento.</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">A família Qwen 2.5 foi escolhida pelo suporte a português, role-play e respostas estruturadas em JSON. Modelos maiores precisam de mais memória e podem demorar mais em cada turno.</p>
        </section>

        <section className="glass-panel p-5">
          <div className="flex items-center gap-2">
            <Sparkles size={19} className="text-accent-400" />
            <h2 className="font-serif text-lg font-semibold">O que é o Forja Mestre?</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-400">É um <b>modelo personalizado local</b>, criado pelo arquivo <code className="text-accent-300">ollama/Modelfile</code>. Ele usa <code className="text-accent-300">qwen2.5:7b</code> como base e adiciona comportamento de mestre, temperatura e contexto adequados ao Forja.</p>
          <p className="mt-2 text-sm leading-6 text-slate-400">Isso <b>não é um treinamento novo nem fine-tuning</b> e não exige placa de vídeo dedicada para criar o modelo. É uma configuração reutilizável. Se futuramente quisermos treinar com campanhas reais, esse material poderá servir como base para um fine-tuning separado.</p>
          <CodeBlock>ollama pull qwen2.5:7b{`\n`}ollama create forja-mestre -f ollama/Modelfile</CodeBlock>
        </section>

        <section className="glass-panel p-5">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle size={19} className="text-amber-400" />
            <h2 className="font-serif text-lg font-semibold">Se não funcionar</h2>
          </div>
          <div className="space-y-3 text-sm leading-6 text-slate-400">
            <p><b className="text-slate-200">Ollama offline:</b> abra o Ollama ou execute <code className="text-accent-300">ollama serve</code>. Depois rode <code className="text-accent-300">npm run solo:proxy</code> em outro terminal.</p>
            <p><b className="text-slate-200">Model not found:</b> execute <code className="text-accent-300">npm run solo:setup</code> para baixar a base e recriar o Forja Mestre.</p>
            <p><b className="text-slate-200">Erro de JSON:</b> atualize o Ollama e prefira o Forja Mestre ou Qwen 2.5. A narrativa continua disponível mesmo quando a geração do mapa falha.</p>
            <p><b className="text-slate-200">Demora para responder:</b> escolha <code className="text-accent-300">qwen2.5:3b</code> ou feche programas pesados. O primeiro uso do modelo também pode demorar mais.</p>
            <p><b className="text-slate-200">Jogar em outro dispositivo:</b> instale o Ollama nele ou use a URL de um proxy compartilhado acessível pela rede. Não exponha o proxy publicamente sem autenticação.</p>
          </div>
        </section>

        <div className="flex flex-wrap justify-between gap-3">
          <Link to="/" className="glass-btn"><ArrowRight size={16} className="rotate-180" /> Voltar</Link>
          <Link to="/solo" className="glass-btn-primary"><CheckCircle2 size={16} /> Abrir modo solo</Link>
        </div>
      </main>
    </div>
  );
}
