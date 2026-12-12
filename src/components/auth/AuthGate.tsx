import { useState } from 'react';
import { Cloud, Dices, Heart, Loader2, Mail, Map, ShieldCheck, Sparkles } from 'lucide-react';
import { useSupabaseAuth } from '@/hooks/useSupabaseAuth';

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading, available, signInWithEmail } = useSupabaseAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    const error = await signInWithEmail(email);
    setNotice(error || 'Enviamos um link de acesso. Abra o e-mail neste navegador para entrar; não é necessário criar uma senha.');
    setBusy(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0c10] text-slate-300">
        <Loader2 className="mr-3 animate-spin text-accent-400" size={22} /> Carregando sua conta...
      </div>
    );
  }

  if (user) return <>{children}</>;

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#201833_0,#0b0c10_45%,#08090b_100%)] px-5 py-10 text-slate-200">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <section>
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent-500/30 bg-accent-500/15 font-serif text-xl font-bold text-accent-300">F</span>
            <span className="font-serif text-2xl font-bold">Forja de Mapas</span>
          </div>
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-accent-300"><Sparkles size={15} /> Seu RPG, sua conta, toda a história</p>
          <h1 className="max-w-xl font-serif text-4xl font-bold leading-tight text-slate-100 md:text-5xl">Entre para continuar sua campanha em qualquer dispositivo.</h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-slate-400">Campanhas, mensagens, memórias, mapas, personagens e rolagens ficam associados à sua conta. O acesso é por link de e-mail, sem senha.</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#292532] bg-black/20 p-4"><Cloud className="mb-3 text-emerald-400" size={20} /><b className="text-sm">Tudo na conta</b><p className="mt-1 text-xs leading-5 text-slate-500">Histórico completo e sincronização.</p></div>
            <div className="rounded-xl border border-[#292532] bg-black/20 p-4"><Map className="mb-3 text-accent-400" size={20} /><b className="text-sm">Mapas pela IA</b><p className="mt-1 text-xs leading-5 text-slate-500">Cenários 3D criados durante a história.</p></div>
            <div className="rounded-xl border border-[#292532] bg-black/20 p-4"><Dices className="mb-3 text-amber-400" size={20} /><b className="text-sm">Mesa de dados</b><p className="mt-1 text-xs leading-5 text-slate-500">Todos os dN e rolagens registradas.</p></div>
          </div>
        </section>

        <section className="glass-panel p-6 md:p-8">
          <Heart className="mb-4 text-accent-400" size={26} />
          <h2 className="font-serif text-2xl font-semibold">Entrar ou criar conta</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">Use seu e-mail. Se for seu primeiro acesso, a conta será criada automaticamente.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">E-mail
              <div className="relative mt-2">
                <Mail className="absolute left-3 top-3 text-slate-500" size={17} />
                <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="input-field w-full py-3 pl-10 pr-3" placeholder="voce@exemplo.com" autoComplete="email" required disabled={!available || busy} />
              </div>
            </label>
            <button disabled={!available || busy} className="glass-btn-primary w-full py-3 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? <Loader2 className="animate-spin" size={17} /> : <Mail size={17} />}
              {busy ? 'Enviando...' : 'Enviar link de acesso'}
            </button>
          </form>
          {!available && (
            <div className="mt-5 rounded-lg border border-amber-900/50 bg-amber-950/20 p-3 text-xs leading-5 text-amber-200">
              O Supabase ainda não foi configurado. Defina <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> e execute a migração descrita em <code>docs/SUPABASE.md</code>.
            </div>
          )}
          {notice && <p className="mt-4 rounded-lg border border-accent-500/20 bg-accent-500/5 p-3 text-xs leading-5 text-accent-200" role="status">{notice}</p>}
          <p className="mt-6 flex items-start gap-2 text-[11px] leading-5 text-slate-500"><ShieldCheck className="mt-0.5 shrink-0" size={14} /> Suas tabelas usam Row Level Security. As chaves das IAs ficam no servidor e nunca são enviadas ao navegador.</p>
        </section>
      </div>
    </main>
  );
}
