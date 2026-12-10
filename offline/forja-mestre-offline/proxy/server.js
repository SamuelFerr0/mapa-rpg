const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const appDirectory = path.join(__dirname, '..', 'app');

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.post('/api/ollama/generate', async (req, res) => {
  try {
    const { model, prompt, system, context, format } = req.body;
    const ollamaRes = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model || 'forja-mestre',
        prompt,
        system,
        stream: false,
        ...(format ? { format } : {}),
        ...(context ? { context } : {}),
      }),
    });
    const data = await ollamaRes.json().catch(() => ({ error: 'Resposta inválida do Ollama' }));
    res.status(ollamaRes.ok ? 200 : ollamaRes.status).json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ollama/models', async (req, res) => {
  try {
    const modelsRes = await fetch('http://localhost:11434/api/tags');
    const data = await modelsRes.json().catch(() => ({ error: 'Resposta inválida do Ollama' }));
    res.status(modelsRes.ok ? 200 : modelsRes.status).json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use(express.static(appDirectory));
app.get('*', (req, res) => {
  res.sendFile(path.join(appDirectory, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Forja Mestre Offline em http://localhost:${PORT}/solo`);
});
