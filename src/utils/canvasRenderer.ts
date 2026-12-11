import QRCode from 'qrcode';
import {
  BaseImageAdjustments,
  BaseImageAsset,
  ExportSettings,
  ReplacementLayer,
  TextTransformMode,
} from '../types/editor';
import { applyClarityToContext } from './hdEnhancer';

const imageCache = new Map<string, HTMLImageElement>();

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  if (imageCache.has(src)) {
    const cached = imageCache.get(src)!;
    if (cached.complete && cached.naturalWidth > 0) {
      return Promise.resolve(cached);
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error(`Failed to load image: ${src.slice(0, 64)}`));
    };
    img.src = src;
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export async function loadBaseImageFromFile(file: File): Promise<BaseImageAsset> {
  const src = await readFileAsDataUrl(file);
  const img = await loadHtmlImage(src);
  return {
    name: file.name,
    src,
    width: img.naturalWidth,
    height: img.naturalHeight,
  };
}

export function resolveDynamicTokens(
  rawText: string,
  context: { index: number; filename: string }
): string {
  const cleanName = context.filename.replace(/\.[^/.]+$/, '');
  const today = new Date().toISOString().slice(0, 10);
  const paddedIndex = String(context.index + 1).padStart(3, '0');

  return rawText
    .replace(/\{\{\s*index\s*\}\}/gi, String(context.index + 1))
    .replace(/\{\{\s*row\s*\}\}/gi, paddedIndex)
    .replace(/\{\{\s*filename\s*\}\}/gi, cleanName)
    .replace(/\{\{\s*date\s*\}\}/gi, today);
}

export function applyTextTransform(text: string, mode?: TextTransformMode): string {
  if (!mode || mode === 'none') return text;
  if (mode === 'uppercase') return text.toUpperCase();
  if (mode === 'lowercase') return text.toLowerCase();
  return text.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function buildCssFilterString(adj?: {
  brightness?: number;
  contrast?: number;
  saturate?: number;
  grayscale?: number;
}): string {
  if (!adj) return 'none';
  const b = adj.brightness ?? 100;
  const c = adj.contrast ?? 100;
  const s = adj.saturate ?? 100;
  const g = adj.grayscale ?? 0;
  if (b === 100 && c === 100 && s === 100 && g === 0) return 'none';
  return `brightness(${b}%) contrast(${c}%) saturate(${s}%) grayscale(${g}%)`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  letterSpacing: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      const metricsWidth =
        ctx.measureText(candidate).width + Math.max(0, candidate.length - 1) * letterSpacing;
      if (metricsWidth <= maxWidth || !currentLine) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }
  }
  return lines;
}

function drawTextWithLetterSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number
) {
  if (!letterSpacing) {
    ctx.fillText(text, x, y);
    return;
  }
  const chars = Array.from(text);
  let cursorX = x;
  for (const ch of chars) {
    ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + letterSpacing;
  }
}

