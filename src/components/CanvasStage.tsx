import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  Grid,
  Minus,
  Pipette,
  Plus,
  Redo2,
  SlidersHorizontal,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useHdImageSrc } from '../hooks/useHdImageSrc';
import { BaseImageAdjustments, BaseImageAsset, ReplacementLayer } from '../types/editor';
import {
  applyTextTransform,
  buildCssFilterString,
  getLayerBackgroundCss,
  resolveDynamicTokens,
  sampleEdgeColor,
} from '../utils/canvasRenderer';
import { QrPreviewBox } from './QrPreviewBox';

function HdLayerImg({
  src,
  alt,
  hdEnhance,
  sharpness,
  style,
  className,
}: {
  src: string;
  alt: string;
  hdEnhance?: boolean;
  sharpness?: number;
  style?: React.CSSProperties;
  className?: string;
}) {
  const effectiveSharp = sharpness ?? (hdEnhance ? 70 : 0);
  const resolvedSrc = useHdImageSrc(src, effectiveSharp, hdEnhance ? 22 : 0, 900);
  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      style={style}
      className={className}
    />
  );
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragState {
  mode: 'move' | 'resize';
  layerId: string;
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  stageRect: DOMRect;
}

interface CanvasStageProps {
  baseImage: BaseImageAsset;
  baseAdjustments: BaseImageAdjustments;
  layers: ReplacementLayer[];
  selectedLayerId: string | null;
  eyedropperActive: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (id: string, patch: Partial<ReplacementLayer>, recordHistory?: boolean) => void;
  onUploadBaseImage: (file: File) => void;
  onEyedropColor: (hex: string) => void;
  onCancelEyedropper: () => void;
  onDrawBoxLayer?: (rect: { x: number; y: number; width: number; height: number }) => void;
  onOpenMobileAdjust?: () => void;
  onToggleBaseHd?: () => void;
}

