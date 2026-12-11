import { useEffect, useState } from 'react';
import { getHdEnhancedImageUrl } from '../utils/hdEnhancer';

/**
 * Returns a debounced, cached HD-enhanced preview URL when sharpness or textClarity > 0,
 * or returns the raw source URL immediately when HD clarity is off.
 */
export function useHdImageSrc(
  src: string,
  sharpness = 0,
  textClarity = 0,
  maxPreviewWidth = 1400
): string {
  const [enhancedSrc, setEnhancedSrc] = useState<string>(src);
  const enabled = Boolean(src) && (sharpness > 0 || textClarity > 0);

  useEffect(() => {
    if (!enabled) {
      setEnhancedSrc(src);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      getHdEnhancedImageUrl(src, { sharpness, textClarity, maxPreviewWidth })
        .then((resultUrl) => {
          if (!cancelled) {
            setEnhancedSrc(resultUrl);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setEnhancedSrc(src);
          }
        });
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [src, enabled, sharpness, textClarity, maxPreviewWidth]);

  return enabled ? enhancedSrc : src;
}
