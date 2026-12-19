import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import HomePage from '@/components/home/HomePage';
import AuthGate from '@/components/auth/AuthGate';
import Layout from '@/components/layout/Layout';

const MapEditor = lazy(() => import('@/components/editor/MapEditor'));
const SoloPage = lazy(() => import('@/components/solo/SoloPage'));
const WorkspacePage = lazy(() => import('@/components/workspace/WorkspacePage'));
const CoopPage = lazy(() => import('@/components/coop/CoopPage'));

function PageLoading() {
  return <div className="flex min-h-screen items-center justify-center bg-[#0b0c10] text-sm text-slate-400"><Loader2 className="mr-2 animate-spin text-accent-400" size={18} /> Carregando área...</div>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthGate>
        <Layout>
          <Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/editor" element={<MapEditor />} />
              <Route path="/editor/:mapId" element={<MapEditor />} />
              <Route path="/solo" element={<SoloPage />} />
              <Route path="/coop" element={<CoopPage />} />
              <Route path="/campaigns" element={<WorkspacePage />} />
              <Route path="/campaigns/history" element={<WorkspacePage />} />
              <Route path="/maps" element={<WorkspacePage />} />
              <Route path="/characters" element={<WorkspacePage />} />
              <Route path="/library" element={<WorkspacePage />} />
              <Route path="/settings" element={<WorkspacePage />} />
              <Route path="/room/new" element={<WorkspacePage />} />
              <Route path="/room/:code" element={<WorkspacePage />} />
              <Route path="*" element={<WorkspacePage />} />
            </Routes>
          </Suspense>
        </Layout>
      </AuthGate>
    </BrowserRouter>
  );
}
