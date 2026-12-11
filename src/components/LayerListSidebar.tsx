import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Calendar,
  CopyPlus,
  CreditCard,
  Crop,
  Eye,
  EyeOff,
  Hash,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
  PenTool,
  Plus,
  QrCode,
  RotateCcw,
  Ruler,
  ScanText,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Type,
  Unlock,
  Upload,
  User,
  Wand2,
} from 'lucide-react';
import {
  BaseImageAdjustments,
  BaseImageAsset,
  CapturedFontProfile,
  ExportHdScale,
  FieldSlotKey,
  LayerType,
  ReplacementLayer,
} from '../types/editor';
import { readFileAsDataUrl } from '../utils/canvasRenderer';
import { CURATED_FONT_OPTIONS, LOGO_PRESETS } from '../utils/logoAssets';
import { CARD_CLONE_TEMPLATES, CardTemplateId } from '../utils/sampleTemplate';

export interface SavedPreset {
  id: string;
  name: string;
  createdAt: string;
  layers: ReplacementLayer[];
}

export interface SavedCardClone {
  id: string;
  name: string;
  createdAt: string;
  baseImage: BaseImageAsset;
  layers: ReplacementLayer[];
}

interface LayerListSidebarProps {
  baseImage: BaseImageAsset;
  baseAdjustments: BaseImageAdjustments;
  exportScale: ExportHdScale;
  activeTemplateId: CardTemplateId;
  layers: ReplacementLayer[];
  selectedLayerId: string | null;
  presets: SavedPreset[];
  savedClones: SavedCardClone[];
  capturedFont: CapturedFontProfile | null;
  isAnalyzing: boolean;
  analyzeError: string | null;
  keepPositionsOnUpload: boolean;
  onToggleKeepPositions: (val: boolean) => void;
  onToggleBaseHd: () => void;
  onChangeExportScale: (scale: ExportHdScale) => void;
  onSelectTemplateClone: (templateId: CardTemplateId) => void;
  onSaveCardClone: () => void;
  onApplyCardClone: (clone: SavedCardClone) => void;
  onDeleteCardClone: (id: string) => void;
  onOpenCropModal: () => void;
  onCloneToBatch: () => void;
  onUploadBaseImage: (file: File) => void;
  onCaptureFontsAndFields: () => void;
  onQuickFieldChange: (fieldKey: FieldSlotKey, label: string, value: string) => void;
  onQuickPhotoChange: (dataUrl: string) => void;
  onQuickLogoAddOrReplace: (dataUrl: string, label?: string) => void;
  onQuickQrChange: (qrValue: string) => void;
  onApplyFontToAllText: (fontFamily: string) => void;
  onOpenSignatureModal: () => void;
  onSelectLayer: (id: string) => void;
  onAddLayer: (type: LayerType) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
  onDeleteLayer: (id: string) => void;
  onClearAllLayers: () => void;
  onResetSample: () => void;
  onSavePreset: (name: string) => void;
  onApplyPreset: (preset: SavedPreset) => void;
  onDeletePreset: (id: string) => void;
}

const QUICK_FIELDS: Array<{
  key: FieldSlotKey;
  label: string;
  placeholder: string;
  multiline?: boolean;
}> = [
  { key: 'name', label: 'Name', placeholder: 'Enter full name...' },
  { key: 'birth_date', label: 'Birth date', placeholder: 'DOB: DD/MM/YYYY' },
  {
    key: 'address',
    label: 'Address',
    placeholder: 'Enter address...',
    multiline: true,
  },
  { key: 'number', label: 'Number', placeholder: 'Enter ID / phone / reference number...' },
];

