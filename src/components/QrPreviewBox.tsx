import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { QRErrorLevel } from '../types/editor';
import { resolveDynamicTokens } from '../utils/canvasRenderer';

interface QrPreviewBoxProps {
  value: string;
  fgColor: string;
  bgColor: string;
  errorLevel: QRErrorLevel;
  filename: string;
}

export function QrPreviewBox({
  value,
  fgColor,
  bgColor,
  errorLevel,
  filename,
}: QrPreviewBoxProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resolved =
      resolveDynamicTokens(value || 'SAMPLE', {
        index: 0,
        filename,
      }) || 'SAMPLE';

    QRCode.toCanvas(
      canvas,
      resolved,
      {
        width: 240,
        margin: 1,
        errorCorrectionLevel: errorLevel,
        color: {
          dark: fgColor || '#0f172a',
          light: bgColor || '#ffffff',
        },
      },
      () => {
        // Ignore transient render errors while typing
      }
    );
  }, [value, fgColor, bgColor, errorLevel, filename]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full object-contain pointer-events-none select-none"
    />
  );
}
