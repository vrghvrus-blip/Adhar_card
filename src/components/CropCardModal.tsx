import { useEffect, useRef, useState } from 'react';
import { Check, Crop, Sparkles, X } from 'lucide-react';
import { BaseImageAsset } from '../types/editor';
import { cropImageAsset, detectCardCropRegion } from '../utils/canvasRenderer';

interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type HandleDir = 'nw' | 'ne' | 'se' | 'sw' | 'move';

interface CropCardModalProps {
  open: boolean;
  baseImage: BaseImageAsset;
  onClose: () => void;
  onApplyCrop: (croppedAsset: BaseImageAsset, cropRectPct: CropRect) => void;
}

export function CropCardModal({
  open,
  baseImage,
  onClose,
  onApplyCrop,
}: CropCardModalProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 5, y: 5, width: 90, height: 90 });
  const [isApplying, setIsApplying] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);

  const dragRef = useRef<{
    dir: HandleDir;
    startX: number;
    startY: number;
    orig: CropRect;
    rect: DOMRect;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setCrop({ x: 5, y: 5, width: 90, height: 90 });
  }, [open, baseImage.src]);

  useEffect(() => {
    if (!open) return;

    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = ((e.clientX - d.startX) / d.rect.width) * 100;
      const dy = ((e.clientY - d.startY) / d.rect.height) * 100;
      const o = d.orig;

      if (d.dir === 'move') {
        const nx = Math.max(0, Math.min(100 - o.width, o.x + dx));
        const ny = Math.max(0, Math.min(100 - o.height, o.y + dy));
        setCrop({
          ...o,
          x: Number(nx.toFixed(2)),
          y: Number(ny.toFixed(2)),
        });
        return;
      }

      let nx = o.x;
      let ny = o.y;
      let nw = o.width;
      let nh = o.height;

      if (d.dir.includes('e')) {
        nw = Math.max(10, Math.min(100 - o.x, o.width + dx));
      }
      if (d.dir.includes('s')) {
        nh = Math.max(10, Math.min(100 - o.y, o.height + dy));
      }
      if (d.dir.includes('w')) {
        const right = o.x + o.width;
        nx = Math.max(0, Math.min(right - 10, o.x + dx));
        nw = right - nx;
      }
      if (d.dir.includes('n')) {
        const bottom = o.y + o.height;
        ny = Math.max(0, Math.min(bottom - 10, o.y + dy));
        nh = bottom - ny;
      }

      setCrop({
        x: Number(nx.toFixed(2)),
        y: Number(ny.toFixed(2)),
        width: Number(nw.toFixed(2)),
        height: Number(nh.toFixed(2)),
      });
    };

    const onUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [open]);

  if (!open) return null;

  const startDrag = (e: React.PointerEvent, dir: HandleDir) => {
    e.stopPropagation();
    if (!frameRef.current) return;
    dragRef.current = {
      dir,
      startX: e.clientX,
      startY: e.clientY,
      orig: crop,
      rect: frameRef.current.getBoundingClientRect(),
    };
  };

  const handleAutoDetect = async () => {
    setIsDetecting(true);
    try {
      const detected = await detectCardCropRegion(baseImage.src);
      setCrop(detected);
    } finally {
      setIsDetecting(false);
    }
  };

  const handleApply = async () => {
    if (isApplying) return;
    setIsApplying(true);
    try {
      const cropped = await cropImageAsset(baseImage.src, baseImage.name, crop);
      onApplyCrop(cropped, crop);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Crop &amp; Isolate Card</h3>
              <p className="text-[11px] text-slate-500">
                Trim outer borders and automatically upscale &amp; remap all field boxes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 bg-slate-100 flex flex-col items-center gap-3">
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleAutoDetect}
              disabled={isDetecting}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isDetecting ? 'Detecting Card...' : 'Auto-Detect Card Area'}
            </button>

            <span className="text-[11px] font-mono tabular-nums text-slate-600">
              {Math.round((crop.width / 100) * baseImage.width)} ×{' '}
              {Math.round((crop.height / 100) * baseImage.height)} px
            </span>
          </div>

          <div
            ref={frameRef}
            style={{
              aspectRatio: `${baseImage.width} / ${Math.max(1, baseImage.height)}`,
            }}
            className="relative w-full max-h-[55vh] bg-slate-900/10 border border-slate-300 select-none overflow-hidden"
          >
            <img
              src={baseImage.src}
              alt={baseImage.name}
              draggable={false}
              className="w-full h-full object-fill pointer-events-none select-none"
            />

            {/* Dimmed overlay via outer box-shadow on crop frame */}
            <div
              onPointerDown={(e) => startDrag(e, 'move')}
              style={{
                left: `${crop.x}%`,
                top: `${crop.y}%`,
                width: `${crop.width}%`,
                height: `${crop.height}%`,
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.52)',
                touchAction: 'none',
              }}
              className="absolute border-2 border-blue-500 cursor-move"
            >
              {(['nw', 'ne', 'se', 'sw'] as const).map((dir) => {
                const posCls =
                  dir === 'nw'
                    ? '-top-2 -left-2 cursor-nwse-resize'
                    : dir === 'ne'
                      ? '-top-2 -right-2 cursor-nesw-resize'
                      : dir === 'se'
                        ? '-bottom-2 -right-2 cursor-nwse-resize'
                        : '-bottom-2 -left-2 cursor-nesw-resize';
                return (
                  <div
                    key={dir}
                    onPointerDown={(e) => startDrag(e, dir)}
                    style={{ touchAction: 'none' }}
                    className={`absolute w-4 h-4 bg-white border-2 border-blue-600 rounded-xs ${posCls}`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-end gap-2 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={isApplying}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg"
          >
            <Check className="h-3.5 w-3.5" />
            {isApplying ? 'Cropping...' : 'Apply Card Crop'}
          </button>
        </div>
      </div>
    </div>
  );
}
