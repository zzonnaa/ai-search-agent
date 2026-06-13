import express from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post('/search', async (req, res) => {
  const { query } = req.body;
  if (!query) return res.status(400).json({ error: 'Missing query' });

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      tools: [{ googleSearch: {} }],
    });

    const prompt = `Synthesize the top search results for: "${query}".
Provide a clean summary in this strict format, no markdown, no backticks:
URL: <the main source url>
TITLE: <page title>
SNIPPET: <one sentence description>`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    const urlMatch     = text.match(/URL:\s*(https?:\/\/\S+)/i);
    const titleMatch   = text.match(/TITLE:\s*(.+)/i);
    const snippetMatch = text.match(/SNIPPET:\s*(.+)/i);

    res.json({
      url:     urlMatch     ? urlMatch[1].trim()     : '',
      title:   titleMatch   ? titleMatch[1].trim()   : '',
      snippet: snippetMatch ? snippetMatch[1].trim() : '',
    });

  } catch (err) {
    console.error('Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`\n◈  AI Search Agent running at http://localhost:${PORT}\n`);
});