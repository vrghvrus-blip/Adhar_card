import { useState } from 'react';
import { ChevronDown, ChevronUp, Maximize2 } from 'lucide-react';
import { useHdImageSrc } from '../hooks/useHdImageSrc';
import { BaseImageAdjustments, BaseImageAsset, ReplacementLayer } from '../types/editor';
import {
  applyTextTransform,
  buildCssFilterString,
  getLayerBackgroundCss,
  resolveDynamicTokens,
} from '../utils/canvasRenderer';
import { QrPreviewBox } from './QrPreviewBox';

function MobileHdLayerImg({
  src,
  alt,
  hdEnhance,
  sharpness,
  style,
}: {
  src: string;
  alt: string;
  hdEnhance?: boolean;
  sharpness?: number;
  style?: React.CSSProperties;
}) {
  const effectiveSharp = sharpness ?? (hdEnhance ? 70 : 0);
  const resolvedSrc = useHdImageSrc(src, effectiveSharp, hdEnhance ? 22 : 0, 700);
  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      style={style}
      className="h-full w-full"
    />
  );
}

interface MobileLivePreviewStripProps {
  baseImage: BaseImageAsset;
  baseAdjustments: BaseImageAdjustments;
  layers: ReplacementLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onExpandPreview: () => void;
}

export function MobileLivePreviewStrip({
  baseImage,
  baseAdjustments,
  layers,
  selectedLayerId,
  onSelectLayer,
  onExpandPreview,
}: MobileLivePreviewStripProps) {
  const [collapsed, setCollapsed] = useState(false);
  const aspectRatio = `${baseImage.width} / ${Math.max(1, baseImage.height)}`;
  const enhancedBaseSrc = useHdImageSrc(
    baseImage.src,
    baseAdjustments.sharpness ?? (baseAdjustments.hdEnhance ? 65 : 0),
    baseAdjustments.textClarity ?? (baseAdjustments.hdEnhance ? 50 : 0),
    800
  );

  return (
    <div className="lg:hidden bg-slate-100 border-b border-slate-200 px-3 py-2 shrink-0">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 py-1"
        >
          {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          Live Preview
        </button>

        <button
          type="button"
          onClick={onExpandPreview}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 py-1 px-2 rounded-md active:bg-blue-50"
        >
          <Maximize2 className="h-3 w-3" />
          Full Preview
        </button>
      </div>

      {!collapsed && (
        <div className="flex justify-center">
          <div
            style={{ aspectRatio }}
            className="relative w-full max-w-[300px] bg-white border border-slate-300 shadow-xs overflow-hidden rounded-xs"
          >
            <img
              src={enhancedBaseSrc}
              alt={baseImage.name}
              referrerPolicy="no-referrer"
              style={{ filter: buildCssFilterString(baseAdjustments) }}
              className="absolute inset-0 w-full h-full object-fill pointer-events-none"
            />
            {layers.map((layer) => {
              if (!layer.visible) return null;
              const isSelected = layer.id === selectedLayerId;
              const resolvedText = applyTextTransform(
                resolveDynamicTokens(layer.text, {
                  index: 0,
                  filename: baseImage.name,
                }),
                layer.textTransform
              );
              const compactHeightPx =
                300 * (baseImage.height / Math.max(1, baseImage.width));
              const fontSizePx = Math.max(
                2.5,
                (layer.fontSizePercent / 100) * compactHeightPx
              );
              const transforms: string[] = [];
              if (layer.rotation) transforms.push(`rotate(${layer.rotation}deg)`);
              if (layer.flipX) transforms.push('scaleX(-1)');

              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  style={{
                    left: `${layer.x}%`,
                    top: `${layer.y}%`,
                    width: `${layer.width}%`,
                    height: `${layer.height}%`,
                    opacity: layer.opacity,
                    transform: transforms.length ? transforms.join(' ') : undefined,
                    background: getLayerBackgroundCss(layer),
                    border:
                      layer.borderWidth > 0 && layer.borderColor !== 'transparent'
                        ? `1px solid ${layer.borderColor}`
                        : undefined,
                  }}
                  className={`absolute overflow-hidden ${
                    isSelected ? 'ring-1 ring-blue-600' : ''
                  }`}
                >
                  {layer.type === 'text' && (
                    <div
                      style={{
                        fontFamily: `${layer.fontFamily}, sans-serif`,
                        fontSize: `${fontSizePx}px`,
                        fontWeight: layer.fontWeight,
                        fontStyle: layer.italic ? 'italic' : 'normal',
                        textDecoration: layer.underline ? 'underline' : 'none',
                        textShadow: layer.textShadow
                          ? '0 0 3px rgba(255,255,255,0.9)'
                          : undefined,
                        color: layer.color,
                        textAlign: layer.align,
                        lineHeight: layer.lineHeight,
                        textRendering: 'optimizeLegibility',
                        WebkitFontSmoothing: 'antialiased',
                      }}
                      className="h-full w-full flex items-center px-0.5 truncate"
                    >
                      <span className="w-full truncate">{resolvedText}</span>
                    </div>
                  )}
                  {layer.type === 'image' && layer.imageSrc && (
                    <MobileHdLayerImg
                      src={layer.imageSrc}
                      alt={layer.name}
                      hdEnhance={layer.imgHdEnhance}
                      sharpness={layer.imgSharpness}
                      style={{
                        objectFit: layer.objectFit,
                        filter: buildCssFilterString({
                          brightness: layer.imgBrightness,
                          contrast: layer.imgContrast,
                          saturate: layer.imgSaturate,
                          grayscale: layer.imgGrayscale,
                        }),
                      }}
                    />
                  )}
                  {layer.type === 'qrcode' && (
                    <QrPreviewBox
                      value={layer.qrValue}
                      fgColor={layer.qrFgColor}
                      bgColor={layer.qrBgColor}
                      errorLevel={layer.qrErrorLevel}
                      filename={baseImage.name}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
