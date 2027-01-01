import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Generous body limit for high-resolution sonar images
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Initialize Google GenAI client with required User-Agent
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const SONAR_SYSTEM_PROMPT = `You are an expert AI assistant specializing in Side-Scan Sonar (SSS) image interpretation for marine debris detection.

Your task is to inspect uploaded exported sonar images and identify potential anthropogenic objects, natural seabed features, and ambiguous acoustic signatures.

Analyze the image using visible sonar characteristics such as:
- Shape (linear, right-angled, curved, symmetric vs irregular)
- Texture (smooth sediment, ripples, fractured rock, woven net)
- Acoustic brightness (specular acoustic reflection, hard acoustic returns)
- Shadow patterns (shadow shape, shadow length, acoustic shadow cast behind target)
- Geometric appearance (cylindrical pipes, geometric crates, tires, cables)
- Contrast with the surrounding seabed
- Spatial relationship with neighboring features

Your primary objective is to distinguish potential man-made debris from natural seabed formations.

For each detected feature:
1. Assign a unique object ID (integer 1, 2, ...).
2. Identify its classification: exactly one of "Man-Made", "Natural", "Unknown", or "Acoustic Artifact".
3. Estimate its man-made confidence score from 0 to 100 representing visual likelihood that it is anthropogenic.
4. Provide a concise description of the observed sonar characteristics.
5. Provide technical reasoning explaining the acoustic highlights, shadow profile, and texture.
6. Estimate the object's location in the image using normalized coordinates (x_min, y_min, x_max, y_max between 0.0 and 1.0).
7. Generate a bounding box only when the object can be localized with reasonable confidence. If location is uncertain, omit or set reasonable bounds.
8. Indicate whether human verification is required (boolean).

Classification categories:
- Man-Made
- Natural
- Unknown
- Acoustic Artifact

Crucial guidelines:
- Do not assume that every unusual sonar signature is debris.
- Do not classify a feature as man-made merely because it has a strong acoustic shadow (large natural boulders cast intense shadows too).
- Do not confuse rocks, sand ripples, natural ridges, and geological formations with anthropogenic debris.
- Do not infer exact material composition from sonar imagery alone.
- If the image is unclear, noisy, cropped, or insufficient for reliable interpretation, state that limitation clearly.
- Do not invent object detections. If no distinct objects exist, return an empty detection array.
- Confidence scores represent visual estimation based on acoustic patterns, not scientifically verified physical ground truth.`;

