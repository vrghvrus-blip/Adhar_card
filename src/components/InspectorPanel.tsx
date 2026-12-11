import { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  Copy,
  FlipHorizontal,
  Italic,
  Pipette,
  RotateCcw,
  Sparkles,
  Trash2,
  Underline,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  BaseImageAdjustments,
  ExportHdScale,
  ObjectFitMode,
  QRErrorLevel,
  ReplacementLayer,
  TextAlign,
  TextTransformMode,
} from '../types/editor';
import { readFileAsDataUrl } from '../utils/canvasRenderer';
import { CURATED_FONT_OPTIONS, LOGO_PRESETS } from '../utils/logoAssets';

interface InspectorPanelProps {
  layer: ReplacementLayer | null;
  baseAdjustments: BaseImageAdjustments;
  exportScale: ExportHdScale;
  eyedropperActive: boolean;
  onUpdateLayer: (id: string, patch: Partial<ReplacementLayer>) => void;
  onUpdateBaseAdjustments: (patch: Partial<BaseImageAdjustments>) => void;
  onToggleBaseHd: () => void;
  onChangeExportScale: (scale: ExportHdScale) => void;
  onResetBaseAdjustments: () => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onToggleEyedropper: () => void;
  onAutoSampleBackground: (layer: ReplacementLayer) => void;
}

