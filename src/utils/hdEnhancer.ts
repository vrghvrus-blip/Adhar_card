/**
 * Client-side HD upscaling, luminance-preserving unsharp masking,
 * and local text/font ink-clarity enhancement (works 100% offline).
 */

export interface HdClarityOptions {
  sharpness: number; // 0..100
  textClarity: number; // 0..100
}

/**
 * Applies fast luminance-based unsharp masking and crisp ink-stroke contrast
 * directly onto an existing 2D canvas context without introducing color noise.
 */
export function applyClarityToContext(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: HdClarityOptions
): void {
  const sharpness = Math.max(0, Math.min(100, options.sharpness || 0));
  const textClarity = Math.max(0, Math.min(100, options.textClarity || 0));
  if (sharpness <= 0 && textClarity <= 0) return;
  if (width < 4 || height < 4) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const total = width * height;

  // Compute luminance channel (0..255)
  const lum = new Float32Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    lum[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }

  // Fast 2-pass separable [1, 2, 1]/4 Gaussian blur on luminance
  const horiz = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    horiz[row] = lum[row];
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      horiz[idx] = (lum[idx - 1] + 2 * lum[idx] + lum[idx + 1]) * 0.25;
    }
    horiz[row + width - 1] = lum[row + width - 1];
  }

  const blurred = new Float32Array(total);
  for (let x = 0; x < width; x++) {
    blurred[x] = horiz[x];
    for (let y = 1; y < height - 1; y++) {
      const idx = y * width + x;
      blurred[idx] = (horiz[idx - width] + 2 * horiz[idx] + horiz[idx + width]) * 0.25;
    }
    blurred[(height - 1) * width + x] = horiz[(height - 1) * width + x];
  }

  const sharpenGain = (sharpness / 100) * 1.45;
  const inkGain = (textClarity / 100) * 0.75;
  const highlightLift = (textClarity / 100) * 10;

  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const alpha = data[p + 3];
    if (alpha === 0) continue;

    const yVal = lum[i];
    const diff = yVal - blurred[i];

    // Noise gate keeps smooth flat surfaces clean while crisping edges & fonts
    let delta = 0;
    if (Math.abs(diff) > 1.8) {
      delta += diff * sharpenGain;
    }

    // Crisp dark font strokes / printed labels against lighter surfaces
    if (inkGain > 0 && diff < -3) {
      delta += diff * inkGain;
    } else if (highlightLift > 0 && yVal > 218 && Math.abs(diff) < 8) {
      // Gently brighten near-white card paper without clipping midtones
      delta += highlightLift * ((yVal - 218) / 37);
    }

    // Clamp edge boost so no harsh halo rings form
    if (delta > 62) delta = 62;
    else if (delta < -62) delta = -62;

    if (delta !== 0) {
      const r = data[p] + delta;
      const g = data[p + 1] + delta;
      const b = data[p + 2] + delta;
      data[p] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

const hdPreviewCache = new Map<string, string>();
const MAX_HD_CACHE_ENTRIES = 12;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for HD enhancement'));
    img.src = src;
  });
}

/**
 * Produces a cached HD-upscaled and sharpened preview image URL for live stage & layer previews.
 */
export async function getHdEnhancedImageUrl(
  src: string,
  options: { sharpness: number; textClarity: number; maxPreviewWidth?: number }
): Promise<string> {
  const s = Math.round(options.sharpness);
  const t = Math.round(options.textClarity);
  const maxW = options.maxPreviewWidth ?? 1400;

  if (!src || (s <= 0 && t <= 0)) return src;

  const key = `${src}|${s}|${t}|${maxW}`;
  const existing = hdPreviewCache.get(key);
  if (existing) return existing;

  const img = await loadImageElement(src);
  const natW = Math.max(1, img.naturalWidth);
  const natH = Math.max(1, img.naturalHeight);

  // Upscale low-res images cleanly up to 2x (capped at maxPreviewWidth for snappy UI)
  let scale = natW < 850 ? 2 : 1;
  if (natW * scale > maxW) {
    scale = Math.max(1, maxW / natW);
  }
  const outW = Math.round(natW * scale);
  const outH = Math.round(natH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);

  applyClarityToContext(ctx, outW, outH, { sharpness: s, textClarity: t });

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return src;

  const objectUrl = URL.createObjectURL(blob);

  if (hdPreviewCache.size >= MAX_HD_CACHE_ENTRIES) {
    const oldestKey = hdPreviewCache.keys().next().value;
    if (oldestKey) {
      const oldUrl = hdPreviewCache.get(oldestKey);
      if (oldUrl && oldUrl.startsWith('blob:')) {
        URL.revokeObjectURL(oldUrl);
      }
      hdPreviewCache.delete(oldestKey);
    }
  }
  hdPreviewCache.set(key, objectUrl);
  return objectUrl;
}
