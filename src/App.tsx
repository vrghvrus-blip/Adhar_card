import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Eye,
  FileEdit,
  Layers,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { BatchProcessor } from './components/BatchProcessor';
import { CanvasStage } from './components/CanvasStage';
import { CropCardModal } from './components/CropCardModal';
import { InspectorPanel } from './components/InspectorPanel';
import {
  LayerListSidebar,
  SavedCardClone,
  SavedPreset,
} from './components/LayerListSidebar';
import { MobileLivePreviewStrip } from './components/MobileLivePreviewStrip';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SignatureModal } from './components/SignatureModal';
import {
  BaseImageAdjustments,
  BaseImageAsset,
  BatchItem,
  CapturedFontProfile,
  ExportSettings,
  FieldSlotKey,
  LayerType,
  ReplacementLayer,
  WorkspaceView,
} from './types/editor';
import {
  getExtensionForFormat,
  loadBaseImageFromFile,
  loadHtmlImage,
  renderCompositeImage,
  sampleBoxSurface,
} from './utils/canvasRenderer';
import { captureFontsAndFieldsFromImage } from './utils/imageAnalyzer';
import {
  CardTemplateId,
  createBlankLayer,
  createQuickFieldLayer,
  createResidentCardLayers,
  createSampleLayers,
  DEFAULT_SAMPLE_ASSET,
  RESIDENT_CARD_ASSET,
} from './utils/sampleTemplate';

const PRESETS_STORAGE_KEY = 'layerpatch_saved_presets_v1';
const CLONES_STORAGE_KEY = 'layerpatch_saved_card_clones_v1';