function QuickFieldIcon({ fieldKey }: { fieldKey?: FieldSlotKey }) {
  if (fieldKey === 'name') return <User className="h-3.5 w-3.5 text-blue-600 shrink-0" />;
  if (fieldKey === 'address') return <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />;
  if (fieldKey === 'number') return <Hash className="h-3.5 w-3.5 text-slate-700 shrink-0" />;
  if (fieldKey === 'card_number') return <CreditCard className="h-3.5 w-3.5 text-blue-600 shrink-0" />;
  if (fieldKey === 'height') return <Ruler className="h-3.5 w-3.5 text-emerald-600 shrink-0" />;
  if (fieldKey === 'eye_color') return <Eye className="h-3.5 w-3.5 text-slate-700 shrink-0" />;
  if (fieldKey === 'distinguishing_mark') return <Sparkles className="h-3.5 w-3.5 text-amber-600 shrink-0" />;
  if (fieldKey === 'authority') return <Shield className="h-3.5 w-3.5 text-emerald-700 shrink-0" />;
  if (fieldKey === 'signature') return <PenTool className="h-3.5 w-3.5 text-blue-600 shrink-0" />;
  if (fieldKey === 'sex') return <User className="h-3.5 w-3.5 text-slate-600 shrink-0" />;
  return <Calendar className="h-3.5 w-3.5 text-amber-600 shrink-0" />;
}

function LayerTypeIcon({ type }: { type: LayerType }) {
  if (type === 'text') return <Type className="h-3.5 w-3.5 text-blue-600 shrink-0" />;
  if (type === 'image') return <ImageIcon className="h-3.5 w-3.5 text-emerald-600 shrink-0" />;
  if (type === 'qrcode') return <QrCode className="h-3.5 w-3.5 text-slate-700 shrink-0" />;
  return <Square className="h-3.5 w-3.5 text-amber-600 shrink-0" />;
}

