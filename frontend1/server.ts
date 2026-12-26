import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

const app = express();
app.use(express.json({ limit: '15mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getUpstreamErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/403|PERMISSION_DENIED/i.test(msg)) {
    return {
      status: 403,
      message: 'API access denied. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/400|API_KEY_INVALID/i.test(msg)) {
    return {
      status: 400,
      message: 'Invalid API key configuration. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: msg || 'An unexpected error occurred while contacting Gemini.',
  };
}

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const SAMPLE_IMAGE_DIR = path.resolve(__dirname, 'src/assets/images');

app.post('/api/analyze-plant', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const {
      imageDataUrl,
      sampleAssetPath,
      cropType = 'Rice (Paddy)',
      plantPart = 'Leaf',
      modelId = 'AgroVision Core',
      language = 'English',
      location = 'Kanuru, Andhra Pradesh',
    } = req.body ?? {};

    let base64Data = '';
    let mimeType = 'image/jpeg';

    if (typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:image/')) {
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid base64 image data URL.' });
        return;
      }
      mimeType = match[1].toLowerCase();
      if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image format. Use JPEG, PNG, or WebP.' });
        return;
      }
      base64Data = match[2];
    } else if (typeof sampleAssetPath === 'string' && sampleAssetPath.startsWith('/src/assets/images/')) {
      const safeFilename = path.basename(sampleAssetPath);
      const resolved = path.resolve(SAMPLE_IMAGE_DIR, safeFilename);
      if (!resolved.startsWith(SAMPLE_IMAGE_DIR) || !fs.existsSync(resolved)) {
        res.status(400).json({ error: 'Sample image could not be located.' });
        return;
      }
      const ext = path.extname(safeFilename).toLowerCase();
      mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      base64Data = fs.readFileSync(resolved).toString('base64');
    } else {
      res.status(400).json({ error: 'Please upload or select a plant image to analyze.' });
      return;
    }

    const prompt = `You are a senior agricultural plant pathologist diagnosing a ${cropType} ${plantPart} from ${location}.
The farmer requested analysis profile "${modelId}".
Inspect the attached image carefully and respond in ${language}.
Return a strict JSON diagnostic report matching the schema.
Be honest and precise:
- Set status to "Healthy" only if the leaf shows no clear pathology.
- Set status to "Diseased" when clear fungal, bacterial, viral, or pest lesions are visible.
- Set status to "Uncertain" if the photo is blurry, unclear, ambiguous, or shows mixed stress symptoms.
- Provide practical, locally relevant organic treatments, chemical treatments (with safe standard guidance), and preventive cultural practices.
- Keep confidence realistic (0 to 100).`;

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            diseaseName: { type: 'string', description: 'Primary disease or condition name, or Healthy.' },
            scientificName: { type: 'string', description: 'Pathogen binomial name or N/A if healthy.' },
            status: { type: 'string', enum: ['Healthy', 'Diseased', 'Uncertain'] },
            confidence: { type: 'integer', description: 'Confidence percentage from 0 to 100.' },
            severity: { type: 'string', enum: ['None', 'Low', 'Moderate', 'High', 'Critical'] },
            summary: { type: 'string', description: 'Concise 2-3 sentence clinical pathology summary.' },
            immediateAction: { type: 'string', description: 'Single most important step the farmer should take within 24 hours.' },
            symptoms: {
              type: 'array',
              items: { type: 'string' },
              description: '3 to 5 specific visual symptoms observed on the specimen.',
            },
            organicTreatments: {
              type: 'array',
              items: { type: 'string' },
              description: '2 to 4 organic or biological remedies with application tips.',
            },
            chemicalTreatments: {
              type: 'array',
              items: { type: 'string' },
              description: '2 to 3 targeted fungicide/bactericide/insecticide options with safety note.',
            },
            prevention: {
              type: 'array',
              items: { type: 'string' },
              description: '3 to 4 long-term field prevention and irrigation practices.',
            },
          },
          required: [
            'diseaseName',
            'scientificName',
            'status',
            'confidence',
            'severity',
            'summary',
            'immediateAction',
            'symptoms',
            'organicTreatments',
            'chemicalTreatments',
            'prevention',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Empty diagnostic response received from AI model.' });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json({ result: parsed });
  } catch (err) {
    const mapped = getUpstreamErrorMessage(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/assistant', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const {
      messages = [],
      language = 'English',
      location = 'Kanuru, Andhra Pradesh',
      farmSize = '4.5 Acres',
      recentIssues = [],
    } = req.body ?? {};

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    const systemInstruction = `You are AgroVision AI, a trusted agronomy and smart-farming advisor helping farmers in ${location} (farm size: ${farmSize}).
Respond strictly in ${language}.
Use clear, structured headings and concise bullet points suitable for quick field reading. Avoid overly academic jargon when practical advice helps better.
Always mention safe dosage precautions when discussing fertilizers or crop protection chemicals.
${Array.isArray(recentIssues) && recentIssues.length > 0 ? `Recent crop scan findings from this farm: ${recentIssues.slice(0, 5).join(', ')}.` : ''}
Current local weather context: 29°C, Haze, Humidity 51% daytime rising to 84% tonight (moderate fungal risk for Rice and Tomato), Wind 15 km/h.`;

    // Format stateless conversation input
    const input = messages
      .slice(-12)
      .filter((m: unknown) => {
        if (!m || typeof m !== 'object') return false;
        const msg = m as { role?: string; content?: string };
        return (msg.role === 'user' || msg.role === 'assistant') && typeof msg.content === 'string' && msg.content.trim().length > 0;
      })
      .map((m: { role: string; content: string }) => {
        if (m.role === 'user') {
          return {
            type: 'user_input' as const,
            content: [{ type: 'text' as const, text: m.content.trim() }],
          };
        }
        return {
          type: 'model_output' as const,
          content: [{ type: 'text' as const, text: m.content.trim() }],
        };
      });

    if (input.length === 0) {
      res.status(400).json({ error: 'No valid message content provided.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const stream = await ai.interactions.create({
      model: MODEL,
      input,
      system_instruction: systemInstruction,
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    const mapped = getUpstreamErrorMessage(err);
    if (!res.headersSent) {
      res.status(mapped.status).json({ error: mapped.message });
    } else {
      res.write(`data: ${JSON.stringify({ error: mapped.message })}\n\n`);
      res.end();
    }
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgroVision server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AgroVision server:', err);
  process.exit(1);
});
