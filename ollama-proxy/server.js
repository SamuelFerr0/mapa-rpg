const express = require('express');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.post('/api/ollama/generate', async (req, res) => {
  try {
    const { model, prompt, system, context, format } = req.body;

    const ollamaRes = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model || 'llama3',
        prompt,
        system: system || 'Você é um Mestre de RPG de terror e investigação. Responda em português do Brasil, de forma imersiva e sombria.',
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
    const data = await modelsRes.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Ollama Proxy rodando em http://localhost:${PORT}`);
});