export function LayerListSidebar({
  baseImage,
  baseAdjustments,
  exportScale,
  activeTemplateId,
  layers,
  selectedLayerId,
  presets,
  savedClones,
  capturedFont,
  isAnalyzing,
  analyzeError,
  keepPositionsOnUpload,
  onToggleKeepPositions,
  onToggleBaseHd,
  onChangeExportScale,
  onSelectTemplateClone,
  onSaveCardClone,
  onApplyCardClone,
  onDeleteCardClone,
  onOpenCropModal,
  onCloneToBatch,
  onUploadBaseImage,
  onCaptureFontsAndFields,
  onQuickFieldChange,
  onQuickPhotoChange,
  onQuickLogoAddOrReplace,
  onQuickQrChange,
  onApplyFontToAllText,
  onOpenSignatureModal,
  onSelectLayer,
  onAddLayer,
  onToggleVisibility,
  onToggleLock,
  onMoveLayer,
  onDeleteLayer,
  onClearAllLayers,
  onResetSample,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
}: LayerListSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const quickPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const quickLogoInputRef = useRef<HTMLInputElement | null>(null);
  const [sidebarTab, setSidebarTab] = useState<'quick' | 'layers'>('quick');

  const handleSaveCurrentPreset = () => {
    const label = `Rule Set ${presets.length + 1} (${layers.length} layers)`;
    onSavePreset(label);
  };

  const photoLayer = layers.find((l) => l.type === 'image' && l.fieldKey === 'photo')
    || layers.find((l) => l.type === 'image' && l.fieldKey !== 'logo' && l.fieldKey !== 'signature');
  const logoLayer = layers.find((l) => l.type === 'image' && l.fieldKey === 'logo');
  const qrLayer = layers.find((l) => l.type === 'qrcode');
  const firstTextLayer = layers.find((l) => l.type === 'text');
  const allTextLayers = layers.filter((l) => l.type === 'text');

  const hasExtendedCardFields = layers.some((l) =>
    [
      'card_number',
      'expiry_date',
      'header_expiry',
      'sex',
      'height',
      'eye_color',
      'distinguishing_mark',
      'authority',
    ].includes(l.fieldKey || '')
  );

  const extraTextLayers = layers.filter(
    (l) =>
      l.type === 'text' &&
      l.fieldKey !== 'name' &&
      l.fieldKey !== 'address' &&
      l.fieldKey !== 'number' &&
      l.fieldKey !== 'birth_date'
  );

  return (
    <aside className="w-full lg:w-76 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col lg:overflow-hidden">
      {/* Base Image Source + Font Capture Action */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-slate-900">Source Image</h2>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCropModal}
              title="Trim outer margins & isolate just the card"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap"
            >
              <Crop className="h-3 w-3" />
              Crop Card
            </button>
            <button
              type="button"
              onClick={onResetSample}
              title="Restore sample template and clean default box positions"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="h-11 w-14 rounded-md border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
            <img
              src={baseImage.src}
              alt={baseImage.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-900 truncate">{baseImage.name}</p>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
              {baseImage.width} × {baseImage.height} px
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onUploadBaseImage(file);
              e.target.value = '';
            }
          }}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Image
          </button>
          <button
            type="button"
            onClick={onCaptureFontsAndFields}
            disabled={isAnalyzing}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-55 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isAnalyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ScanText className="h-3.5 w-3.5" />
            )}
            {isAnalyzing ? 'Capturing...' : 'Capture Fonts'}
          </button>
        </div>

        {/* 1-Tap Make Photo HD & Clear Fonts + Export Resolution */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleBaseHd}
            title="Upscale blurry card photo and sharpen printed fonts"
            className={`flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              baseAdjustments.hdEnhance ||
              (baseAdjustments.sharpness ?? 0) > 0 ||
              (baseAdjustments.textClarity ?? 0) > 0
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              {baseAdjustments.hdEnhance ||
              (baseAdjustments.sharpness ?? 0) > 0 ||
              (baseAdjustments.textClarity ?? 0) > 0
                ? 'HD & Clear Fonts ON'
                : 'Make Photo HD'}
            </span>
          </button>

          <select
            aria-label="Export HD resolution"
            value={exportScale}
            onChange={(e) => onChangeExportScale(e.target.value as ExportHdScale)}
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 focus:border-blue-500 focus:outline-none shrink-0"
          >
            <option value="auto">Auto HD</option>
            <option value="2x">2× HD</option>
            <option value="4x">4× Ultra HD</option>
          </select>
        </div>

        {/* Card Clone Templates Switcher + Save Local Clone + Clone to Batch */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              Card Clone Templates
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onSaveCardClone}
                title="Save this card image & boxes as a local reusable clone"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                <Bookmark className="h-3 w-3" />
                Save
              </button>
              <button
                type="button"
                onClick={onCloneToBatch}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                <CopyPlus className="h-3 w-3" />
                Batch
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {CARD_CLONE_TEMPLATES.map((tpl) => {
              const active =
                activeTemplateId === tpl.id && baseImage.src === tpl.asset.src;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onSelectTemplateClone(tpl.id)}
                  className={`min-h-[36px] px-2 py-1.5 rounded-lg border text-left text-[11px] font-medium transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <img
                    src={tpl.asset.src}
                    alt={tpl.label}
                    className="h-5 w-7 rounded-xs object-cover border border-slate-200 shrink-0"
                  />
                  <span className="truncate">{tpl.label}</span>
                </button>
              );
            })}
          </div>

          {savedClones.length > 0 && (
            <div className="space-y-1 max-h-20 overflow-y-auto pt-1">
              {savedClones.map((clone) => (
                <div
                  key={clone.id}
                  className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => onApplyCardClone(clone)}
                    className="flex items-center gap-1.5 min-w-0 flex-1 text-left font-medium text-slate-700 hover:text-blue-600"
                  >
                    <img
                      src={clone.baseImage.src}
                      alt={clone.name}
                      className="h-4 w-6 rounded-xs object-cover border border-slate-200 shrink-0"
                    />
                    <span className="truncate">{clone.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCardClone(clone.id)}
                    title="Delete saved card clone"
                    className="p-0.5 text-slate-400 hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={keepPositionsOnUpload}
            onChange={(e) => onToggleKeepPositions(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Keep same positions on upload</span>
        </label>

        {capturedFont && (
          <div className="pt-1 text-xs text-slate-600 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-900">Captured Font</span>
              <span className="font-mono text-[11px] text-blue-700 truncate">
                {capturedFont.primaryFontFamily}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {capturedFont.dominantFontStyle} · {capturedFont.detectedCount} regions mapped
            </p>
          </div>
        )}

        {analyzeError && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700 leading-snug">
            {analyzeError}
          </div>
        )}
      </div>

      {/* Segmented Switch: Quick Replace vs All Layers */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setSidebarTab('quick')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              sidebarTab === 'quick'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Quick Replace
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab('layers')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              sidebarTab === 'layers'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Layers ({layers.length})
          </button>
        </div>
      </div>

      {sidebarTab === 'quick' ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Global Font Selector */}
          <div className="space-y-1.5 pb-3 border-b border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="global-font-select"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900"
              >
                <Type className="h-3.5 w-3.5 text-blue-600" />
                Font Select (All Fields)
              </label>
            </div>
            <select
              id="global-font-select"
              value={firstTextLayer?.fontFamily || 'Plus Jakarta Sans'}
              onChange={(e) => onApplyFontToAllText(e.target.value)}
              style={{
                fontFamily: `${firstTextLayer?.fontFamily || 'Plus Jakarta Sans'}, sans-serif`,
              }}
              className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {CURATED_FONT_OPTIONS.map((f) => (
                <option
                  key={f.value}
                  value={f.value}
                  style={{ fontFamily: `${f.value}, sans-serif` }}
                >
                  {f.label} — {f.category}
                </option>
              ))}
            </select>
          </div>

          {/* Portrait Photo + Logo / Stamp + Signature Quick Slots */}
          <div className="space-y-3">
            {/* Photo */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                  <ImageIcon className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Photo
                </span>
                {photoLayer && (
                  <button
                    type="button"
                    onClick={() => onSelectLayer(photoLayer.id)}
                    className="text-[11px] text-slate-500 hover:text-blue-600"
                  >
                    Select box
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-9 rounded border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                  {photoLayer?.imageSrc ? (
                    <img
                      src={photoLayer.imageSrc}
                      alt="Portrait"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-4 w-4 text-slate-400" />
                  )}
                </div>
                <input
                  ref={quickPhotoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const dataUrl = await readFileAsDataUrl(file);
                      onQuickPhotoChange(dataUrl);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => quickPhotoInputRef.current?.click()}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Replace Photo
                </button>
              </div>
            </div>

            {/* Logo & Signature Row */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                  <Shield className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  Logo &amp; Signature
                </span>
                {logoLayer && (
                  <button
                    type="button"
                    onClick={() => onSelectLayer(logoLayer.id)}
                    className="text-[11px] text-slate-500 hover:text-blue-600"
                  >
                    Select logo
                  </button>
                )}
              </div>

              <input
                ref={quickLogoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const dataUrl = await readFileAsDataUrl(file);
                    onQuickLogoAddOrReplace(dataUrl, 'Logo');
                    e.target.value = '';
                  }
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => quickLogoInputRef.current?.click()}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {logoLayer ? 'Replace Logo' : 'Add Logo'}
                </button>
                <button
                  type="button"
                  onClick={onOpenSignatureModal}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <PenTool className="h-3.5 w-3.5 text-blue-600" />
                  Signature
                </button>
              </div>

              {/* Built-in Quick Logo / Seal Swatches */}
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                {LOGO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onQuickLogoAddOrReplace(preset.dataUri, preset.name)}
                    title={`Place ${preset.name}`}
                    className="min-h-[38px] p-1 rounded-lg border border-slate-200 bg-white hover:border-blue-500 flex items-center justify-center transition-colors"
                  >
                    <img
                      src={preset.dataUri}
                      alt={preset.name}
                      className="h-6 w-6 object-contain"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Card Data Fields */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            {hasExtendedCardFields ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    Card Data Fields ({allTextLayers.length})
                  </span>
                </div>
                {allTextLayers.map((layer) => {
                  const isSelected = layer.id === selectedLayerId;
                  return (
                    <div key={layer.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`quick-field-${layer.id}`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800"
                        >
                          <QuickFieldIcon fieldKey={layer.fieldKey} />
                          {layer.name}
                        </label>
                        <button
                          type="button"
                          onClick={() => onSelectLayer(layer.id)}
                          className={`text-[11px] font-mono truncate max-w-[130px] transition-colors ${
                            isSelected
                              ? 'text-blue-600 font-semibold'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          {layer.fontFamily}
                        </button>
                      </div>
                      <input
                        id={`quick-field-${layer.id}`}
                        type="text"
                        value={layer.text}
                        placeholder={`Enter ${layer.name.toLowerCase()}...`}
                        onFocus={() => onSelectLayer(layer.id)}
                        onChange={(e) =>
                          onQuickFieldChange(
                            (layer.fieldKey || layer.id) as FieldSlotKey,
                            layer.name,
                            e.target.value
                          )
                        }
                        className={`w-full min-h-[40px] rounded-lg border px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none transition-colors ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/30'
                            : 'border-slate-200 bg-white focus:border-blue-500'
                        }`}
                      />
                    </div>
                  );
                })}
              </>
            ) : (
              QUICK_FIELDS.map((slot) => {
                const matchedLayer = layers.find(
                  (l) => l.type === 'text' && l.fieldKey === slot.key
                );
                const isSelected = matchedLayer?.id === selectedLayerId;

                return (
                  <div key={slot.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`quick-field-${slot.key}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800"
                      >
                        <QuickFieldIcon fieldKey={slot.key} />
                        {slot.label}
                      </label>
                      {matchedLayer ? (
                        <button
                          type="button"
                          onClick={() => onSelectLayer(matchedLayer.id)}
                          className={`text-[11px] font-mono truncate max-w-[130px] transition-colors ${
                            isSelected
                              ? 'text-blue-600 font-semibold'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          {matchedLayer.fontFamily}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onQuickFieldChange(slot.key, slot.label, slot.label)}
                          className="text-[11px] text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap"
                        >
                          + Place on image
                        </button>
                      )}
                    </div>

                    {slot.multiline ? (
                      <textarea
                        id={`quick-field-${slot.key}`}
                        rows={2}
                        value={matchedLayer?.text ?? ''}
                        placeholder={slot.placeholder}
                        onFocus={() => {
                          if (matchedLayer) onSelectLayer(matchedLayer.id);
                        }}
                        onChange={(e) =>
                          onQuickFieldChange(slot.key, slot.label, e.target.value)
                        }
                        className={`w-full rounded-lg border px-2.5 py-2 text-xs text-slate-900 focus:outline-none resize-y transition-colors ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/30'
                            : 'border-slate-200 bg-white focus:border-blue-500'
                        }`}
                      />
                    ) : (
                      <input
                        id={`quick-field-${slot.key}`}
                        type="text"
                        value={matchedLayer?.text ?? ''}
                        placeholder={slot.placeholder}
                        onFocus={() => {
                          if (matchedLayer) onSelectLayer(matchedLayer.id);
                        }}
                        onChange={(e) =>
                          onQuickFieldChange(slot.key, slot.label, e.target.value)
                        }
                        className={`w-full min-h-[40px] rounded-lg border px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none transition-colors ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/30'
                            : 'border-slate-200 bg-white focus:border-blue-500'
                        }`}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* QR Code Quick Slot */}
          {(!hasExtendedCardFields || qrLayer) && (
            <div className="space-y-1 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="quick-field-qr"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800"
                >
                  <QrCode className="h-3.5 w-3.5 text-slate-700 shrink-0" />
                  QR Code Data
                </label>
                {qrLayer && (
                  <button
                    type="button"
                    onClick={() => onSelectLayer(qrLayer.id)}
                    className="text-[11px] text-slate-500 hover:text-blue-600"
                  >
                    Select box
                  </button>
                )}
              </div>
              <input
                id="quick-field-qr"
                type="text"
                value={qrLayer?.qrValue ?? ''}
                placeholder="Enter text or URL for QR..."
                onFocus={() => {
                  if (qrLayer) onSelectLayer(qrLayer.id);
                }}
                onChange={(e) => onQuickQrChange(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          {!hasExtendedCardFields && extraTextLayers.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Other Captured Text Fields
              </p>
              {extraTextLayers.map((extra) => (
                <div key={extra.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectLayer(extra.id)}
                      className="text-xs font-medium text-slate-700 hover:text-blue-600 truncate"
                    >
                      {extra.name}
                    </button>
                    <span className="text-[11px] font-mono text-slate-400 truncate">
                      {extra.fontFamily}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={extra.text}
                    onFocus={() => onSelectLayer(extra.id)}
                    onChange={(e) =>
                      onQuickFieldChange(extra.id as FieldSlotKey, extra.name, e.target.value)
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Add Replacement Layer Strip */}
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/40">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-900">Add Element</span>
              {layers.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAllLayers}
                  className="text-xs text-slate-500 hover:text-red-600 transition-colors whitespace-nowrap shrink-0"
                >
                  Clear All
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onAddLayer('text')}
                className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3 w-3 text-blue-600" />
                Text
              </button>
              <button
                type="button"
                onClick={() => onAddLayer('image')}
                className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3 w-3 text-emerald-600" />
                Image
              </button>
              <button
                type="button"
                onClick={() =>
                  onQuickLogoAddOrReplace(LOGO_PRESETS[0].dataUri, LOGO_PRESETS[0].name)
                }
                className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3 w-3 text-blue-600" />
                Logo
              </button>
              <button
                type="button"
                onClick={onOpenSignatureModal}
                className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <PenTool className="h-3 w-3 text-blue-600" />
                Signature
              </button>
              <button
                type="button"
                onClick={() => onAddLayer('qrcode')}
                className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3 w-3 text-slate-700" />
                QR Code
              </button>
              <button
                type="button"
                onClick={() => onAddLayer('patch')}
                className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3 w-3 text-amber-600" />
                Mask Patch
              </button>
            </div>
          </div>

          {/* Replacement Layers Stack */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
            {layers.length === 0 ? (
              <div className="py-6 px-3 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50">
                <p className="text-xs text-slate-500">
                  No replacement layers yet. Click Capture Fonts or add an element above.
                </p>
              </div>
            ) : (
              [...layers].reverse().map((layer, revIdx) => {
                const actualIndex = layers.length - 1 - revIdx;
                const isSelected = layer.id === selectedLayerId;

                return (
                  <div
                    key={layer.id}
                    onClick={() => onSelectLayer(layer.id)}
                    className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70 border-blue-200 text-slate-900'
                        : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200 text-slate-700'
                    }`}
                  >
                    <LayerTypeIcon type={layer.type} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{layer.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {layer.type === 'text'
                          ? `${layer.fontFamily} · ${layer.text || 'Empty'}`
                          : layer.type === 'qrcode'
                            ? layer.qrValue || 'QR Code'
                            : layer.type === 'image'
                              ? layer.fieldKey === 'logo'
                                ? 'Logo / Stamp'
                                : layer.fieldKey === 'signature'
                                  ? 'Signature'
                                  : 'Image slot'
                              : 'Solid mask'}
                      </p>
                    </div>

                    <div
                      className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onMoveLayer(layer.id, 'up')}
                        disabled={actualIndex === layers.length - 1}
                        title="Bring forward"
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveLayer(layer.id, 'down')}
                        disabled={actualIndex === 0}
                        title="Send backward"
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleVisibility(layer.id)}
                        title={layer.visible ? 'Hide layer' : 'Show layer'}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded"
                      >
                        {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleLock(layer.id)}
                        title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded"
                      >
                        {layer.locked ? (
                          <Lock className="h-3 w-3 text-amber-600" />
                        ) : (
                          <Unlock className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLayer(layer.id)}
                        title="Delete layer"
                        className="p-1 text-slate-400 hover:text-red-600 rounded"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* Saved Rule Presets Footer */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-700">Saved Rule Presets</span>
          <button
            type="button"
            onClick={handleSaveCurrentPreset}
            disabled={layers.length === 0}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Bookmark className="h-3 w-3" />
            Save Rules
          </button>
        </div>

        {presets.length === 0 ? (
          <p className="text-[11px] text-slate-500">
            Save your current replacement layout to reuse across images.
          </p>
        ) : (
          <div className="space-y-1 max-h-24 overflow-y-auto">
            {presets.map((preset) => (
              <div
                key={preset.id}
                className="flex items-center justify-between gap-2 px-2 py-1 bg-white border border-slate-200 rounded text-xs"
              >
                <button
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="text-left text-slate-700 hover:text-blue-600 font-medium truncate flex-1"
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePreset(preset.id)}
                  className="text-slate-400 hover:text-red-600 p-0.5 shrink-0"
                  title="Remove preset"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