export async function sampleEdgeColor(
  imageSrc: string,
  normX: number,
  normY: number
): Promise<string> {
  const img = await loadHtmlImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '#ffffff';
  ctx.drawImage(img, 0, 0);

  const px = Math.min(
    img.naturalWidth - 1,
    Math.max(0, Math.round((normX / 100) * img.naturalWidth))
  );
  const py = Math.min(
    img.naturalHeight - 1,
    Math.max(0, Math.round((normY / 100) * img.naturalHeight))
  );

  const [r, g, b] = ctx.getImageData(px, py, 1, 1).data;
  return (
    '#' +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function getLayerBackgroundCss(layer: ReplacementLayer): string {
  if (!layer.backgroundColor || layer.backgroundColor === 'transparent') {
    return 'transparent';
  }
  if (
    layer.backgroundDirection === 'vertical' &&
    layer.backgroundColorEnd &&
    layer.backgroundColorEnd !== layer.backgroundColor
  ) {
    return `linear-gradient(180deg, ${layer.backgroundColor}, ${layer.backgroundColorEnd})`;
  }
  if (
    layer.backgroundDirection === 'horizontal' &&
    layer.backgroundColorEnd &&
    layer.backgroundColorEnd !== layer.backgroundColor
  ) {
    return `linear-gradient(90deg, ${layer.backgroundColor}, ${layer.backgroundColorEnd})`;
  }
  return layer.backgroundColor;
}

function rgbDist(a: [number, number, number], b: [number, number, number]): number {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

function toHex(rgb: [number, number, number]): string {
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/**
 * Samples top, bottom, left, right border pixels around a box and automatically
 * chooses solid or gradient fill if the underlying card surface shifts across the box.
 */
export async function sampleBoxSurface(
  imageSrc: string,
  normX: number,
  normY: number,
  normW: number,
  normH: number
): Promise<{
  backgroundColor: string;
  backgroundColorEnd?: string;
  backgroundDirection: 'solid' | 'vertical' | 'horizontal';
}> {
  const img = await loadHtmlImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { backgroundColor: '#ffffff', backgroundDirection: 'solid' };
  ctx.drawImage(img, 0, 0);

  const pick = (nx: number, ny: number): [number, number, number] => {
    const px = Math.min(img.naturalWidth - 1, Math.max(0, Math.round((nx / 100) * img.naturalWidth)));
    const py = Math.min(img.naturalHeight - 1, Math.max(0, Math.round((ny / 100) * img.naturalHeight)));
    const d = ctx.getImageData(px, py, 1, 1).data;
    return [d[0], d[1], d[2]];
  };

  const top = pick(normX + normW * 0.5, Math.max(0.1, normY - 0.25));
  const bottom = pick(normX + normW * 0.5, Math.min(99.9, normY + normH + 0.25));
  const left = pick(Math.max(0.1, normX - 0.25), normY + normH * 0.5);
  const right = pick(Math.min(99.9, normX + normW + 0.25), normY + normH * 0.5);

  const vDiff = rgbDist(top, bottom);
  const hDiff = rgbDist(left, right);

  if (vDiff > 12 && vDiff >= hDiff) {
    return {
      backgroundColor: toHex(top),
      backgroundColorEnd: toHex(bottom),
      backgroundDirection: 'vertical',
    };
  }
  if (hDiff > 12) {
    return {
      backgroundColor: toHex(left),
      backgroundColorEnd: toHex(right),
      backgroundDirection: 'horizontal',
    };
  }
  return {
    backgroundColor: toHex(top),
    backgroundColorEnd: undefined,
    backgroundDirection: 'solid',
  };
}

/**
 * Automatically detects an inner card rectangle inside an image that has uniform outer margins.
 * Returns normalized 0..100 percentages.
 */
export async function detectCardCropRegion(imageSrc: string): Promise<{
  x: number;
  y: number;
  width: number;
  height: number;
}> {
  const img = await loadHtmlImage(imageSrc);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { x: 5, y: 5, width: 90, height: 90 };
  ctx.drawImage(img, 0, 0);

  const data = ctx.getImageData(0, 0, w, h).data;
  const at = (px: number, py: number): [number, number, number] => {
    const o = (py * w + px) * 4;
    return [data[o], data[o + 1], data[o + 2]];
  };

  // Sample outer corner background
  const bg = at(Math.min(w - 1, 6), Math.min(h - 1, 6));

  // Focus on lower/center area if there's a logo above (scan connected non-bg rows)
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  let denseRowCount = 0;

  for (let y = 0; y < h; y++) {
    let rowHits = 0;
    let rMin = w;
    let rMax = 0;
    for (let x = 0; x < w; x++) {
      if (rgbDist(at(x, y), bg) > 20) {
        rowHits++;
        if (x < rMin) rMin = x;
        if (x > rMax) rMax = x;
      }
    }
    // Exclude bottom-corner tiny watermarks by requiring wide card body (>18% image width)
    if (rowHits > w * 0.18 && rMax - rMin < w * 0.96) {
      denseRowCount++;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (rMin < minX) minX = rMin;
      if (rMax > maxX) maxX = rMax;
    }
  }

  if (denseRowCount < h * 0.15 || maxX <= minX || maxY <= minY) {
    return { x: 4, y: 4, width: 92, height: 92 };
  }

  // Refine bounds around the largest contiguous vertical block (keeps main card, skips floating top logo)
  const blockRows: number[] = [];
  for (let y = Math.floor(h * 0.25); y < h; y++) {
    let rowHits = 0;
    for (let x = minX; x <= maxX; x++) {
      if (rgbDist(at(x, y), bg) > 20) rowHits++;
    }
    if (rowHits > (maxX - minX) * 0.72) {
      blockRows.push(y);
    }
  }

  if (blockRows.length > h * 0.2) {
    minY = blockRows[0];
    maxY = blockRows[blockRows.length - 1];
    let cMinX = w;
    let cMaxX = 0;
    const midY = Math.round((minY + maxY) / 2);
    for (let x = 0; x < w; x++) {
      if (rgbDist(at(x, midY), bg) > 20) {
        if (x < cMinX) cMinX = x;
        if (x > cMaxX) cMaxX = x;
      }
    }
    if (cMaxX - cMinX > w * 0.2) {
      minX = cMinX;
      maxX = cMaxX;
    }
  }

  return {
    x: Number(((minX / w) * 100).toFixed(2)),
    y: Number(((minY / h) * 100).toFixed(2)),
    width: Number((((maxX - minX) / w) * 100).toFixed(2)),
    height: Number((((maxY - minY) / h) * 100).toFixed(2)),
  };
}

export async function cropImageAsset(
  imageSrc: string,
  originalName: string,
  cropPct: { x: number; y: number; width: number; height: number }
): Promise<BaseImageAsset> {
  const img = await loadHtmlImage(imageSrc);
  const sx = Math.max(0, Math.round((cropPct.x / 100) * img.naturalWidth));
  const sy = Math.max(0, Math.round((cropPct.y / 100) * img.naturalHeight));
  const sw = Math.max(16, Math.round((cropPct.width / 100) * img.naturalWidth));
  const sh = Math.max(16, Math.round((cropPct.height / 100) * img.naturalHeight));

  // Upscale small cropped cards cleanly so editor & exports are crisp
  const scale = sw < 900 ? Math.min(3, Math.ceil(900 / sw)) : 1;
  const outW = Math.round(sw * scale);
  const outH = Math.round(sh * scale);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to crop image');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  const stem = originalName.replace(/\.[^/.]+$/, '');
  return {
    name: `${stem}-card.png`,
    src: canvas.toDataURL('image/png'),
    width: outW,
    height: outH,
  };
}

function fitTextToBox(
  ctx: CanvasRenderingContext2D,
  text: string,
  baseFontPx: number,
  fontPrefix: string,
  fontFamily: string,
  innerWidth: number,
  innerHeight: number,
  letterSpacingRatio: number,
  lineHeight: number
): { fontSizePx: number; letterSpacePx: number; lines: string[] } {
  const minFontPx = Math.max(4, baseFontPx * 0.45);
  let candidatePx = baseFontPx;

  while (candidatePx >= minFontPx) {
    const lsPx = (letterSpacingRatio / 100) * candidatePx;
    ctx.font = `${fontPrefix} ${candidatePx}px ${fontFamily}, sans-serif`;
    const lines = wrapTextLines(ctx, text, innerWidth, lsPx);
    const totalH = lines.length * candidatePx * lineHeight;
    const widestLine = Math.max(
      0,
      ...lines.map(
        (line) => ctx.measureText(line).width + Math.max(0, line.length - 1) * lsPx
      )
    );

    if (totalH <= innerHeight * 1.04 && widestLine <= innerWidth * 1.01) {
      return { fontSizePx: candidatePx, letterSpacePx: lsPx, lines };
    }
    candidatePx -= Math.max(0.5, baseFontPx * 0.05);
  }

  const finalLs = (letterSpacingRatio / 100) * minFontPx;
  ctx.font = `${fontPrefix} ${minFontPx}px ${fontFamily}, sans-serif`;
  return {
    fontSizePx: minFontPx,
    letterSpacePx: finalLs,
    lines: wrapTextLines(ctx, text, innerWidth, finalLs),
  };
}

export async function renderCompositeImage(options: {
  baseImageSrc: string;
  baseFilename: string;
  layers: ReplacementLayer[];
  baseAdjustments?: BaseImageAdjustments;
  overrides?: Record<string, string>;
  batchIndex?: number;
  referenceSize?: { width: number; height: number };
  exportSettings: ExportSettings;
}): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const {
    baseImageSrc,
    baseFilename,
    layers,
    baseAdjustments,
    overrides = {},
    batchIndex = 0,
    referenceSize,
    exportSettings,
  } = options;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const baseImg = await loadHtmlImage(baseImageSrc);
  const rawW =
    exportSettings.sizeMode === 'reference' && referenceSize
      ? referenceSize.width
      : baseImg.naturalWidth;
  const rawH =
    exportSettings.sizeMode === 'reference' && referenceSize
      ? referenceSize.height
      : baseImg.naturalHeight;

  const desiredScale =
    exportSettings.hdScale === '4x'
      ? 4
      : exportSettings.hdScale === '2x'
        ? Math.max(2, rawW < 700 ? 3 : 2)
        : baseAdjustments?.hdEnhance
          ? Math.max(2, rawW < 900 ? 3 : 2)
          : rawW < 900
            ? 3
            : rawW < 1400
              ? 2
              : 1;

  const maxSide = 3200;
  const maxAllowedScale = maxSide / Math.max(1, rawW, rawH);
  const clarityScale = Math.max(1, Math.min(desiredScale, maxAllowedScale));
  const targetWidth = Math.round(rawW * clarityScale);
  const targetHeight = Math.round(rawH * clarityScale);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Draw base image with optional adjustments
  if (exportSettings.format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }
  ctx.save();
  ctx.filter = buildCssFilterString(baseAdjustments);
  ctx.drawImage(baseImg, 0, 0, targetWidth, targetHeight);
  ctx.restore();

  // Apply HD Photo & Clear Fonts luminance sharpening onto the base layer
  const baseSharpness =
    baseAdjustments?.sharpness ?? (baseAdjustments?.hdEnhance ? 65 : 0);
  const baseTextClarity =
    baseAdjustments?.textClarity ?? (baseAdjustments?.hdEnhance ? 50 : 0);
  if (baseSharpness > 0 || baseTextClarity > 0) {
    applyClarityToContext(ctx, targetWidth, targetHeight, {
      sharpness: baseSharpness,
      textClarity: baseTextClarity,
    });
  }

  // Render visible layers in order
  for (const layer of layers) {
    if (!layer.visible) continue;

    const lx = (layer.x / 100) * targetWidth;
    const ly = (layer.y / 100) * targetHeight;
    const lw = (layer.width / 100) * targetWidth;
    const lh = (layer.height / 100) * targetHeight;
    const scaledRadius = (layer.borderRadius / 300) * Math.min(targetWidth, targetHeight);
    const angleRad = ((layer.rotation ?? 0) * Math.PI) / 180;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));

    // Apply rotation and optional horizontal flip around layer center
    const cx = lx + lw / 2;
    const cy = ly + lh / 2;
    ctx.translate(cx, cy);
    if (angleRad !== 0) ctx.rotate(angleRad);
    if (layer.flipX) ctx.scale(-1, 1);
    ctx.translate(-cx, -cy);

    // Background patch fill with optional gradient match & subtle edge feather
    if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
      ctx.save();
      drawRoundedRectPath(ctx, lx, ly, lw, lh, scaledRadius);
      if (
        layer.backgroundDirection === 'vertical' &&
        layer.backgroundColorEnd &&
        layer.backgroundColorEnd !== layer.backgroundColor
      ) {
        const grad = ctx.createLinearGradient(lx, ly, lx, ly + lh);
        grad.addColorStop(0, layer.backgroundColor);
        grad.addColorStop(1, layer.backgroundColorEnd);
        ctx.fillStyle = grad;
      } else if (
        layer.backgroundDirection === 'horizontal' &&
        layer.backgroundColorEnd &&
        layer.backgroundColorEnd !== layer.backgroundColor
      ) {
        const grad = ctx.createLinearGradient(lx, ly, lx + lw, ly);
        grad.addColorStop(0, layer.backgroundColor);
        grad.addColorStop(1, layer.backgroundColorEnd);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = layer.backgroundColor;
      }
      if (layer.type === 'text' || layer.type === 'qrcode') {
        ctx.shadowColor = layer.backgroundColor;
        ctx.shadowBlur = Math.max(2, clarityScale * 1.5);
      }
      ctx.fill();
      ctx.restore();
    }

    if (layer.type === 'text') {
      const rawValue = overrides[layer.id] ?? layer.text;
      const tokenResolved = resolveDynamicTokens(rawValue, {
        index: batchIndex,
        filename: baseFilename,
      });
      const resolvedText = applyTextTransform(tokenResolved, layer.textTransform);

      const baseFontSizePx = Math.max(5, (layer.fontSizePercent / 100) * targetHeight);
      const padPx = Math.max(0, (layer.paddingX / 100) * targetWidth);
      const innerW = Math.max(8, lw - padPx * 2);
      const innerH = Math.max(6, lh);
      const fontPrefix = `${layer.italic ? 'italic ' : ''}${layer.fontWeight}`;

      const { fontSizePx, letterSpacePx, lines } = fitTextToBox(
        ctx,
        resolvedText,
        baseFontSizePx,
        fontPrefix,
        layer.fontFamily,
        innerW,
        innerH,
        layer.letterSpacing,
        layer.lineHeight
      );

      ctx.font = `${fontPrefix} ${fontSizePx}px ${layer.fontFamily}, sans-serif`;
      ctx.fillStyle = layer.color;
      ctx.textBaseline = 'middle';
      if ('textRendering' in ctx) {
        (ctx as CanvasRenderingContext2D & { textRendering?: string }).textRendering =
          'optimizeLegibility';
      }

      if (layer.textShadow) {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
        ctx.shadowBlur = Math.max(2, clarityScale * 2);
      }

      drawRoundedRectPath(ctx, lx, ly, lw, lh, scaledRadius);
      ctx.clip();

      const lineStep = fontSizePx * layer.lineHeight;
      const totalTextHeight = lines.length * lineStep;
      const startY = ly + lh / 2 - totalTextHeight / 2 + lineStep / 2;

      lines.forEach((line, idx) => {
        const lineY = startY + idx * lineStep;
        const measuredW =
          ctx.measureText(line).width + Math.max(0, line.length - 1) * letterSpacePx;
        let lineX = lx + padPx;
        if (layer.align === 'center') {
          lineX = lx + (lw - measuredW) / 2;
        } else if (layer.align === 'right') {
          lineX = lx + lw - padPx - measuredW;
        }
        drawTextWithLetterSpacing(ctx, line, lineX, lineY, letterSpacePx);

        if (layer.underline && measuredW > 0) {
          ctx.save();
          ctx.strokeStyle = layer.color;
          ctx.lineWidth = Math.max(1, fontSizePx * 0.06);
          ctx.beginPath();
          const underlineY = lineY + fontSizePx * 0.44;
          ctx.moveTo(lineX, underlineY);
          ctx.lineTo(lineX + measuredW, underlineY);
          ctx.stroke();
          ctx.restore();
        }
      });
    } else if (layer.type === 'image') {
      const imgSrc = overrides[layer.id] || layer.imageSrc;
      if (imgSrc) {
        try {
          const repImg = await loadHtmlImage(imgSrc);
          ctx.save();
          drawRoundedRectPath(ctx, lx, ly, lw, lh, scaledRadius);
          ctx.clip();

          const filterStr = buildCssFilterString({
            brightness: layer.imgBrightness,
            contrast: layer.imgContrast,
            saturate: layer.imgSaturate,
            grayscale: layer.imgGrayscale,
          });

          let dw = lw;
          let dh = lh;
          let dx = lx;
          let dy = ly;

          if (layer.objectFit !== 'fill') {
            const imgAspect = repImg.naturalWidth / repImg.naturalHeight;
            const boxAspect = lw / lh;

            if (layer.objectFit === 'cover') {
              if (imgAspect > boxAspect) {
                dh = lh;
                dw = lh * imgAspect;
                dx = lx - (dw - lw) / 2;
              } else {
                dw = lw;
                dh = lw / imgAspect;
                dy = ly - (dh - lh) / 2;
              }
            } else {
              if (imgAspect > boxAspect) {
                dw = lw;
                dh = lw / imgAspect;
                dy = ly + (lh - dh) / 2;
              } else {
                dh = lh;
                dw = lh * imgAspect;
                dx = lx + (lw - dw) / 2;
              }
            }
          }

          const layerSharp =
            layer.imgSharpness ?? (layer.imgHdEnhance ? 70 : 0);
          if (layerSharp > 0) {
            const offW = Math.max(8, Math.round(dw));
            const offH = Math.max(8, Math.round(dh));
            const offCanvas = document.createElement('canvas');
            offCanvas.width = offW;
            offCanvas.height = offH;
            const offCtx = offCanvas.getContext('2d');
            if (offCtx) {
              offCtx.imageSmoothingEnabled = true;
              offCtx.imageSmoothingQuality = 'high';
              offCtx.filter = filterStr;
              offCtx.drawImage(repImg, 0, 0, offW, offH);
              offCtx.filter = 'none';
              applyClarityToContext(offCtx, offW, offH, {
                sharpness: layerSharp,
                textClarity: layer.imgHdEnhance ? 22 : 0,
              });
              ctx.drawImage(offCanvas, dx, dy, dw, dh);
            } else {
              ctx.filter = filterStr;
              ctx.drawImage(repImg, dx, dy, dw, dh);
            }
          } else {
            ctx.filter = filterStr;
            ctx.drawImage(repImg, dx, dy, dw, dh);
          }
          ctx.restore();
        } catch {
          // Skip broken replacement image cleanly
        }
      }
    } else if (layer.type === 'qrcode') {
      const rawQr = overrides[layer.id] ?? layer.qrValue;
      const resolvedQr =
        resolveDynamicTokens(rawQr, {
          index: batchIndex,
          filename: baseFilename,
        }) || 'SAMPLE';

      const qrSize = Math.max(48, Math.round(Math.min(lw, lh)));
      const qrCanvas = document.createElement('canvas');
      await QRCode.toCanvas(qrCanvas, resolvedQr, {
        width: qrSize,
        margin: 1,
        errorCorrectionLevel: layer.qrErrorLevel,
        color: {
          dark: layer.qrFgColor || '#0f172a',
          light: layer.qrBgColor || '#ffffff',
        },
      });

      drawRoundedRectPath(ctx, lx, ly, lw, lh, scaledRadius);
      ctx.clip();
      const drawX = lx + (lw - qrSize) / 2;
      const drawY = ly + (lh - qrSize) / 2;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrCanvas, drawX, drawY, qrSize, qrSize);
      ctx.imageSmoothingEnabled = true;
    }

    // Optional border stroke on any layer type (framed photos, bordered badges, patches)
    if (layer.borderWidth > 0 && layer.borderColor && layer.borderColor !== 'transparent') {
      drawRoundedRectPath(ctx, lx, ly, lw, lh, scaledRadius);
      ctx.strokeStyle = layer.borderColor;
      ctx.lineWidth = Math.max(1, (layer.borderWidth / 300) * Math.min(targetWidth, targetHeight));
      ctx.stroke();
    }

    ctx.restore();
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode output image'));
      },
      exportSettings.format,
      exportSettings.quality
    );
  });

  const dataUrl = URL.createObjectURL(blob);
  return { blob, dataUrl, width: targetWidth, height: targetHeight };
}

export function getExtensionForFormat(format: ExportSettings['format']): string {
  if (format === 'image/jpeg') return 'jpg';
  if (format === 'image/webp') return 'webp';
  return 'png';
}
