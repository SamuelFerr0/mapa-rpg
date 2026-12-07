import { BrowserRouter, Routes, Route } from 'react-router-dom';
import HomePage from '@/components/home/HomePage';
import MapEditor from '@/components/editor/MapEditor';
import SoloPage from '@/components/solo/SoloPage';
import WorkspacePage from '@/components/workspace/WorkspacePage';
import OllamaGuidePage from '@/components/game/OllamaGuidePage';
import Layout from '@/components/layout/Layout';

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/editor" element={<MapEditor />} />
          <Route path="/editor/:mapId" element={<MapEditor />} />
          <Route path="/solo" element={<SoloPage />} />
          <Route path="/guia-ollama" element={<OllamaGuidePage />} />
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
      </Layout>
    </BrowserRouter>
  );
}

export default App;
