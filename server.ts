import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_FONT_FAMILIES = [
  'Plus Jakarta Sans',
  'DM Sans',
  'JetBrains Mono',
  'Playfair Display',
  'Oswald',
  'Lora',
  'Public Sans',
  'Montserrat',
  'Poppins',
  'Roboto Slab',
  'Merriweather',
  'Bebas Neue',
  'Space Mono',
] as const;

type AllowedFont = (typeof ALLOWED_FONT_FAMILIES)[number];

function normalizeFontFamily(raw: unknown): AllowedFont {
  const value = String(raw || '').trim();
  const exact = ALLOWED_FONT_FAMILIES.find(
    (f) => f.toLowerCase() === value.toLowerCase()
  );
  if (exact) return exact;

  const lower = value.toLowerCase();
  if (lower.includes('space')) return 'Space Mono';
  if (lower.includes('mono') || lower.includes('courier') || lower.includes('code')) {
    return 'JetBrains Mono';
  }
  if (lower.includes('bebas')) return 'Bebas Neue';
  if (lower.includes('slab')) return 'Roboto Slab';
  if (lower.includes('merri')) return 'Merriweather';
  if (lower.includes('serif') && (lower.includes('display') || lower.includes('playfair') || lower.includes('times'))) {
    return 'Playfair Display';
  }
  if (lower.includes('serif') || lower.includes('lora') || lower.includes('georgia')) {
    return 'Lora';
  }
  if (lower.includes('cond') || lower.includes('narrow') || lower.includes('oswald') || lower.includes('impact')) {
    return 'Oswald';
  }
  if (lower.includes('mont')) return 'Montserrat';
  if (lower.includes('popp')) return 'Poppins';
  if (lower.includes('public')) return 'Public Sans';
  if (lower.includes('dm')) return 'DM Sans';
  return 'Plus Jakarta Sans';
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-image', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Missing imageBase64 payload.' });
        return;
      }

      const cleanedBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;
      const safeMime =
        typeof mimeType === 'string' && mimeType.startsWith('image/')
          ? mimeType
          : 'image/jpeg';

      const ai = getAiClient();

      const prompt = [
        'Analyze this uploaded card or document image carefully to extract EVERY replaceable data region, typography/font characteristics, and surface colors so the card can be cloned accurately.',
        'Locate:',
        '1) Existing text values or blank placeholder bars/lines next to printed field labels (IMPORTANT: if a label like "Name:" or "Date of Birth" has blank space next to or below it for entering data, box ONLY the blank value area so the printed label stays intact, and set isBlankValueSlot = true!).',
        '2) Portrait photo boxes, logo/emblem regions, signature boxes, and QR code boxes.',
        'Classify semantic fieldType into one of: "name", "card_number", "birth_date", "expiry_date", "sex", "height", "eye_color", "distinguishing_mark", "address", "number", "authority", "photo", "logo", "signature", "qrcode", "other".',
        'For each detected field, provide:',
        '- box_2d as [ymin, xmin, ymax, xmax] normalized on a 0..1000 integer scale tightly enclosing the replaceable region.',
        '- detectedText (exact visible value text, or "" if it is a blank entry space, placeholder bar, photo, or QR code).',
        '- isBlankValueSlot (true if the area is an empty blank space beside a label where new data should be typed without covering a solid patch; false if there is existing text or a gray bar to cover).',
        '- fontStyleDescription (e.g. "Geometric Sans-Serif", "Monospace Tabular", "Classic Editorial Serif", "Condensed Bold Sans").',
        '- matchedFontFamily chosen from: "Plus Jakarta Sans", "DM Sans", "JetBrains Mono", "Playfair Display", "Oswald", "Lora", "Public Sans", "Montserrat", "Poppins", "Roboto Slab", "Merriweather", "Bebas Neue", "Space Mono".',
        '- fontWeight (400, 500, 600, or 700), estimatedSizePercent (relative to total image height, usually 1.3 to 7.0), textColorHex, backgroundColorHex (the exact surface color behind the region), align ("left" | "center" | "right"), and letterSpacing (-2 to 12).',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: cleanedBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dominantFontStyle: {
                type: Type.STRING,
                description: 'Summary of the primary font family and visual style seen in the image.',
              },
              primaryFontFamily: {
                type: Type.STRING,
                description: 'Closest matched font family from the allowed list.',
              },
              fields: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    fieldType: {
                      type: Type.STRING,
                      description:
                        'One of: name, card_number, birth_date, expiry_date, sex, height, eye_color, distinguishing_mark, address, number, authority, photo, logo, signature, qrcode, other',
                    },
                    label: {
                      type: Type.STRING,
                      description: 'Friendly field label such as Name, Card Number, Date of Birth, Sex, Date of Expiry, Address.',
                    },
                    detectedText: {
                      type: Type.STRING,
                      description: 'Exact visible text or empty string for blank slot/placeholder/photo/QR.',
                    },
                    isBlankValueSlot: {
                      type: Type.BOOLEAN,
                      description: 'True if the target area is empty blank space next to a label.',
                    },
                    box_2d: {
                      type: Type.ARRAY,
                      items: { type: Type.NUMBER },
                      description: '[ymin, xmin, ymax, xmax] on 0..1000 scale.',
                    },
                    fontStyleDescription: {
                      type: Type.STRING,
                    },
                    matchedFontFamily: {
                      type: Type.STRING,
                    },
                    fontWeight: {
                      type: Type.NUMBER,
                    },
                    estimatedSizePercent: {
                      type: Type.NUMBER,
                    },
                    textColorHex: {
                      type: Type.STRING,
                    },
                    backgroundColorHex: {
                      type: Type.STRING,
                    },
                    align: {
                      type: Type.STRING,
                    },
                    letterSpacing: {
                      type: Type.NUMBER,
                    },
                  },
                  required: [
                    'fieldType',
                    'label',
                    'detectedText',
                    'isBlankValueSlot',
                    'box_2d',
                    'fontStyleDescription',
                    'matchedFontFamily',
                    'fontWeight',
                    'estimatedSizePercent',
                    'textColorHex',
                    'backgroundColorHex',
                    'align',
                    'letterSpacing',
                  ],
                },
              },
            },
            required: ['dominantFontStyle', 'primaryFontFamily', 'fields'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model returned an empty analysis response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        dominantFontStyle?: string;
        primaryFontFamily?: string;
        fields?: Array<{
          fieldType?: string;
          label?: string;
          detectedText?: string;
          isBlankValueSlot?: boolean;
          box_2d?: number[];
          fontStyleDescription?: string;
          matchedFontFamily?: string;
          fontWeight?: number;
          estimatedSizePercent?: number;
          textColorHex?: string;
          backgroundColorHex?: string;
          align?: string;
          letterSpacing?: number;
        }>;
      };

      const validTypes = [
        'name',
        'card_number',
        'birth_date',
        'expiry_date',
        'sex',
        'height',
        'eye_color',
        'distinguishing_mark',
        'address',
        'number',
        'authority',
        'photo',
        'logo',
        'signature',
        'qrcode',
        'other',
      ];

      const sanitizedFields = (parsed.fields ?? [])
        .filter((f) => Array.isArray(f.box_2d) && f.box_2d.length === 4)
        .map((f, idx) => {
          const [rawYmin, rawXmin, rawYmax, rawXmax] = f.box_2d!;
          const ymin = Math.max(0, Math.min(985, Number(rawYmin) || 0));
          const xmin = Math.max(0, Math.min(985, Number(rawXmin) || 0));
          const ymax = Math.max(ymin + 12, Math.min(1000, Number(rawYmax) || ymin + 40));
          const xmax = Math.max(xmin + 15, Math.min(1000, Number(rawXmax) || xmin + 100));

          const rawType = String(f.fieldType || 'other').toLowerCase();
          const fieldType = validTypes.includes(rawType) ? rawType : 'other';

          const weightNum = Number(f.fontWeight) || 500;
          const clampedWeight = [400, 500, 600, 700].reduce((prev, curr) =>
            Math.abs(curr - weightNum) < Math.abs(prev - weightNum) ? curr : prev
          );

          const alignRaw = String(f.align || 'left').toLowerCase();
          const align =
            alignRaw === 'center' || alignRaw === 'right' ? alignRaw : 'left';

          return {
            id: `detected-${idx}-${Date.now()}`,
            fieldType,
            label: f.label || `Field ${idx + 1}`,
            detectedText: String(f.detectedText ?? ''),
            isBlankValueSlot: Boolean(f.isBlankValueSlot),
            x: Number((xmin / 10).toFixed(2)),
            y: Number((ymin / 10).toFixed(2)),
            width: Number(((xmax - xmin) / 10).toFixed(2)),
            height: Number(((ymax - ymin) / 10).toFixed(2)),
            fontStyleDescription: f.fontStyleDescription || 'Sans-Serif',
            matchedFontFamily: normalizeFontFamily(f.matchedFontFamily),
            fontWeight: clampedWeight,
            estimatedSizePercent: Math.max(
              1.1,
              Math.min(16, Number(f.estimatedSizePercent) || ((ymax - ymin) / 10) * 0.65)
            ),
            textColorHex: /^#[0-9a-fA-F]{6}$/.test(String(f.textColorHex || ''))
              ? String(f.textColorHex)
              : '#0f172a',
            backgroundColorHex: /^#[0-9a-fA-F]{6}$/.test(String(f.backgroundColorHex || ''))
              ? String(f.backgroundColorHex)
              : '#ffffff',
            align,
            letterSpacing: Math.max(-3, Math.min(15, Number(f.letterSpacing) || 0)),
          };
        });

      res.json({
        dominantFontStyle: parsed.dominantFontStyle || 'Clean Sans-Serif',
        primaryFontFamily: normalizeFontFamily(parsed.primaryFontFamily),
        fields: sanitizedFields,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to analyze uploaded image.';
      res.status(500).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);
  const hmrDisabled = process.env.DISABLE_HMR === 'true';

  if (process.env.NODE_ENV !== 'production') {
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`import "/@vite/env";
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay {}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: hmrDisabled ? false : { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (
            filePath.endsWith(`${path.sep}sw.js`) ||
            filePath.endsWith('.html')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`LayerPatch Studio server running on http://0.0.0.0:${port}`);
  });
}

startServer();