export default function App() {
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('editor');
  const [mobileTab, setMobileTab] = useState<'preview' | 'fields' | 'adjust' | 'batch'>('preview');
  const [activeTemplateId, setActiveTemplateId] = useState<CardTemplateId>('tri_color');
  const [baseImage, setBaseImage] = useState<BaseImageAsset>(DEFAULT_SAMPLE_ASSET);
  const [layers, setLayers] = useState<ReplacementLayer[]>(() => createSampleLayers());
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>('layer-name');
  const [eyedropperActive, setEyedropperActive] = useState<boolean>(false);

  // Font & Field Capture state
  const [capturedFont, setCapturedFont] = useState<CapturedFontProfile | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [keepPositionsOnUpload, setKeepPositionsOnUpload] = useState<boolean>(true);
  const [signatureModalOpen, setSignatureModalOpen] = useState<boolean>(false);
  const [cropModalOpen, setCropModalOpen] = useState<boolean>(false);
  const [baseAdjustments, setBaseAdjustments] = useState<BaseImageAdjustments>({
    brightness: 100,
    contrast: 100,
    saturate: 100,
    grayscale: 0,
    hdEnhance: false,
    sharpness: 0,
    textClarity: 0,
  });

  // Undo / Redo history for layers
  const [historyPast, setHistoryPast] = useState<ReplacementLayer[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<ReplacementLayer[][]>([]);

  // Batch queue state
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    format: 'image/png',
    quality: 0.94,
    sizeMode: 'original',
    filenamePattern: '{{original}}_edited',
    hdScale: 'auto',
  });
  const [isExportingSingle, setIsExportingSingle] = useState(false);

  // Saved presets & card clones in localStorage
  const [presets, setPresets] = useState<SavedPreset[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as SavedPreset[];
    } catch {
      // Ignore invalid localStorage state
    }
    return [];
  });

  const [savedClones, setSavedClones] = useState<SavedCardClone[]>(() => {
    try {
      const raw = localStorage.getItem(CLONES_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as SavedCardClone[];
    } catch {
      // Ignore invalid localStorage state
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
    } catch {
      // Ignore quota errors
    }
  }, [presets]);

  useEffect(() => {
    try {
      localStorage.setItem(CLONES_STORAGE_KEY, JSON.stringify(savedClones));
    } catch {
      // Ignore quota errors
    }
  }, [savedClones]);

  // Sync actual natural dimensions of default sample image on mount
  useEffect(() => {
    loadHtmlImage(DEFAULT_SAMPLE_ASSET.src)
      .then((img) => {
        setBaseImage((prev) =>
          prev.src === DEFAULT_SAMPLE_ASSET.src
            ? { ...prev, width: img.naturalWidth, height: img.naturalHeight }
            : prev
        );
      })
      .catch(() => {
        // Fallback dimensions already set
      });
  }, []);

  const commitLayers = useCallback(
    (updater: (prev: ReplacementLayer[]) => ReplacementLayer[], recordHistory = true) => {
      setLayers((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setHistoryPast((past) => [...past.slice(-29), prev]);
          setHistoryFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setLayers((current) => {
        setHistoryFuture((future) => [current, ...future]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const nextState = future[0];
      setLayers((current) => {
        setHistoryPast((past) => [...past.slice(-29), current]);
        return nextState;
      });
      return future.slice(1);
    });
  }, []);

  const runFontCapture = useCallback(
    async (imageSrc: string) => {
      setIsAnalyzing(true);
      setAnalyzeError(null);
      try {
        const result = await captureFontsAndFieldsFromImage(imageSrc);
        setCapturedFont(result.fontProfile);
        if (result.layers.length > 0) {
          commitLayers(() => result.layers);
          setSelectedLayerId(result.layers[0].id);
        }
      } catch (err) {
        setAnalyzeError(
          err instanceof Error
            ? err.message
            : 'Unable to capture fonts and fields from this image.'
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [commitLayers]
  );

  const handleUploadBaseImage = async (file: File) => {
    const asset = await loadBaseImageFromFile(file);
    setBaseImage(asset);
    setEyedropperActive(false);
    setAnalyzeError(null);
    if (!keepPositionsOnUpload) {
      await runFontCapture(asset.src);
    }
  };

  const handleQuickFieldChange = (
    fieldKey: FieldSlotKey,
    label: string,
    value: string
  ) => {
    // Check if matching layer exists by fieldKey or by layer id (for extra detected text fields)
    const existing = layers.find(
      (l) =>
        (l.type === 'text' && l.fieldKey === fieldKey) ||
        l.id === (fieldKey as string)
    );

    if (existing) {
      commitLayers(
        (prev) =>
          prev.map((l) => (l.id === existing.id ? { ...l, text: value, visible: true } : l)),
        false
      );
      setSelectedLayerId(existing.id);
    } else {
      const slotIndex = layers.filter((l) => l.type === 'text').length;
      const created = createQuickFieldLayer(
        fieldKey,
        label,
        value,
        capturedFont?.primaryFontFamily || 'Plus Jakarta Sans',
        slotIndex
      );
      commitLayers((prev) => [...prev, created]);
      setSelectedLayerId(created.id);
    }
  };

  const handleQuickPhotoChange = (dataUrl: string) => {
    const existing = layers.find((l) => l.type === 'image');
    if (existing) {
      commitLayers(
        (prev) =>
          prev.map((l) =>
            l.id === existing.id ? { ...l, imageSrc: dataUrl, visible: true } : l
          ),
        true
      );
      setSelectedLayerId(existing.id);
    } else {
      const created = createBlankLayer('image', layers.length + 1);
      created.imageSrc = dataUrl;
      commitLayers((prev) => [...prev, created]);
      setSelectedLayerId(created.id);
    }
  };

  const handleQuickQrChange = (qrValue: string) => {
    const existing = layers.find((l) => l.type === 'qrcode');
    if (existing) {
      commitLayers(
        (prev) =>
          prev.map((l) =>
            l.id === existing.id ? { ...l, qrValue, visible: true } : l
          ),
        false
      );
      setSelectedLayerId(existing.id);
    } else {
      const created = createBlankLayer('qrcode', layers.length + 1);
      created.qrValue = qrValue;
      commitLayers((prev) => [...prev, created]);
      setSelectedLayerId(created.id);
    }
  };

  const handleQuickLogoAddOrReplace = (dataUrl: string, label = 'Logo') => {
    const existing = layers.find((l) => l.type === 'image' && l.fieldKey === 'logo');
    if (existing) {
      commitLayers((prev) =>
        prev.map((l) =>
          l.id === existing.id ? { ...l, imageSrc: dataUrl, name: label, visible: true } : l
        )
      );
      setSelectedLayerId(existing.id);
    } else {
      const created = createBlankLayer('image', layers.length + 1);
      created.name = label;
      created.fieldKey = 'logo';
      created.imageSrc = dataUrl;
      created.objectFit = 'contain';
      created.backgroundColor = 'transparent';
      created.x = 76;
      created.y = 10;
      created.width = 16;
      created.height = 22;
      created.borderRadius = 0;
      commitLayers((prev) => [...prev, created]);
      setSelectedLayerId(created.id);
    }
  };

  const handlePlaceSignature = (dataUrl: string) => {
    const existingImageSig = layers.find(
      (l) => l.type === 'image' && l.fieldKey === 'signature'
    );
    const existingTextSig = layers.find(
      (l) => l.type === 'text' && l.fieldKey === 'signature'
    );

    if (existingImageSig) {
      commitLayers((prev) =>
        prev.map((l) =>
          l.id === existingImageSig.id ? { ...l, imageSrc: dataUrl, visible: true } : l
        )
      );
      setSelectedLayerId(existingImageSig.id);
    } else if (existingTextSig) {
      commitLayers((prev) =>
        prev.map((l) =>
          l.id === existingTextSig.id
            ? {
                ...l,
                type: 'image',
                imageSrc: dataUrl,
                objectFit: 'contain',
                backgroundColor: 'transparent',
                visible: true,
              }
            : l
        )
      );
      setSelectedLayerId(existingTextSig.id);
    } else {
      const created = createBlankLayer('image', layers.length + 1);
      created.name = 'Signature';
      created.fieldKey = 'signature';
      created.imageSrc = dataUrl;
      created.objectFit = 'contain';
      created.backgroundColor = 'transparent';
      if (activeTemplateId === 'resident_chip') {
        created.x = 57.0;
        created.y = 74.8;
        created.width = 9.5;
        created.height = 3.2;
      } else {
        created.x = 68;
        created.y = 78;
        created.width = 24;
        created.height = 14;
      }
      created.borderRadius = 0;
      commitLayers((prev) => [...prev, created]);
      setSelectedLayerId(created.id);
    }
  };

  const handleApplyFontToAllText = (fontFamily: string) => {
    commitLayers((prev) =>
      prev.map((l) => (l.type === 'text' ? { ...l, fontFamily } : l))
    );
  };

  const handleSelectTemplateClone = (templateId: CardTemplateId) => {
    setActiveTemplateId(templateId);
    setEyedropperActive(false);
    setCapturedFont(null);
    setAnalyzeError(null);
    setBaseAdjustments({
      brightness: 100,
      contrast: 100,
      saturate: 100,
      grayscale: 0,
      hdEnhance: false,
      sharpness: 0,
      textClarity: 0,
    });
    if (templateId === 'resident_chip') {
      setBaseImage(RESIDENT_CARD_ASSET);
      const nextLayers = createResidentCardLayers();
      commitLayers(() => nextLayers);
      setSelectedLayerId(nextLayers.find((l) => l.fieldKey === 'name')?.id ?? nextLayers[0]?.id ?? null);
    } else {
      setBaseImage(DEFAULT_SAMPLE_ASSET);
      const nextLayers = createSampleLayers();
      commitLayers(() => nextLayers);
      setSelectedLayerId(nextLayers[1]?.id ?? null);
    }
  };

  const handleCloneToBatch = () => {
    const overrides: Record<string, string> = {};
    layers.forEach((l) => {
      if (l.type === 'text') overrides[l.id] = l.text;
      else if (l.type === 'qrcode') overrides[l.id] = l.qrValue;
      else if (l.type === 'image' && l.imageSrc) overrides[l.id] = l.imageSrc;
    });

    const cloneNum = batchItems.length + 1;
    const stem = baseImage.name.replace(/\.[^/.]+$/, '');
    const ext = baseImage.name.match(/\.[^/.]+$/)?.[0] || '.jpg';
    const newItem: BatchItem = {
      id: `clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fileName: `${stem}-clone-${String(cloneNum).padStart(2, '0')}${ext}`,
      src: baseImage.src,
      width: baseImage.width,
      height: baseImage.height,
      status: 'queued',
      overrides,
    };

    setBatchItems((prev) => [...prev, newItem]);
    setWorkspaceView('batch');
    setMobileTab('batch');
  };

  const handleCleanAndAlignCard = () => {
    const template =
      activeTemplateId === 'resident_chip'
        ? createResidentCardLayers()
        : createSampleLayers();
    const currentByKey = new Map<string, ReplacementLayer>();
    for (const layer of layers) {
      if (layer.fieldKey) currentByKey.set(layer.fieldKey, layer);
    }
    const cleaned = template.map((slot) => {
      const match = slot.fieldKey ? currentByKey.get(slot.fieldKey) : undefined;
      if (!match) return slot;
      return {
        ...slot,
        type: match.type,
        text: match.type === 'text' ? match.text : slot.text,
        imageSrc: match.type === 'image' ? match.imageSrc : slot.imageSrc,
        qrValue: match.type === 'qrcode' ? match.qrValue : slot.qrValue,
      };
    });
    commitLayers(() => cleaned);
    setSelectedLayerId(cleaned.find((l) => l.fieldKey === 'name')?.id ?? cleaned[0]?.id ?? null);
  };

  const handleAddLayer = (type: LayerType) => {
    setWorkspaceView('editor');
    const newLayer = createBlankLayer(type, layers.length + 1);
    if (type === 'text' && capturedFont?.primaryFontFamily) {
      newLayer.fontFamily = capturedFont.primaryFontFamily;
      newLayer.capturedFontLabel = `${capturedFont.primaryFontFamily} · Captured`;
    }
    commitLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(newLayer.id);
  };

  const handleUpdateLayer = useCallback(
    (id: string, patch: Partial<ReplacementLayer>, recordHistory = true) => {
      commitLayers(
        (prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)),
        recordHistory
      );
    },
    [commitLayers]
  );

  const handleDuplicateLayer = (id: string) => {
    const source = layers.find((l) => l.id === id);
    if (!source) return;
    const copy: ReplacementLayer = {
      ...source,
      id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${source.name} Copy`,
      fieldKey: 'other',
      x: Math.min(85, source.x + 3),
      y: Math.min(85, source.y + 3),
    };
    commitLayers((prev) => [...prev, copy]);
    setSelectedLayerId(copy.id);
  };

  const handleDeleteLayer = useCallback(
    (id: string) => {
      commitLayers((prev) => prev.filter((l) => l.id !== id));
      setSelectedLayerId((curr) => (curr === id ? null : curr));
    },
    [commitLayers]
  );

  const handleMoveLayer = (id: string, direction: 'up' | 'down') => {
    commitLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  const handleAutoSampleBackground = async (layer: ReplacementLayer) => {
    const surface = await sampleBoxSurface(
      baseImage.src,
      layer.x,
      layer.y,
      layer.width,
      layer.height
    );
    handleUpdateLayer(layer.id, {
      backgroundColor: surface.backgroundColor,
      backgroundColorEnd: surface.backgroundColorEnd,
      backgroundDirection: surface.backgroundDirection,
    });
  };

  const handleDrawBoxLayer = async (rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) => {
    const created = createBlankLayer('text', layers.length + 1);
    created.x = rect.x;
    created.y = rect.y;
    created.width = rect.width;
    created.height = rect.height;
    created.fontSizePercent = Number(Math.max(1.2, rect.height * 0.68).toFixed(2));
    created.text = 'New Value';
    if (capturedFont?.primaryFontFamily) {
      created.fontFamily = capturedFont.primaryFontFamily;
    }
    try {
      const surface = await sampleBoxSurface(
        baseImage.src,
        rect.x,
        rect.y,
        rect.width,
        rect.height
      );
      created.backgroundColor = surface.backgroundColor;
      created.backgroundColorEnd = surface.backgroundColorEnd;
      created.backgroundDirection = surface.backgroundDirection;
    } catch {
      created.backgroundColor = 'transparent';
    }
    commitLayers((prev) => [...prev, created]);
    setSelectedLayerId(created.id);
  };

  const handleApplyCrop = (
    croppedAsset: BaseImageAsset,
    cropRect: { x: number; y: number; width: number; height: number }
  ) => {
    setBaseImage(croppedAsset);
    commitLayers((prev) =>
      prev.map((l) => ({
        ...l,
        x: Number((((l.x - cropRect.x) / cropRect.width) * 100).toFixed(2)),
        y: Number((((l.y - cropRect.y) / cropRect.height) * 100).toFixed(2)),
        width: Number(((l.width / cropRect.width) * 100).toFixed(2)),
        height: Number(((l.height / cropRect.height) * 100).toFixed(2)),
        fontSizePercent: Number(
          Math.max(1.1, Math.min(18, l.fontSizePercent * (100 / cropRect.height))).toFixed(2)
        ),
      }))
    );
  };

  const handleToggleBaseHd = useCallback(() => {
    setBaseAdjustments((prev) => {
      const isCurrentlyOn =
        Boolean(prev.hdEnhance) ||
        (prev.sharpness ?? 0) > 0 ||
        (prev.textClarity ?? 0) > 0;
      if (isCurrentlyOn) {
        return { ...prev, hdEnhance: false, sharpness: 0, textClarity: 0 };
      }
      return { ...prev, hdEnhance: true, sharpness: 65, textClarity: 50 };
    });
  }, []);

  const handleExportSingle = async () => {
    if (isExportingSingle) return;
    setIsExportingSingle(true);
    try {
      const result = await renderCompositeImage({
        baseImageSrc: baseImage.src,
        baseFilename: baseImage.name,
        layers,
        baseAdjustments,
        batchIndex: 0,
        exportSettings,
      });

      const stem = baseImage.name.replace(/\.[^/.]+$/, '');
      const ext = getExtensionForFormat(exportSettings.format);
      const link = document.createElement('a');
      link.href = result.dataUrl;
      link.download = `${stem}_replaced.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(result.dataUrl), 3000);
    } finally {
      setIsExportingSingle(false);
    }
  };

  // Global keyboard shortcuts for editor
  useEffect(() => {
    if (workspaceView !== 'editor') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isInputFocused) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (isInputFocused) return;
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isInputFocused || !selectedLayerId) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteLayer(selectedLayerId);
        return;
      }

      const step = e.shiftKey ? 1 : 0.25;
      const active = layers.find((l) => l.id === selectedLayerId);
      if (!active || active.locked) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleUpdateLayer(selectedLayerId, { x: Number((active.x - step).toFixed(2)) }, false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleUpdateLayer(selectedLayerId, { x: Number((active.x + step).toFixed(2)) }, false);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleUpdateLayer(selectedLayerId, { y: Number((active.y - step).toFixed(2)) }, false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleUpdateLayer(selectedLayerId, { y: Number((active.y + step).toFixed(2)) }, false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    workspaceView,
    selectedLayerId,
    layers,
    handleUndo,
    handleRedo,
    handleDeleteLayer,
    handleUpdateLayer,
  ]);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900 lg:overflow-hidden pb-16 lg:pb-0">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-12 lg:h-14 px-4 lg:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4 lg:gap-8 shrink-0">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setWorkspaceView('editor');
          }}
          className="text-base font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
        >
          LayerPatch Studio
        </a>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setWorkspaceView('editor')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              workspaceView === 'editor' ? 'text-slate-900 underline underline-offset-4' : ''
            }`}
          >
            Canvas Editor
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceView('batch')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              workspaceView === 'batch' ? 'text-slate-900 underline underline-offset-4' : ''
            }`}
          >
            Batch Processor
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspaceView('editor');
              handleCleanAndAlignCard();
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Align Boxes
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspaceView('editor');
              runFontCapture(baseImage.src);
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Capture Fonts
          </button>
        </nav>

        {/* Zone 3: Install App (when available) + Primary Export CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={handleExportSingle}
            disabled={isExportingSingle}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isExportingSingle ? 'Exporting...' : 'Export Image'}
            </span>
            <span className="sm:hidden">
              {isExportingSingle ? 'Saving...' : 'Export'}
            </span>
          </button>
        </div>
      </header>

      {/* Workspace Mode Bar (Desktop) */}
      <div className="hidden lg:flex h-12 px-6 bg-slate-50 border-b border-slate-200 items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setWorkspaceView('editor')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              workspaceView === 'editor'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-blue-600" />
            Single Image Editor
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceView('batch')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              workspaceView === 'batch'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            Batch Processing ({batchItems.length})
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
          <span>Active Template:</span>
          <span className="font-medium text-slate-800 truncate max-w-[180px]">
            {baseImage.name}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{layers.filter((l) => l.visible).length} rules</span>
          {isAnalyzing && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-blue-600 font-medium">Capturing fonts...</span>
            </>
          )}
        </div>
      </div>

      {/* Active Workspace Viewport */}
      {workspaceView === 'editor' ? (
        <main className="flex-1 flex flex-col lg:flex-row lg:min-h-0 lg:overflow-hidden">
          {/* Mobile Mini Live Preview when editing Fields or Style Adjustments */}
          {(mobileTab === 'fields' || mobileTab === 'adjust') && (
            <MobileLivePreviewStrip
              baseImage={baseImage}
              baseAdjustments={baseAdjustments}
              layers={layers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={(id) => setSelectedLayerId(id)}
              onExpandPreview={() => setMobileTab('preview')}
            />
          )}

          {/* Left Sidebar: Always visible on desktop; active on mobile 'fields' tab */}
          <div className={`${mobileTab === 'fields' ? 'flex' : 'hidden'} lg:flex flex-col lg:min-h-0`}>
            <LayerListSidebar
              baseImage={baseImage}
              baseAdjustments={baseAdjustments}
              exportScale={exportSettings.hdScale || 'auto'}
              activeTemplateId={activeTemplateId}
              layers={layers}
              selectedLayerId={selectedLayerId}
              presets={presets}
              savedClones={savedClones}
              capturedFont={capturedFont}
              isAnalyzing={isAnalyzing}
              analyzeError={analyzeError}
              keepPositionsOnUpload={keepPositionsOnUpload}
              onToggleKeepPositions={setKeepPositionsOnUpload}
              onToggleBaseHd={handleToggleBaseHd}
              onChangeExportScale={(hdScale) =>
                setExportSettings((prev) => ({ ...prev, hdScale }))
              }
              onSelectTemplateClone={handleSelectTemplateClone}
              onSaveCardClone={() => {
                const clone: SavedCardClone = {
                  id: `card-clone-${Date.now()}`,
                  name: `${baseImage.name.replace(/\.[^/.]+$/, '')} (${layers.length})`,
                  createdAt: new Date().toISOString(),
                  baseImage: { ...baseImage },
                  layers: JSON.parse(JSON.stringify(layers)),
                };
                setSavedClones((prev) => [clone, ...prev]);
              }}
              onApplyCardClone={(clone) => {
                setBaseImage({ ...clone.baseImage });
                const clonedLayers = JSON.parse(JSON.stringify(clone.layers)) as ReplacementLayer[];
                commitLayers(() => clonedLayers);
                setSelectedLayerId(clonedLayers[0]?.id ?? null);
              }}
              onDeleteCardClone={(id) => {
                setSavedClones((prev) => prev.filter((c) => c.id !== id));
              }}
              onOpenCropModal={() => setCropModalOpen(true)}
              onCloneToBatch={handleCloneToBatch}
              onUploadBaseImage={handleUploadBaseImage}
              onCaptureFontsAndFields={() => runFontCapture(baseImage.src)}
              onQuickFieldChange={handleQuickFieldChange}
              onQuickPhotoChange={handleQuickPhotoChange}
              onQuickLogoAddOrReplace={handleQuickLogoAddOrReplace}
              onQuickQrChange={handleQuickQrChange}
              onApplyFontToAllText={handleApplyFontToAllText}
              onOpenSignatureModal={() => setSignatureModalOpen(true)}
              onSelectLayer={(id) => setSelectedLayerId(id)}
              onAddLayer={handleAddLayer}
              onToggleVisibility={(id) => {
                const target = layers.find((l) => l.id === id);
                if (target) handleUpdateLayer(id, { visible: !target.visible });
              }}
              onToggleLock={(id) => {
                const target = layers.find((l) => l.id === id);
                if (target) handleUpdateLayer(id, { locked: !target.locked });
              }}
              onMoveLayer={handleMoveLayer}
              onDeleteLayer={handleDeleteLayer}
              onClearAllLayers={() => {
                commitLayers(() => []);
                setSelectedLayerId(null);
              }}
              onResetSample={() => handleSelectTemplateClone(activeTemplateId)}
              onSavePreset={(name) => {
                const preset: SavedPreset = {
                  id: `preset-${Date.now()}`,
                  name,
                  createdAt: new Date().toISOString(),
                  layers: JSON.parse(JSON.stringify(layers)),
                };
                setPresets((prev) => [preset, ...prev]);
              }}
              onApplyPreset={(preset) => {
                const cloned = JSON.parse(JSON.stringify(preset.layers)) as ReplacementLayer[];
                commitLayers(() => cloned);
                setSelectedLayerId(cloned[0]?.id ?? null);
              }}
              onDeletePreset={(id) => {
                setPresets((prev) => prev.filter((p) => p.id !== id));
              }}
            />
          </div>

          {/* Center Canvas Stage: Always visible on desktop; active on mobile 'preview' tab */}
          <div className={`${mobileTab === 'preview' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 lg:min-h-0`}>
            <CanvasStage
              baseImage={baseImage}
              baseAdjustments={baseAdjustments}
              layers={layers}
              selectedLayerId={selectedLayerId}
              eyedropperActive={eyedropperActive}
              canUndo={historyPast.length > 0}
              canRedo={historyFuture.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onSelectLayer={(id) => setSelectedLayerId(id)}
              onUpdateLayer={handleUpdateLayer}
              onUploadBaseImage={handleUploadBaseImage}
              onEyedropColor={(hex) => {
                if (selectedLayerId) {
                  handleUpdateLayer(selectedLayerId, {
                    backgroundColor: hex,
                    backgroundDirection: 'solid',
                    backgroundColorEnd: undefined,
                  });
                }
              }}
              onCancelEyedropper={() => setEyedropperActive(false)}
              onDrawBoxLayer={handleDrawBoxLayer}
              onOpenMobileAdjust={() => setMobileTab('adjust')}
              onToggleBaseHd={handleToggleBaseHd}
            />
          </div>

          {/* Right Inspector: Always visible on desktop; active on mobile 'adjust' tab */}
          <div className={`${mobileTab === 'adjust' ? 'flex' : 'hidden'} lg:flex flex-col lg:min-h-0`}>
            <InspectorPanel
              layer={selectedLayer}
              baseAdjustments={baseAdjustments}
              exportScale={exportSettings.hdScale || 'auto'}
              eyedropperActive={eyedropperActive}
              onUpdateLayer={(id, patch) => handleUpdateLayer(id, patch)}
              onUpdateBaseAdjustments={(patch) =>
                setBaseAdjustments((prev) => ({ ...prev, ...patch }))
              }
              onToggleBaseHd={handleToggleBaseHd}
              onChangeExportScale={(hdScale) =>
                setExportSettings((prev) => ({ ...prev, hdScale }))
              }
              onResetBaseAdjustments={() =>
                setBaseAdjustments({
                  brightness: 100,
                  contrast: 100,
                  saturate: 100,
                  grayscale: 0,
                  hdEnhance: false,
                  sharpness: 0,
                  textClarity: 0,
                })
              }
              onDuplicateLayer={handleDuplicateLayer}
              onDeleteLayer={handleDeleteLayer}
              onToggleEyedropper={() => setEyedropperActive((v) => !v)}
              onAutoSampleBackground={handleAutoSampleBackground}
            />
          </div>
        </main>
      ) : (
        <BatchProcessor
          baseImage={baseImage}
          baseAdjustments={baseAdjustments}
          layers={layers}
          batchItems={batchItems}
          exportSettings={exportSettings}
          onChangeExportSettings={(patch) =>
            setExportSettings((prev) => ({ ...prev, ...patch }))
          }
          onAddBatchItems={(newItems) =>
            setBatchItems((prev) => [...prev, ...newItems])
          }
          onUpdateBatchItem={(id, patch) =>
            setBatchItems((prev) =>
              prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
            )
          }
          onUpdateBatchOverride={(itemId, layerId, value) =>
            setBatchItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                      ...item,
                      status: 'queued',
                      overrides: { ...item.overrides, [layerId]: value },
                    }
                  : item
              )
            )
          }
          onRemoveBatchItem={(id) =>
            setBatchItems((prev) => prev.filter((item) => item.id !== id))
          }
          onClearBatchItems={() => setBatchItems([])}
          onSwitchToEditor={() => {
            setWorkspaceView('editor');
            setMobileTab('preview');
          }}
        />
      )}

      {/* Mobile Bottom Thumb Navigation Bar (< lg only) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-14 h-[calc(3.5rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => {
            setWorkspaceView('editor');
            setMobileTab('preview');
          }}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            workspaceView === 'editor' && mobileTab === 'preview'
              ? 'text-blue-600'
              : 'text-slate-500'
          }`}
        >
          <Eye className="h-5 w-5" />
          <span className="text-[11px] font-medium">Preview</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setWorkspaceView('editor');
            setMobileTab('fields');
          }}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            workspaceView === 'editor' && mobileTab === 'fields'
              ? 'text-blue-600'
              : 'text-slate-500'
          }`}
        >
          <FileEdit className="h-5 w-5" />
          <span className="text-[11px] font-medium">Fields</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setWorkspaceView('editor');
            setMobileTab('adjust');
          }}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            workspaceView === 'editor' && mobileTab === 'adjust'
              ? 'text-blue-600'
              : 'text-slate-500'
          }`}
        >
          <SlidersHorizontal className="h-5 w-5" />
          <span className="text-[11px] font-medium">Adjust</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setWorkspaceView('batch');
            setMobileTab('batch');
          }}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            workspaceView === 'batch' || mobileTab === 'batch'
              ? 'text-blue-600'
              : 'text-slate-500'
          }`}
        >
          <Sparkles className="h-5 w-5" />
          <span className="text-[11px] font-medium">Batch</span>
        </button>
      </nav>
      <SignatureModal
        open={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onSaveSignature={handlePlaceSignature}
      />
      <CropCardModal
        open={cropModalOpen}
        baseImage={baseImage}
        onClose={() => setCropModalOpen(false)}
        onApplyCrop={handleApplyCrop}
      />
      <OfflineIndicator />
    </div>
  );
}