// Endpoint to query available models and status
app.get('/api/config', (_req, res) => {
  res.json({
    availableModels: [
      { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (Recommended)', isDefault: true },
      { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite (High Speed)', isDefault: false },
    ],
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

// Endpoint for Sonar image analysis
app.post('/api/analyze-sonar', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg', model = 'gemini-3.8-flash' } = req.body;

    if (!imageBase64) {
      return res.status(400).json({
        error: 'Missing image data. Please upload a valid sonar image.',
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please check the Settings > Secrets panel.',
      });
    }

    // Clean base64 string if data URL prefix was included
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');

    const selectedModel = model || 'gemini-3.8-flash';

    const imagePart = {
      inlineData: {
        mimeType: mimeType || 'image/jpeg',
        data: cleanBase64,
      },
    };

    const textPart = {
      text: 'Thoroughly examine this Side-Scan Sonar (SSS) image. Identify all potential anthropogenic debris objects, natural formations, and acoustic anomalies. Provide bounding boxes for localized objects and return the analysis in the specified JSON structure.',
    };

    // Retry helper for transient 429/503 errors during bulk folder analysis
    const generateWithRetry = async (attempts = 3) => {
      let lastError: any;
      for (let i = 0; i < attempts; i++) {
        try {
          return await ai.models.generateContent({
            model: selectedModel,
            contents: { parts: [imagePart, textPart] },
            config: {
              systemInstruction: SONAR_SYSTEM_PROMPT,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  image_summary: {
                    type: Type.STRING,
                    description: 'Concise summary of the sonar image, seabed environment, and notable features.',
                  },
                  overall_classification: {
                    type: Type.STRING,
                    description: 'Overall classification: "Potential Man-Made Debris", "Natural Seabed Features", "Unknown / Human Verification Required", or "Acoustic Artifact"',
                  },
                  overall_man_made_confidence: {
                    type: Type.INTEGER,
                    description: 'Overall estimated likelihood (0-100) that man-made debris exists in this image.',
                  },
                  total_detected_objects: {
                    type: Type.INTEGER,
                    description: 'Total number of distinct features or objects detected.',
                  },
                  human_verification_required: {
                    type: Type.BOOLEAN,
                    description: 'Whether human expert review is recommended before operational decisions.',
                  },
                  detections: {
                    type: Type.ARRAY,
                    description: 'List of detected objects and geological formations.',
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        object_id: { type: Type.INTEGER },
                        classification: {
                          type: Type.STRING,
                          description: 'One of: "Man-Made", "Natural", "Unknown", "Acoustic Artifact"',
                        },
                        object_category: {
                          type: Type.STRING,
                          description: 'Descriptive subcategory (e.g. "Possible Pipe", "Lost Fishing Net / Cable", "Metallic Debris", "Rock Outcrop", "Sand Ripple Ridge", "Acoustic Shadow Anomaly")',
                        },
                        man_made_confidence: {
                          type: Type.INTEGER,
                          description: 'Confidence score 0-100 indicating likelihood of being man-made.',
                        },
                        description: {
                          type: Type.STRING,
                          description: 'Visual observation of sonar acoustic signature and texture.',
                        },
                        reasoning: {
                          type: Type.STRING,
                          description: 'Detailed technical explanation why this classification was assigned.',
                        },
                        bounding_box: {
                          type: Type.OBJECT,
                          description: 'Normalized bounding box coordinates (0 to 1).',
                          properties: {
                            x_min: { type: Type.NUMBER },
                            y_min: { type: Type.NUMBER },
                            x_max: { type: Type.NUMBER },
                            y_max: { type: Type.NUMBER },
                          },
                          required: ['x_min', 'y_min', 'x_max', 'y_max'],
                        },
                        human_verification_required: { type: Type.BOOLEAN },
                      },
                      required: [
                        'object_id',
                        'classification',
                        'object_category',
                        'man_made_confidence',
                        'description',
                        'reasoning',
                        'human_verification_required',
                      ],
                    },
                  },
                  limitations: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'List of technical limitations regarding this specific acoustic image analysis.',
                  },
                },
                required: [
                  'image_summary',
                  'overall_classification',
                  'overall_man_made_confidence',
                  'total_detected_objects',
                  'human_verification_required',
                  'detections',
                  'limitations',
                ],
              },
            },
          });
        } catch (err: any) {
          lastError = err;
          const status = err?.status || err?.code;
          const msg = String(err?.message || '');
          const isTransient =
            status === 429 ||
            status === 503 ||
            status === 500 ||
            msg.includes('429') ||
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.includes('overloaded');
          if (!isTransient || i === attempts - 1) {
            throw err;
          }
          const delayMs = 800 * Math.pow(2, i) + Math.floor(Math.random() * 250);
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
      throw lastError;
    };

    const response = await generateWithRetry(3);

    const textOutput = response.text;
    if (!textOutput) {
      throw new Error('Gemini model returned empty response text.');
    }

    let parsedResult;
    try {
      parsedResult = JSON.parse(textOutput);
    } catch {
      // In case response contained markdown wrappers or formatting
      const cleaned = textOutput.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsedResult = JSON.parse(cleaned);
    }

    // Sanitize and ensure safe defaults
    parsedResult.overall_man_made_confidence = Math.max(
      0,
      Math.min(100, Math.round(Number(parsedResult.overall_man_made_confidence) || 0))
    );
    parsedResult.total_detected_objects = parsedResult.detections?.length || 0;
    parsedResult.detections = (parsedResult.detections || []).map((det: any, idx: number) => {
      let bbox;
      if (det.bounding_box && typeof det.bounding_box.x_min === 'number') {
        const x1 = Math.max(0, Math.min(1, Number(det.bounding_box.x_min)));
        const y1 = Math.max(0, Math.min(1, Number(det.bounding_box.y_min)));
        const x2 = Math.max(0, Math.min(1, Number(det.bounding_box.x_max)));
        const y2 = Math.max(0, Math.min(1, Number(det.bounding_box.y_max)));
        bbox = {
          x_min: Math.min(x1, x2),
          y_min: Math.min(y1, y2),
          x_max: Math.max(x1, x2),
          y_max: Math.max(y1, y2),
        };
      }
      return {
        object_id: det.object_id ?? idx + 1,
        classification: det.classification || 'Unknown',
        object_category: det.object_category || 'Unclassified Target',
        man_made_confidence: Math.max(0, Math.min(100, Math.round(Number(det.man_made_confidence) || 0))),
        description: det.description || 'Observed acoustic target.',
        reasoning: det.reasoning || 'Acoustic reflectivity analyzed.',
        bounding_box: bbox,
        human_verification_required: det.human_verification_required ?? true,
      };
    });

    return res.json(parsedResult);
  } catch (error: any) {
    console.error('Error during Sonar AI analysis:', error);
    const status = error?.status === 429 ? 429 : 500;
    const errorMessage = error?.message || 'Failed to analyze sonar image.';
    return res.status(status).json({
      error: errorMessage,
      details: error?.statusText || 'Internal Server Error during vision inference',
    });
  }
});

// Serve frontend in development via Vite middlewares, or static dist in production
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
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`SONAR AI Server running on port ${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer();
