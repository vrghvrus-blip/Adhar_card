import {
  CapturedFontProfile,
  FieldSlotKey,
  ReplacementLayer,
  TextAlign,
} from '../types/editor';
import { loadHtmlImage, sampleBoxSurface } from './canvasRenderer';
import { SAMPLE_PORTRAIT_DATA_URI } from './sampleTemplate';

interface AnalyzedFieldResponse {
  id: string;
  fieldType: FieldSlotKey;
  label: string;
  detectedText: string;
  isBlankValueSlot?: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  fontStyleDescription: string;
  matchedFontFamily: string;
  fontWeight: number;
  estimatedSizePercent: number;
  textColorHex: string;
  backgroundColorHex: string;
  align: TextAlign;
  letterSpacing: number;
}

interface AnalyzeApiResponse {
  dominantFontStyle: string;
  primaryFontFamily: string;
  fields: AnalyzedFieldResponse[];
  error?: string;
}

async function imageSrcToBase64(src: string): Promise<{ dataUrl: string; mimeType: string }> {
  if (src.startsWith('data:')) {
    const mimeMatch = src.match(/^data:([^;]+);/);
    return {
      dataUrl: src,
      mimeType: mimeMatch?.[1] || 'image/jpeg',
    };
  }

  const img = await loadHtmlImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to read image pixels.');
  ctx.drawImage(img, 0, 0);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  return { dataUrl, mimeType: 'image/jpeg' };
}

export async function captureFontsAndFieldsFromImage(imageSrc: string): Promise<{
  fontProfile: CapturedFontProfile;
  layers: ReplacementLayer[];
}> {
  const { dataUrl, mimeType } = await imageSrcToBase64(imageSrc);

  const response = await fetch('/api/analyze-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: dataUrl,
      mimeType,
    }),
  });

  const payload = (await response.json()) as AnalyzeApiResponse;
  if (!response.ok) {
    throw new Error(payload.error || `Image analysis failed (${response.status})`);
  }

  const layers: ReplacementLayer[] = await Promise.all(
    (payload.fields || []).map(async (field) => {
      const isPhoto = field.fieldType === 'photo' || field.fieldType === 'logo';
      const isQr = field.fieldType === 'qrcode';

      let bgColor = field.backgroundColorHex || '#ffffff';
      let bgEnd: string | undefined;
      let bgDir: 'solid' | 'vertical' | 'horizontal' = 'solid';

      if (field.isBlankValueSlot && !isPhoto && !isQr) {
        bgColor = 'transparent';
      } else if (!isPhoto) {
        try {
          const sampled = await sampleBoxSurface(
            imageSrc,
            field.x,
            field.y,
            field.width,
            field.height
          );
          bgColor = sampled.backgroundColor;
          bgEnd = sampled.backgroundColorEnd;
          bgDir = sampled.backgroundDirection;
        } catch {
          // Keep model-estimated background color
        }
      }

      return {
        id: field.id,
        name: field.label,
        type: isPhoto ? 'image' : isQr ? 'qrcode' : 'text',
        fieldKey: field.fieldType,
        capturedFontLabel: `${field.matchedFontFamily} · ${field.fontWeight}`,
        visible: true,
        locked: false,
        x: field.x,
        y: field.y,
        width: field.width,
        height: field.height,
        opacity: 1,
        borderRadius: field.fieldType === 'photo' ? 4 : 1,
        backgroundColor: bgColor,
        backgroundColorEnd: bgEnd,
        backgroundDirection: bgDir,
        text: field.detectedText || (isPhoto || isQr ? '' : field.label),
        fontFamily: field.matchedFontFamily || payload.primaryFontFamily || 'Plus Jakarta Sans',
        fontSizePercent: field.estimatedSizePercent || 3.2,
        fontWeight: field.fontWeight || 500,
        color: field.textColorHex || '#0f172a',
        align: field.align || 'left',
        letterSpacing: field.letterSpacing || 0,
        lineHeight: 1.15,
        paddingX: 0.25,
        imageSrc: field.fieldType === 'photo' ? SAMPLE_PORTRAIT_DATA_URI : '',
        objectFit: field.fieldType === 'logo' ? 'contain' : 'cover',
        qrValue: isQr ? field.detectedText || 'SAMPLE-{{row}}' : '',
        qrFgColor: '#0f172a',
        qrBgColor: bgColor === 'transparent' ? '#ffffff' : bgColor,
        qrErrorLevel: 'M',
        borderColor: 'transparent',
        borderWidth: 0,
      };
    })
  );

  return {
    fontProfile: {
      dominantFontStyle: payload.dominantFontStyle,
      primaryFontFamily: payload.primaryFontFamily,
      detectedCount: layers.length,
    },
    layers,
  };
}