export function CanvasStage({
  baseImage,
  baseAdjustments,
  layers,
  selectedLayerId,
  eyedropperActive,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSelectLayer,
  onUpdateLayer,
  onUploadBaseImage,
  onEyedropColor,
  onCancelEyedropper,
  onDrawBoxLayer,
  onOpenMobileAdjust,
  onToggleBaseHd,
}: CanvasStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState<number>(1);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [peekOriginal, setPeekOriginal] = useState<boolean>(false);
  const [drawMode, setDrawMode] = useState<boolean>(false);
  const [drawDraft, setDrawDraft] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    rect: DOMRect;
  } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [isDragOverFile, setIsDragOverFile] = useState<boolean>(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [stagePixelSize, setStagePixelSize] = useState<{ width: number; height: number }>({
    width: 680,
    height: 468,
  });

  const baseSharpness =
    baseAdjustments.sharpness ?? (baseAdjustments.hdEnhance ? 65 : 0);
  const baseTextClarity =
    baseAdjustments.textClarity ?? (baseAdjustments.hdEnhance ? 50 : 0);
  const isHdActive = baseSharpness > 0 || baseTextClarity > 0 || Boolean(baseAdjustments.hdEnhance);
  const enhancedBaseSrc = useHdImageSrc(
    baseImage.src,
    baseSharpness,
    baseTextClarity,
    1400
  );

  // Compute responsive stage size that fits cleanly inside desktop or phone viewports
  useEffect(() => {
    const computeFitSize = () => {
      const el = containerRef.current;
      if (!el) return;
      const isCompact = window.innerWidth < 1024;
      const padX = isCompact ? 20 : 64;
      const padY = isCompact ? 20 : 64;
      const availW = Math.max(260, el.clientWidth - padX);
      const availH = Math.max(200, el.clientHeight - padY);
      const imgAspect = baseImage.width / Math.max(1, baseImage.height);

      let w = availW;
      let h = w / imgAspect;
      if (h > availH) {
        h = availH;
        w = h * imgAspect;
      }

      setStagePixelSize({
        width: Math.round(w * zoom),
        height: Math.round(h * zoom),
      });
    };

    computeFitSize();
    const observer = new ResizeObserver(computeFitSize);
    if (containerRef.current) observer.observe(containerRef.current);
    window.addEventListener('resize', computeFitSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', computeFitSize);
    };
  }, [baseImage.width, baseImage.height, zoom]);

  // Handle pointer move / up during drag or resize
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dxPct = ((e.clientX - dragState.startClientX) / dragState.stageRect.width) * 100;
      const dyPct = ((e.clientY - dragState.startClientY) / dragState.stageRect.height) * 100;

      if (dragState.mode === 'move') {
        let nextX = dragState.origX + dxPct;
        let nextY = dragState.origY + dyPct;

        const centerX = nextX + dragState.origW / 2;
        const centerY = nextY + dragState.origH / 2;
        if (Math.abs(centerX - 50) < 0.7) nextX = 50 - dragState.origW / 2;
        if (Math.abs(centerY - 50) < 0.7) nextY = 50 - dragState.origH / 2;

        onUpdateLayer(
          dragState.layerId,
          {
            x: Number(nextX.toFixed(2)),
            y: Number(nextY.toFixed(2)),
          },
          false
        );
      } else if (dragState.mode === 'resize' && dragState.handle) {
        let nx = dragState.origX;
        let ny = dragState.origY;
        let nw = dragState.origW;
        let nh = dragState.origH;
        const h = dragState.handle;

        if (h.includes('e')) {
          nw = Math.max(2.5, dragState.origW + dxPct);
        }
        if (h.includes('s')) {
          nh = Math.max(2.5, dragState.origH + dyPct);
        }
        if (h.includes('w')) {
          const proposedW = Math.max(2.5, dragState.origW - dxPct);
          nx = dragState.origX + (dragState.origW - proposedW);
          nw = proposedW;
        }
        if (h.includes('n')) {
          const proposedH = Math.max(2.5, dragState.origH - dyPct);
          ny = dragState.origY + (dragState.origH - proposedH);
          nh = proposedH;
        }

        onUpdateLayer(
          dragState.layerId,
          {
            x: Number(nx.toFixed(2)),
            y: Number(ny.toFixed(2)),
            width: Number(nw.toFixed(2)),
            height: Number(nh.toFixed(2)),
          },
          false
        );
      }
    };

    const handlePointerUp = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragState, onUpdateLayer]);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;
  const visibleLayers = layers.filter((l) => l.visible);

  const cycleLayer = (dir: -1 | 1) => {
    if (visibleLayers.length === 0) return;
    const idx = visibleLayers.findIndex((l) => l.id === selectedLayerId);
    const nextIdx =
      idx === -1
        ? 0
        : (idx + dir + visibleLayers.length) % visibleLayers.length;
    onSelectLayer(visibleLayers[nextIdx].id);
  };

  const nudgeSelected = (dx: number, dy: number) => {
    if (!selectedLayer || selectedLayer.locked) return;
    onUpdateLayer(
      selectedLayer.id,
      {
        x: Number((selectedLayer.x + dx).toFixed(2)),
        y: Number((selectedLayer.y + dy).toFixed(2)),
      },
      false
    );
  };

  const resizeSelected = (dw: number, dh: number) => {
    if (!selectedLayer || selectedLayer.locked) return;
    onUpdateLayer(
      selectedLayer.id,
      {
        width: Number(Math.max(3, selectedLayer.width + dw).toFixed(2)),
        height: Number(Math.max(2.5, selectedLayer.height + dh).toFixed(2)),
      },
      false
    );
  };

  const adjustFontSize = (delta: number) => {
    if (!selectedLayer || selectedLayer.type !== 'text') return;
    onUpdateLayer(
      selectedLayer.id,
      {
        fontSizePercent: Number(
          Math.max(1.5, Math.min(18, selectedLayer.fontSizePercent + delta)).toFixed(1)
        ),
      },
      false
    );
  };

  const startMove = (e: React.PointerEvent, layer: ReplacementLayer) => {
    if (eyedropperActive || layer.locked || editingTextId === layer.id) return;
    e.stopPropagation();
    onSelectLayer(layer.id);
    if (!stageRef.current) return;
    setDragState({
      mode: 'move',
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
      stageRect: stageRef.current.getBoundingClientRect(),
    });
  };

  const startResize = (
    e: React.PointerEvent,
    layer: ReplacementLayer,
    handle: ResizeHandle
  ) => {
    if (eyedropperActive || layer.locked) return;
    e.stopPropagation();
    onSelectLayer(layer.id);
    if (!stageRef.current) return;
    setDragState({
      mode: 'resize',
      layerId: layer.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
      stageRect: stageRef.current.getBoundingClientRect(),
    });
  };

  // Handle local Draw Box marquee pointer events
  useEffect(() => {
    if (!drawDraft) return;

    const handleMove = (e: PointerEvent) => {
      const cx = Math.max(0, Math.min(100, ((e.clientX - drawDraft.rect.left) / drawDraft.rect.width) * 100));
      const cy = Math.max(0, Math.min(100, ((e.clientY - drawDraft.rect.top) / drawDraft.rect.height) * 100));
      setDrawDraft((prev) => (prev ? { ...prev, curX: cx, curY: cy } : null));
    };

    const handleUp = () => {
      if (drawDraft && onDrawBoxLayer) {
        const x = Math.min(drawDraft.startX, drawDraft.curX);
        const y = Math.min(drawDraft.startY, drawDraft.curY);
        const width = Math.abs(drawDraft.curX - drawDraft.startX);
        const height = Math.abs(drawDraft.curY - drawDraft.startY);
        if (width >= 2 && height >= 1.5) {
          onDrawBoxLayer({
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            width: Number(width.toFixed(2)),
            height: Number(height.toFixed(2)),
          });
          setDrawMode(false);
        }
      }
      setDrawDraft(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [drawDraft, onDrawBoxLayer]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode || eyedropperActive || !stageRef.current) return;
    e.stopPropagation();
    const rect = stageRef.current.getBoundingClientRect();
    const sx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const sy = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setDrawDraft({ startX: sx, startY: sy, curX: sx, curY: sy, rect });
  };

  const handleStageClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (eyedropperActive && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      const normX = ((e.clientX - rect.left) / rect.width) * 100;
      const normY = ((e.clientY - rect.top) / rect.height) * 100;
      const hex = await sampleEdgeColor(baseImage.src, normX, normY);
      onEyedropColor(hex);
      onCancelEyedropper();
      return;
    }

    if (drawMode) return;

    if (e.target === stageRef.current) {
      onSelectLayer(null);
      setEditingTextId(null);
    }
  };

  const handleHandles: { handle: ResizeHandle; cls: string }[] = [
    { handle: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
    { handle: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
    { handle: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
    { handle: 'e', cls: 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize' },
    { handle: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
    { handle: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
    { handle: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
    { handle: 'w', cls: 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize' },
  ];

  return (
    <section className="flex-1 min-w-0 flex flex-col bg-slate-100 overflow-hidden">
      {/* Canvas Sub-Toolbar */}
      <div className="h-11 px-3 lg:px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-35 rounded-md transition-colors"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-35 rounded-md transition-colors"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <span className="h-4 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setDrawMode((v) => !v)}
            title="Drag directly on the card to draw and auto-match a replacement field box"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              drawMode
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {drawMode ? 'Drawing Box...' : 'Draw Box'}
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              showGrid
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            Guides
          </button>

          <button
            type="button"
            onPointerDown={() => setPeekOriginal(true)}
            onPointerUp={() => setPeekOriginal(false)}
            onPointerLeave={() => setPeekOriginal(false)}
            onClick={() => setPeekOriginal((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              peekOriginal
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {peekOriginal ? 'Original' : 'Compare'}
          </button>

          {onToggleBaseHd && (
            <button
              type="button"
              onClick={onToggleBaseHd}
              title="Make photo HD & sharpen blurry fonts"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isHdActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              HD Clear
            </button>
          )}
        </div>

        {/* Live Telemetry & Zoom */}
        <div className="flex items-center gap-3 shrink-0">
          {eyedropperActive ? (
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
              <Pipette className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Tap image to pick color</span>
              <button
                type="button"
                onClick={onCancelEyedropper}
                className="underline text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          ) : selectedLayer ? (
            <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span>X {selectedLayer.x.toFixed(1)}%</span>
              <span aria-hidden="true">·</span>
              <span>Y {selectedLayer.y.toFixed(1)}%</span>
              <span aria-hidden="true">·</span>
              <span>W {selectedLayer.width.toFixed(1)}%</span>
              <span aria-hidden="true">·</span>
              <span>H {selectedLayer.height.toFixed(1)}%</span>
            </div>
          ) : (
            <span className="hidden xl:inline text-xs text-slate-500">
              Double-click text to edit · Drag image here to replace
            </span>
          )}

          <div className="flex items-center gap-0.5 border border-slate-200 rounded-md bg-slate-50 px-1 py-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 text-slate-600 hover:text-slate-900 rounded"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-1.5 text-xs font-mono tabular-nums text-slate-700 hover:text-slate-900"
              title="Reset zoom to fit"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
              className="p-1.5 text-slate-600 hover:text-slate-900 rounded"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Scrollable Stage */}
      <div
        ref={containerRef}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOverFile(true);
        }}
        onDragLeave={() => setIsDragOverFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOverFile(false);
          const file = e.dataTransfer.files?.[0];
          if (file && file.type.startsWith('image/')) {
            onUploadBaseImage(file);
          }
        }}
        className={`flex-1 min-h-[240px] overflow-auto studio-checkerboard flex items-center justify-center p-2.5 lg:p-6 relative ${
          isDragOverFile ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/40' : ''
        }`}
      >
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onClick={handleStageClick}
          style={{
            width: `${stagePixelSize.width}px`,
            height: `${stagePixelSize.height}px`,
            cursor: eyedropperActive || drawMode ? 'crosshair' : 'default',
            touchAction: drawMode ? 'none' : undefined,
          }}
          className="relative bg-white shadow-sm border border-slate-300 select-none shrink-0 overflow-hidden"
        >
          {/* Base Uploaded Image (HD enhanced when enabled) */}
          <img
            src={peekOriginal ? baseImage.src : enhancedBaseSrc}
            alt={baseImage.name}
            referrerPolicy="no-referrer"
            draggable={false}
            style={{
              filter: peekOriginal ? 'none' : buildCssFilterString(baseAdjustments),
            }}
            className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
          />

          {/* Optional Alignment Grid */}
          {showGrid && (
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-blue-500/35" />
              <div className="absolute top-1/2 left-0 right-0 h-px bg-blue-500/35" />
              <div className="absolute inset-0 grid grid-cols-4 grid-rows-4">
                {Array.from({ length: 16 }).map((_, i) => (
                  <div key={i} className="border border-blue-400/15" />
                ))}
              </div>
            </div>
          )}

          {/* Replacement Layers */}
          {!peekOriginal &&
            layers.map((layer) => {
              if (!layer.visible) return null;
              const isSelected = layer.id === selectedLayerId;
              const isEditingInline = editingTextId === layer.id;

              const scaledRadius =
                (layer.borderRadius / 300) *
                Math.min(stagePixelSize.width, stagePixelSize.height);
              const fontSizePx = Math.max(
                3,
                (layer.fontSizePercent / 100) * stagePixelSize.height
              );
              const padPx = Math.max(0, (layer.paddingX / 100) * stagePixelSize.width);

              const resolvedDisplayText = applyTextTransform(
                resolveDynamicTokens(layer.text, {
                  index: 0,
                  filename: baseImage.name,
                }),
                layer.textTransform
              );

              const transforms: string[] = [];
              if (layer.rotation) transforms.push(`rotate(${layer.rotation}deg)`);
              if (layer.flipX) transforms.push('scaleX(-1)');

              return (
                <div
                  key={layer.id}
                  onPointerDown={(e) => startMove(e, layer)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (layer.type === 'text' && !layer.locked) {
                      setEditingTextId(layer.id);
                    }
                  }}
                  style={{
                    left: `${layer.x}%`,
                    top: `${layer.y}%`,
                    width: `${layer.width}%`,
                    height: `${layer.height}%`,
                    opacity: layer.opacity,
                    borderRadius: `${scaledRadius}px`,
                    transform: transforms.length ? transforms.join(' ') : undefined,
                    touchAction: 'none',
                    background: getLayerBackgroundCss(layer),
                    border:
                      layer.borderWidth > 0 && layer.borderColor !== 'transparent'
                        ? `${Math.max(
                            1,
                            (layer.borderWidth / 300) *
                              Math.min(stagePixelSize.width, stagePixelSize.height)
                          )}px solid ${layer.borderColor}`
                        : undefined,
                  }}
                  className={`absolute ${
                    eyedropperActive || drawMode
                      ? 'pointer-events-none'
                      : layer.locked
                        ? 'cursor-not-allowed'
                        : 'cursor-move'
                  } ${
                    isSelected
                      ? 'ring-2 ring-blue-600 ring-offset-1 z-20'
                      : 'hover:ring-1 hover:ring-blue-400/80 z-10'
                  }`}
                >
                  {/* Layer Content */}
                  {layer.type === 'text' && (
                    <div
                      style={{
                        borderRadius: `${scaledRadius}px`,
                        paddingLeft: `${padPx}px`,
                        paddingRight: `${padPx}px`,
                        fontFamily: `${layer.fontFamily}, sans-serif`,
                        fontSize: `${fontSizePx}px`,
                        fontWeight: layer.fontWeight,
                        fontStyle: layer.italic ? 'italic' : 'normal',
                        textDecoration: layer.underline ? 'underline' : 'none',
                        textShadow: layer.textShadow
                          ? '0 0 4px rgba(255,255,255,0.9)'
                          : undefined,
                        color: layer.color,
                        textAlign: layer.align,
                        letterSpacing: `${(layer.letterSpacing / 100) * fontSizePx}px`,
                        lineHeight: layer.lineHeight,
                        textRendering: 'optimizeLegibility',
                        WebkitFontSmoothing: 'antialiased',
                      }}
                      className="h-full w-full flex items-center overflow-hidden"
                    >
                      {isEditingInline ? (
                        <textarea
                          autoFocus
                          value={layer.text}
                          onChange={(e) =>
                            onUpdateLayer(layer.id, { text: e.target.value })
                          }
                          onBlur={() => setEditingTextId(null)}
                          onPointerDown={(e) => e.stopPropagation()}
                          style={{
                            fontFamily: `${layer.fontFamily}, sans-serif`,
                            fontSize: `${fontSizePx}px`,
                            fontWeight: layer.fontWeight,
                            fontStyle: layer.italic ? 'italic' : 'normal',
                            color: layer.color,
                            textAlign: layer.align,
                            lineHeight: layer.lineHeight,
                          }}
                          className="w-full h-full bg-transparent outline-none resize-none overflow-hidden"
                        />
                      ) : (
                        <span className="w-full whitespace-pre-wrap break-words">
                          {resolvedDisplayText}
                        </span>
                      )}
                    </div>
                  )}

                  {layer.type === 'image' && (
                    <div
                      style={{ borderRadius: `${scaledRadius}px` }}
                      className="h-full w-full overflow-hidden flex items-center justify-center"
                    >
                      {layer.imageSrc ? (
                        <HdLayerImg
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
                          className="h-full w-full pointer-events-none select-none"
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400">No photo</span>
                      )}
                    </div>
                  )}

                  {layer.type === 'qrcode' && (
                    <div
                      style={{ borderRadius: `${scaledRadius}px` }}
                      className="h-full w-full overflow-hidden flex items-center justify-center"
                    >
                      <QrPreviewBox
                        value={layer.qrValue}
                        fgColor={layer.qrFgColor}
                        bgColor={layer.qrBgColor}
                        errorLevel={layer.qrErrorLevel}
                        filename={baseImage.name}
                      />
                    </div>
                  )}

                  {/* Resize Handles when Selected */}
                  {isSelected &&
                    !layer.locked &&
                    !eyedropperActive &&
                    handleHandles.map(({ handle, cls }) => (
                      <div
                        key={handle}
                        onPointerDown={(e) => startResize(e, layer, handle)}
                        style={{ touchAction: 'none' }}
                        className={`absolute w-3.5 h-3.5 lg:w-2.5 lg:h-2.5 bg-white border-2 border-blue-600 rounded-xs ${cls}`}
                      />
                    ))}
                </div>
              );
            })}

          {/* Active Draw-Box Marquee Overlay */}
          {drawDraft && (
            <div
              style={{
                left: `${Math.min(drawDraft.startX, drawDraft.curX)}%`,
                top: `${Math.min(drawDraft.startY, drawDraft.curY)}%`,
                width: `${Math.abs(drawDraft.curX - drawDraft.startX)}%`,
                height: `${Math.abs(drawDraft.curY - drawDraft.startY)}%`,
              }}
              className="absolute border-2 border-dashed border-blue-600 bg-blue-500/15 pointer-events-none z-30"
            />
          )}
        </div>
      </div>

      {/* Mobile Touch Adjustment Dock (< lg only) */}
      <div className="lg:hidden bg-white border-t border-slate-200 px-3 py-3 space-y-2.5 shrink-0">
        {/* Layer Cycle Bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => cycleLayer(-1)}
            disabled={visibleLayers.length === 0}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 active:bg-slate-200 text-slate-700 disabled:opacity-40"
            aria-label="Previous box"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 text-center px-2">
            {selectedLayer ? (
              <>
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {selectedLayer.name}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500">
                  X {selectedLayer.x.toFixed(1)}% · Y {selectedLayer.y.toFixed(1)}% · W{' '}
                  {selectedLayer.width.toFixed(1)}%
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-500">Tap any box on image or use arrows</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => cycleLayer(1)}
            disabled={visibleLayers.length === 0}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 active:bg-slate-200 text-slate-700 disabled:opacity-40"
            aria-label="Next box"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Thumb-Friendly Position, Box Size & Font Stepper */}
        {selectedLayer && (
          <div className="grid grid-cols-2 gap-2">
            {/* Position D-Pad Strip */}
            <div className="flex items-center justify-between gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
              <button
                type="button"
                onClick={() => nudgeSelected(-0.4, 0)}
                disabled={selectedLayer.locked}
                className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-slate-800"
                aria-label="Move left"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(0, -0.4)}
                disabled={selectedLayer.locked}
                className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-slate-800"
                aria-label="Move up"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(0, 0.4)}
                disabled={selectedLayer.locked}
                className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-slate-800"
                aria-label="Move down"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(0.4, 0)}
                disabled={selectedLayer.locked}
                className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-slate-800"
                aria-label="Move right"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* Size / Font / Details Strip */}
            <div className="flex items-center justify-between gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
              {selectedLayer.type === 'text' ? (
                <>
                  <button
                    type="button"
                    onClick={() => adjustFontSize(-0.3)}
                    className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-xs font-semibold text-slate-800"
                    title="Smaller font"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustFontSize(0.3)}
                    className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-xs font-semibold text-slate-800"
                    title="Larger font"
                  >
                    A+
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => resizeSelected(-1.0, -1.0)}
                    disabled={selectedLayer.locked}
                    className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-slate-800"
                    title="Shrink box"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => resizeSelected(1.0, 1.0)}
                    disabled={selectedLayer.locked}
                    className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-slate-800"
                    title="Expand box"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => resizeSelected(1.2, 0)}
                disabled={selectedLayer.locked}
                className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 active:bg-blue-50 text-xs font-semibold text-slate-800"
                title="Wider box"
              >
                W+
              </button>

              {onOpenMobileAdjust && (
                <button
                  type="button"
                  onClick={onOpenMobileAdjust}
                  className="flex-1 min-h-[44px] flex items-center justify-center rounded-lg bg-blue-600 text-white active:bg-blue-700"
                  title="Open style adjustments"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