export function InspectorPanel({
  layer,
  baseAdjustments,
  exportScale,
  eyedropperActive,
  onUpdateLayer,
  onUpdateBaseAdjustments,
  onToggleBaseHd,
  onChangeExportScale,
  onResetBaseAdjustments,
  onDuplicateLayer,
  onDeleteLayer,
  onToggleEyedropper,
  onAutoSampleBackground,
}: InspectorPanelProps) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'layer' | 'base'>('layer');

  const activeTab = !layer ? 'base' : inspectorTab;
  const update = (patch: Partial<ReplacementLayer>) => {
    if (layer) onUpdateLayer(layer.id, patch);
  };

  const appendToken = (token: string) => {
    if (!layer) return;
    if (layer.type === 'text') {
      update({ text: `${layer.text}${layer.text ? ' ' : ''}${token}` });
    } else if (layer.type === 'qrcode') {
      update({ qrValue: `${layer.qrValue}${token}` });
    }
  };

  return (
    <aside className="w-full lg:w-80 shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col lg:overflow-y-auto">
      {/* Inspector Mode Switch: Selected Layer vs Base Image Adjust */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setInspectorTab('layer')}
            disabled={!layer}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-45 ${
              activeTab === 'layer'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Selected Layer
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('base')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'base'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Base Image Adjust
          </button>
        </div>
      </div>

      {activeTab === 'base' || !layer ? (
        <div className="p-4 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">HD &amp; Base Tone</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Make blurry photos HD, sharpen printed fonts, and adjust tone.
              </p>
            </div>
            <button
              type="button"
              onClick={onResetBaseAdjustments}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          {/* 1-Tap HD Photo & Clear Fonts Box */}
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
            <button
              type="button"
              onClick={onToggleBaseHd}
              className={`w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                baseAdjustments.hdEnhance ||
                (baseAdjustments.sharpness ?? 0) > 0 ||
                (baseAdjustments.textClarity ?? 0) > 0
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Wand2 className="h-4 w-4" />
              {baseAdjustments.hdEnhance ||
              (baseAdjustments.sharpness ?? 0) > 0 ||
              (baseAdjustments.textClarity ?? 0) > 0
                ? 'HD Photo & Clear Fonts: ON'
                : 'Make Photo HD & Clear Fonts'}
            </button>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Photo Sharpness</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {baseAdjustments.sharpness ?? 0}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={baseAdjustments.sharpness ?? 0}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateBaseAdjustments({
                    sharpness: val,
                    hdEnhance: val > 0 || (baseAdjustments.textClarity ?? 0) > 0,
                  });
                }}
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Clear Fonts (Ink Crispness)</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {baseAdjustments.textClarity ?? 0}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={baseAdjustments.textClarity ?? 0}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateBaseAdjustments({
                    textClarity: val,
                    hdEnhance: val > 0 || (baseAdjustments.sharpness ?? 0) > 0,
                  });
                }}
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Export HD Upscale
              </label>
              <div className="grid grid-cols-3 gap-1 bg-slate-200/70 p-0.5 rounded-lg">
                {(
                  [
                    { id: 'auto', label: 'Auto HD' },
                    { id: '2x', label: '2× HD' },
                    { id: '4x', label: '4× Ultra' },
                  ] as { id: ExportHdScale; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeExportScale(opt.id)}
                    className={`min-h-[32px] text-[11px] font-medium rounded-md transition-colors ${
                      exportScale === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Brightness</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {baseAdjustments.brightness}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                value={baseAdjustments.brightness}
                onChange={(e) =>
                  onUpdateBaseAdjustments({ brightness: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Contrast</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {baseAdjustments.contrast}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                value={baseAdjustments.contrast}
                onChange={(e) =>
                  onUpdateBaseAdjustments({ contrast: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Saturation</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {baseAdjustments.saturate}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                value={baseAdjustments.saturate}
                onChange={(e) =>
                  onUpdateBaseAdjustments({ saturate: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Black &amp; White</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {baseAdjustments.grayscale}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={baseAdjustments.grayscale}
                onChange={(e) =>
                  onUpdateBaseAdjustments({ grayscale: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Layer Name & Actions Header */}
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <input
              type="text"
              value={layer.name}
              onChange={(e) => update({ name: e.target.value })}
              aria-label="Layer name"
              className="text-sm font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-500 focus:bg-white rounded px-1.5 py-1.5 -ml-1.5 min-w-0 flex-1 outline-none min-h-[40px]"
            />
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onDuplicateLayer(layer.id)}
                title="Duplicate layer"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
              >
                <Copy className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteLayer(layer.id)}
                title="Delete layer"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-5">
            {/* TEXT CONTROLS */}
            {layer.type === 'text' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Replacement Text
                  </label>
                  <textarea
                    rows={2}
                    value={layer.text}
                    onChange={(e) => update({ text: e.target.value })}
                    placeholder="Enter text to replace..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none resize-y"
                  />
                  <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
                    <span className="text-[11px] text-slate-500">Token:</span>
                    {['{{row}}', '{{index}}', '{{filename}}', '{{date}}'].map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => appendToken(tok)}
                        className="px-1.5 py-0.5 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-200 transition-colors"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Select + Weight */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Font Family
                    </label>
                    <select
                      value={layer.fontFamily}
                      onChange={(e) => update({ fontFamily: e.target.value })}
                      style={{ fontFamily: `${layer.fontFamily}, sans-serif` }}
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      {CURATED_FONT_OPTIONS.map((f) => (
                        <option
                          key={f.value}
                          value={f.value}
                          style={{ fontFamily: `${f.value}, sans-serif` }}
                        >
                          {f.label} ({f.category})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Weight
                    </label>
                    <select
                      value={layer.fontWeight}
                      onChange={(e) => update({ fontWeight: Number(e.target.value) })}
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      <option value={400}>Regular (400)</option>
                      <option value={500}>Medium (500)</option>
                      <option value={600}>SemiBold (600)</option>
                      <option value={700}>Bold (700)</option>
                    </select>
                  </div>
                </div>

                {/* Size & Text Color */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Size (% height)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      step={0.1}
                      value={layer.fontSizePercent}
                      onChange={(e) =>
                        update({ fontSizePercent: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Text Color
                    </label>
                    <div className="flex items-center gap-2 min-h-[38px] rounded-lg border border-slate-200 px-2 py-1">
                      <input
                        type="color"
                        value={layer.color}
                        onChange={(e) => update({ color: e.target.value })}
                        className="h-5 w-6 rounded border-0 bg-transparent cursor-pointer p-0"
                      />
                      <span className="text-xs font-mono text-slate-700 uppercase">
                        {layer.color}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Alignment + Tracking */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Alignment
                    </label>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      {(['left', 'center', 'right'] as TextAlign[]).map((align) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() => update({ align })}
                          className={`min-h-[34px] flex items-center justify-center rounded-md transition-colors ${
                            layer.align === align
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          {align === 'left' && <AlignLeft className="h-3.5 w-3.5" />}
                          {align === 'center' && <AlignCenter className="h-3.5 w-3.5" />}
                          {align === 'right' && <AlignRight className="h-3.5 w-3.5" />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tracking (%)
                    </label>
                    <input
                      type="number"
                      min={-5}
                      max={30}
                      step={1}
                      value={layer.letterSpacing}
                      onChange={(e) => update({ letterSpacing: Number(e.target.value) || 0 })}
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Case Transform & Style Toggles */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Text Case &amp; Style
                  </label>
                  <div className="flex items-center gap-1.5">
                    <div className="grid grid-cols-4 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 flex-1">
                      {(
                        [
                          { id: 'none', label: 'Aa' },
                          { id: 'uppercase', label: 'AA' },
                          { id: 'capitalize', label: 'Title' },
                          { id: 'lowercase', label: 'aa' },
                        ] as { id: TextTransformMode; label: string }[]
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => update({ textTransform: mode.id })}
                          className={`min-h-[34px] text-[11px] font-medium rounded-md transition-colors ${
                            (layer.textTransform || 'none') === mode.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => update({ italic: !layer.italic })}
                      title="Italic"
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border transition-colors ${
                        layer.italic
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => update({ underline: !layer.underline })}
                      title="Underline"
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border transition-colors ${
                        layer.underline
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Underline className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={Boolean(layer.textShadow)}
                      onChange={(e) => update({ textShadow: e.target.checked })}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                    />
                    <span>Soft white halo behind text</span>
                  </label>
                </div>
              </div>
            )}

            {/* IMAGE / LOGO / SIGNATURE CONTROLS */}
            {layer.type === 'image' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Image / Logo File
                  </label>
                  <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                    <div className="h-14 w-14 rounded border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center">
                      {layer.imageSrc ? (
                        <img
                          src={layer.imageSrc}
                          alt={layer.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400">Empty</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const dataUrl = await readFileAsDataUrl(file);
                            update({ imageSrc: dataUrl });
                            e.target.value = '';
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Upload Image / Logo
                      </button>
                    </div>
                  </div>
                </div>

                {/* Built-in Logo / Seal Presets */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Quick Logo &amp; Seal Presets
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LOGO_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          update({
                            imageSrc: preset.dataUri,
                            objectFit: 'contain',
                            backgroundColor: 'transparent',
                          })
                        }
                        title={preset.name}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:border-blue-500 flex flex-col items-center gap-1 transition-colors"
                      >
                        <img
                          src={preset.dataUri}
                          alt={preset.name}
                          className="h-7 w-7 object-contain"
                        />
                        <span className="text-[10px] text-slate-600 truncate w-full text-center">
                          {preset.name.split(' ')[0]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fit Mode + Flip */}
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Image Fit Mode
                    </label>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      {(['cover', 'contain', 'fill'] as ObjectFitMode[]).map((fit) => (
                        <button
                          key={fit}
                          type="button"
                          onClick={() => update({ objectFit: fit })}
                          className={`min-h-[34px] text-xs font-medium rounded-md capitalize transition-colors ${
                            layer.objectFit === fit
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {fit}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => update({ flipX: !layer.flipX })}
                    title="Flip horizontally"
                    className={`min-h-[38px] px-3 inline-flex items-center gap-1 text-xs font-medium rounded-lg border transition-colors ${
                      layer.flipX
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <FlipHorizontal className="h-3.5 w-3.5" />
                    Flip
                  </button>
                </div>

                {/* Image Color & HD Sharpen Adjustments */}
                <div className="pt-2 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      Photo HD &amp; Tone Adjustments
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        update({
                          imgBrightness: 100,
                          imgContrast: 100,
                          imgSaturate: 100,
                          imgGrayscale: 0,
                          imgHdEnhance: false,
                          imgSharpness: 0,
                        })
                      }
                      className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
                    >
                      Reset
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const nextOn = !(
                        layer.imgHdEnhance || (layer.imgSharpness ?? 0) > 0
                      );
                      update({
                        imgHdEnhance: nextOn,
                        imgSharpness: nextOn ? 70 : 0,
                      });
                    }}
                    className={`w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      layer.imgHdEnhance || (layer.imgSharpness ?? 0) > 0
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    {layer.imgHdEnhance || (layer.imgSharpness ?? 0) > 0
                      ? 'Photo HD Sharpness: ON'
                      : 'Make This Photo HD'}
                  </button>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                      <span>HD Sharpness</span>
                      <span className="font-mono tabular-nums">
                        {layer.imgSharpness ?? 0}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={layer.imgSharpness ?? 0}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        update({ imgSharpness: val, imgHdEnhance: val > 0 });
                      }}
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                      <span>Brightness</span>
                      <span className="font-mono tabular-nums">
                        {layer.imgBrightness ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={layer.imgBrightness ?? 100}
                      onChange={(e) => update({ imgBrightness: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                      <span>Contrast</span>
                      <span className="font-mono tabular-nums">
                        {layer.imgContrast ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={layer.imgContrast ?? 100}
                      onChange={(e) => update({ imgContrast: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                      <span>Saturation</span>
                      <span className="font-mono tabular-nums">
                        {layer.imgSaturate ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={layer.imgSaturate ?? 100}
                      onChange={(e) => update({ imgSaturate: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                      <span>Grayscale</span>
                      <span className="font-mono tabular-nums">
                        {layer.imgGrayscale ?? 0}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={layer.imgGrayscale ?? 0}
                      onChange={(e) => update({ imgGrayscale: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* QR CODE CONTROLS */}
            {layer.type === 'qrcode' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    QR Encoded Value / URL
                  </label>
                  <textarea
                    rows={2}
                    value={layer.qrValue}
                    onChange={(e) => update({ qrValue: e.target.value })}
                    placeholder="https://example.com/{{row}}"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
                    {['{{row}}', '{{filename}}', '{{date}}'].map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => appendToken(tok)}
                        className="px-1.5 py-0.5 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-200"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      QR Foreground
                    </label>
                    <div className="flex items-center gap-2 min-h-[38px] rounded-lg border border-slate-200 px-2 py-1">
                      <input
                        type="color"
                        value={layer.qrFgColor}
                        onChange={(e) => update({ qrFgColor: e.target.value })}
                        className="h-5 w-6 rounded border-0 bg-transparent cursor-pointer p-0"
                      />
                      <span className="text-xs font-mono text-slate-700 uppercase">
                        {layer.qrFgColor}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Error Level
                    </label>
                    <select
                      value={layer.qrErrorLevel}
                      onChange={(e) =>
                        update({ qrErrorLevel: e.target.value as QRErrorLevel })
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      <option value="L">Low (7%)</option>
                      <option value="M">Medium (15%)</option>
                      <option value="Q">Quartile (25%)</option>
                      <option value="H">High (30%)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Background Mask, Border & Transform Section (All Layers) */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Background, Border &amp; Angle
                </span>
                <button
                  type="button"
                  onClick={() =>
                    update({
                      backgroundColor:
                        layer.backgroundColor === 'transparent' ? '#ffffff' : 'transparent',
                    })
                  }
                  className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                >
                  {layer.backgroundColor === 'transparent' ? 'Add Fill' : 'Transparent'}
                </button>
              </div>

              {layer.backgroundColor !== 'transparent' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 min-h-[38px] rounded-lg border border-slate-200 px-2 py-1 flex-1">
                      <input
                        type="color"
                        value={layer.backgroundColor}
                        onChange={(e) => update({ backgroundColor: e.target.value })}
                        className="h-5 w-6 rounded border-0 bg-transparent cursor-pointer p-0"
                      />
                      <span className="text-xs font-mono text-slate-700 uppercase">
                        {layer.backgroundColor}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleEyedropper}
                      title="Pick background color directly from image"
                      className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        eyedropperActive
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Pipette className="h-3.5 w-3.5" />
                      Pick
                    </button>
                    <button
                      type="button"
                      onClick={() => onAutoSampleBackground(layer)}
                      title="Auto-sample card surface (auto-detects gradient)"
                      className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                      Auto
                    </button>
                  </div>

                  {/* Gradient Match Mode */}
                  <div className="flex items-center gap-2">
                    <select
                      value={layer.backgroundDirection || 'solid'}
                      onChange={(e) => {
                        const dir = e.target.value as 'solid' | 'vertical' | 'horizontal';
                        update({
                          backgroundDirection: dir,
                          backgroundColorEnd:
                            dir === 'solid'
                              ? undefined
                              : layer.backgroundColorEnd || layer.backgroundColor,
                        });
                      }}
                      className="flex-1 min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                      <option value="solid">Solid Fill</option>
                      <option value="vertical">Vertical Gradient</option>
                      <option value="horizontal">Horizontal Gradient</option>
                    </select>

                    {layer.backgroundDirection &&
                      layer.backgroundDirection !== 'solid' && (
                        <div className="flex items-center gap-1.5 min-h-[34px] rounded-lg border border-slate-200 px-2 py-0.5">
                          <input
                            type="color"
                            value={layer.backgroundColorEnd || layer.backgroundColor}
                            onChange={(e) =>
                              update({ backgroundColorEnd: e.target.value })
                            }
                            className="h-5 w-6 rounded border-0 bg-transparent cursor-pointer p-0"
                          />
                          <span className="text-[11px] font-mono text-slate-600 uppercase">
                            End
                          </span>
                        </div>
                      )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Border Width
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={layer.borderWidth}
                    onChange={(e) =>
                      update({ borderWidth: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full min-h-[36px] rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Border Color
                  </label>
                  <div className="flex items-center gap-2 min-h-[36px] rounded-lg border border-slate-200 px-2 py-1">
                    <input
                      type="color"
                      value={
                        layer.borderColor === 'transparent' ? '#0f172a' : layer.borderColor
                      }
                      onChange={(e) =>
                        update({
                          borderColor: e.target.value,
                          borderWidth: layer.borderWidth === 0 ? 2 : layer.borderWidth,
                        })
                      }
                      className="h-5 w-6 rounded border-0 bg-transparent cursor-pointer p-0"
                    />
                    <span className="text-[11px] font-mono text-slate-700 uppercase truncate">
                      {layer.borderWidth === 0 ? 'None' : layer.borderColor}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Corner Radius
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={layer.borderRadius}
                    onChange={(e) =>
                      update({ borderRadius: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full min-h-[36px] rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Opacity (%)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    step={5}
                    value={Math.round(layer.opacity * 100)}
                    onChange={(e) =>
                      update({
                        opacity: Math.max(
                          0.05,
                          Math.min(1, (Number(e.target.value) || 100) / 100)
                        ),
                      })
                    }
                    className="w-full min-h-[36px] rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">Rotation</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {layer.rotation ?? 0}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={layer.rotation ?? 0}
                  onChange={(e) => update({ rotation: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>
            </div>

            {/* Quick Align & Normalized Geometry */}
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Align &amp; Position (%)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      update({ x: Number(((100 - layer.width) / 2).toFixed(2)) })
                    }
                    title="Center horizontally"
                    className="p-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                  >
                    <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      update({ y: Number(((100 - layer.height) / 2).toFixed(2)) })
                    }
                    title="Center vertically"
                    className="p-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                  >
                    <AlignVerticalJustifyCenter className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">X (%)</label>
                  <input
                    type="number"
                    step={0.2}
                    value={Number(layer.x.toFixed(1))}
                    onChange={(e) => update({ x: Number(e.target.value) || 0 })}
                    className="w-full min-h-[34px] rounded-md border border-slate-200 px-2 py-1 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Y (%)</label>
                  <input
                    type="number"
                    step={0.2}
                    value={Number(layer.y.toFixed(1))}
                    onChange={(e) => update({ y: Number(e.target.value) || 0 })}
                    className="w-full min-h-[34px] rounded-md border border-slate-200 px-2 py-1 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Width (%)</label>
                  <input
                    type="number"
                    min={2}
                    step={0.2}
                    value={Number(layer.width.toFixed(1))}
                    onChange={(e) => update({ width: Math.max(2, Number(e.target.value) || 2) })}
                    className="w-full min-h-[34px] rounded-md border border-slate-200 px-2 py-1 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Height (%)</label>
                  <input
                    type="number"
                    min={2}
                    step={0.2}
                    value={Number(layer.height.toFixed(1))}
                    onChange={(e) => update({ height: Math.max(2, Number(e.target.value) || 2) })}
                    className="w-full min-h-[34px] rounded-md border border-slate-200 px-2 py-1 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
