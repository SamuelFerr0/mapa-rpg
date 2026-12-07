import { BrowserRouter, Routes, Route } from 'react-router-dom';
import HomePage from '@/components/home/HomePage';
import GameRoom from '@/components/game/GameRoom';
import MapEditor from '@/components/editor/MapEditor';
import SoloPage from '@/components/solo/SoloPage';
import Layout from '@/components/layout/Layout';

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/room/:code" element={<GameRoom />} />
          <Route path="/editor" element={<MapEditor />} />
          <Route path="/editor/:mapId" element={<MapEditor />} />
          <Route path="/solo" element={<SoloPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
