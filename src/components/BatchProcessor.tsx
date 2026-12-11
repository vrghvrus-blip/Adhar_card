import { useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FolderPlus,
  ImagePlus,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BaseImageAdjustments,
  BaseImageAsset,
  BatchItem,
  ExportFormat,
  ExportHdScale,
  ExportSettings,
  ReplacementLayer,
} from '../types/editor';
import {
  getExtensionForFormat,
  loadBaseImageFromFile,
  readFileAsDataUrl,
  renderCompositeImage,
} from '../utils/canvasRenderer';

interface BatchProcessorProps {
  baseImage: BaseImageAsset;
  baseAdjustments?: BaseImageAdjustments;
  layers: ReplacementLayer[];
  batchItems: BatchItem[];
  exportSettings: ExportSettings;
  onChangeExportSettings: (patch: Partial<ExportSettings>) => void;
  onAddBatchItems: (items: BatchItem[]) => void;
  onUpdateBatchItem: (id: string, patch: Partial<BatchItem>) => void;
  onUpdateBatchOverride: (itemId: string, layerId: string, value: string) => void;
  onRemoveBatchItem: (id: string) => void;
  onClearBatchItems: () => void;
  onSwitchToEditor: () => void;
}

type BatchRuleMode = 'uniform' | 'per-image';

function parseCsvRows(text: string): string[][] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

export function BatchProcessor({
  baseImage,
  baseAdjustments,
  layers,
  batchItems,
  exportSettings,
  onChangeExportSettings,
  onAddBatchItems,
  onUpdateBatchItem,
  onUpdateBatchOverride,
  onRemoveBatchItem,
  onClearBatchItems,
  onSwitchToEditor,
}: BatchProcessorProps) {
  const multiFileInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [ruleMode, setRuleMode] = useState<BatchRuleMode>('uniform');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);

  const activeLayers = layers.filter((l) => l.visible);
  const editableDataLayers = activeLayers.filter(
    (l) => l.type === 'text' || l.type === 'qrcode' || l.type === 'image'
  );

  const readyCount = batchItems.filter((item) => item.status === 'done' && item.outputBlob).length;

  const handleFilesSelected = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    const loaded = await Promise.all(
      imageFiles.map(async (file, idx): Promise<BatchItem> => {
        const asset = await loadBaseImageFromFile(file);
        return {
          id: `batch-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          fileName: asset.name,
          src: asset.src,
          width: asset.width,
          height: asset.height,
          status: 'queued',
          overrides: {},
        };
      })
    );
    onAddBatchItems(loaded);
  };

  const handleLoadSampleBatch = () => {
    const sampleNames = [
      'card-variant-01.jpeg',
      'card-variant-02.jpeg',
      'card-variant-03.jpeg',
      'card-variant-04.jpeg',
    ];
    const items: BatchItem[] = sampleNames.map((name, idx) => ({
      id: `sample-batch-${Date.now()}-${idx}`,
      fileName: name,
      src: baseImage.src,
      width: baseImage.width,
      height: baseImage.height,
      status: 'queued',
      overrides: {},
    }));
    onAddBatchItems(items);
  };

  const handleImportCsv = async (file: File) => {
    const content = await file.text();
    const rows = parseCsvRows(content);
    if (rows.length < 2) return;

    const headers = rows[0].map((h) => h.toLowerCase());
    const dataRows = rows.slice(1);
    setRuleMode('per-image');

    batchItems.forEach((item, idx) => {
      const row = dataRows[idx];
      if (!row) return;

      editableDataLayers.forEach((layer, layerIdx) => {
        if (layer.type === 'image') return;
        const headerMatchIdx = headers.findIndex(
          (h) =>
            h === layer.name.toLowerCase() ||
            h === layer.id.toLowerCase()
        );
        const colIdx = headerMatchIdx >= 0 ? headerMatchIdx : layerIdx;
        if (row[colIdx] !== undefined && row[colIdx] !== '') {
          onUpdateBatchOverride(item.id, layer.id, row[colIdx]);
        }
      });
    });
  };

  const handleRunBatch = async () => {
    if (batchItems.length === 0 || isProcessing) return;
    setIsProcessing(true);

    // Mark all items processing immediately
    batchItems.forEach((item) => {
      onUpdateBatchItem(item.id, { status: 'processing', errorMessage: undefined });
    });

    await Promise.all(
      batchItems.map(async (item, index) => {
        try {
          const result = await renderCompositeImage({
            baseImageSrc: item.src,
            baseFilename: item.fileName,
            layers,
            baseAdjustments,
            overrides: ruleMode === 'per-image' ? item.overrides : {},
            batchIndex: index,
            referenceSize: { width: baseImage.width, height: baseImage.height },
            exportSettings,
          });

          onUpdateBatchItem(item.id, {
            status: 'done',
            outputBlob: result.blob,
            outputUrl: result.dataUrl,
          });
        } catch (err) {
          onUpdateBatchItem(item.id, {
            status: 'error',
            errorMessage: err instanceof Error ? err.message : 'Render failed',
          });
        }
      })
    );

    setIsProcessing(false);
  };

  const buildOutputFilename = (originalName: string, index: number) => {
    const stem = originalName.replace(/\.[^/.]+$/, '');
    const ext = getExtensionForFormat(exportSettings.format);
    const pattern = exportSettings.filenamePattern || '{{original}}_edited';
    const resolved = pattern
      .replace(/\{\{\s*original\s*\}\}/gi, stem)
      .replace(/\{\{\s*index\s*\}\}/gi, String(index + 1).padStart(3, '0'));
    return `${resolved}.${ext}`;
  };

  const handleDownloadSingle = (item: BatchItem, index: number) => {
    if (!item.outputUrl) return;
    const link = document.createElement('a');
    link.href = item.outputUrl;
    link.download = buildOutputFilename(item.fileName, index);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadAllZip = async () => {
    const doneItems = batchItems
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.status === 'done' && item.outputBlob);

    if (doneItems.length === 0 || isZipping) return;
    setIsZipping(true);

    try {
      const zip = new JSZip();
      doneItems.forEach(({ item, index }) => {
        if (item.outputBlob) {
          zip.file(buildOutputFilename(item.fileName, index), item.outputBlob);
        }
      });

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `layerpatch-batch-${doneItems.length}-images.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setIsZipping(false);
    }
  };

  const previewItem = batchItems.find((b) => b.id === previewItemId) || null;

  return (
    <div className="flex-1 flex flex-col bg-slate-50 lg:overflow-hidden">
      {/* Batch Configuration & Action Bar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2.5">
            <h1 className="text-base font-semibold text-slate-900">
              Batch Image Processor
            </h1>
            <span className="text-xs text-slate-500 tabular-nums">
              {activeLayers.length} active replacement rules · {batchItems.length} queued images
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Upload multiple images and apply all configured text, photo, QR code, and mask rules simultaneously.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Rule Mode Segmented Switch */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setRuleMode('uniform')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                ruleMode === 'uniform'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Same Rules on All
            </button>
            <button
              type="button"
              onClick={() => setRuleMode('per-image')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                ruleMode === 'per-image'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per-Image Data Table
            </button>
          </div>

          <button
            type="button"
            onClick={handleRunBatch}
            disabled={batchItems.length === 0 || activeLayers.length === 0 || isProcessing}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isProcessing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {isProcessing
              ? 'Applying Rules...'
              : `Apply Rules to All (${batchItems.length})`}
          </button>

          <button
            type="button"
            onClick={handleDownloadAllZip}
            disabled={readyCount === 0 || isZipping}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 disabled:opacity-45 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Archive className="h-3.5 w-3.5 text-blue-600" />
            {isZipping ? 'Creating ZIP...' : `Download All ZIP (${readyCount})`}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 lg:overflow-y-auto p-4 sm:p-6 space-y-6">
        {/* Upload Dropzone + Output Settings Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Multi-Image Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                handleFilesSelected(e.dataTransfer.files);
              }
            }}
            className={`lg:col-span-2 bg-white rounded-xl border-2 border-dashed p-5 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors ${
              isDragging ? 'border-blue-500 bg-blue-50/50' : 'border-slate-300'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="h-11 w-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <FolderPlus className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Upload Multiple Images
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Drag and drop PNG, JPEG, or WebP files here. Proportional coordinates adapt automatically to each image.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={multiFileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={handleLoadSampleBatch}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Load 4 Samples
              </button>
              <button
                type="button"
                onClick={() => multiFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                Select Images
              </button>
            </div>
          </div>

          {/* Export Settings Panel */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Format
                </label>
                <select
                  value={exportSettings.format}
                  onChange={(e) =>
                    onChangeExportSettings({ format: e.target.value as ExportFormat })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="image/png">PNG (Lossless)</option>
                  <option value="image/jpeg">JPEG (Compact)</option>
                  <option value="image/webp">WebP (Modern)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  HD Clarity
                </label>
                <select
                  value={exportSettings.hdScale || 'auto'}
                  onChange={(e) =>
                    onChangeExportSettings({
                      hdScale: e.target.value as ExportHdScale,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="auto">Auto HD</option>
                  <option value="2x">2× HD</option>
                  <option value="4x">4× Ultra HD</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Dimensions
                </label>
                <select
                  value={exportSettings.sizeMode}
                  onChange={(e) =>
                    onChangeExportSettings({
                      sizeMode: e.target.value as ExportSettings['sizeMode'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="original">Each Size</option>
                  <option value="reference">
                    Template ({baseImage.width}×{baseImage.height})
                  </option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Filename Pattern
                </label>
                <input
                  type="text"
                  value={exportSettings.filenamePattern}
                  onChange={(e) =>
                    onChangeExportSettings({ filenamePattern: e.target.value })
                  }
                  placeholder="{{original}}_edited"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              {ruleMode === 'per-image' ? (
                <div>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        handleImportCsv(f);
                        e.target.value = '';
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    disabled={batchItems.length === 0}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    Import CSV Data
                  </button>
                </div>
              ) : (
                <div className="text-[11px] text-slate-500 leading-tight pb-1">
                  Tokens like <span className="font-mono text-slate-700">{'{{row}}'}</span> &amp;{' '}
                  <span className="font-mono text-slate-700">{'{{filename}}'}</span> resolve per image.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Warning if no active rules */}
        {activeLayers.length === 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-4">
            <p className="text-xs text-amber-900">
              You currently have 0 active replacement rules. Add at least one Text, Photo, QR Code, or Mask rule in the Editor before running batch processing.
            </p>
            <button
              type="button"
              onClick={onSwitchToEditor}
              className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              Open Editor
            </button>
          </div>
        )}

        {/* Batch Queue Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Batch Queue
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {readyCount} of {batchItems.length} rendered
              </span>
            </div>
            {batchItems.length > 0 && (
              <button
                type="button"
                onClick={onClearBatchItems}
                className="text-xs font-medium text-slate-500 hover:text-red-600 transition-colors whitespace-nowrap"
              >
                Clear Queue
              </button>
            )}
          </div>

          {batchItems.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <div className="mx-auto h-11 w-11 rounded-full bg-slate-100 flex items-center justify-center">
                <ImagePlus className="h-5 w-5 text-slate-400" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <p className="text-sm font-medium text-slate-900">
                  No images in batch queue yet
                </p>
                <p className="text-xs text-slate-500">
                  Select multiple images from your device or load 4 sample templates above to apply your {activeLayers.length} replacement rules simultaneously.
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4 w-12">#</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Source Image</th>
                    <th className="py-2.5 px-3 w-28">Dimensions</th>
                    {ruleMode === 'per-image' &&
                      editableDataLayers.map((layer) => (
                        <th key={layer.id} className="py-2.5 px-3 min-w-[160px]">
                          {layer.name}
                        </th>
                      ))}
                    <th className="py-2.5 px-3 w-32">Status</th>
                    <th className="py-2.5 px-3 w-28">Output</th>
                    <th className="py-2.5 px-4 text-right w-32">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {batchItems.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">
                        {String(idx + 1).padStart(2, '0')}
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={item.src}
                            alt={item.fileName}
                            referrerPolicy="no-referrer"
                            className="h-9 w-12 rounded border border-slate-200 bg-slate-100 object-contain shrink-0"
                          />
                          <span className="font-medium text-slate-900 truncate max-w-[180px]">
                            {item.fileName}
                          </span>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                        {item.width}×{item.height}
                      </td>

                      {ruleMode === 'per-image' &&
                        editableDataLayers.map((layer) => (
                          <td key={layer.id} className="py-2 px-3">
                            {layer.type === 'image' ? (
                              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded border border-slate-200 cursor-pointer whitespace-nowrap">
                                <Upload className="h-3 w-3" />
                                {item.overrides[layer.id] ? 'Custom Photo' : 'Use Default'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const f = e.target.files?.[0];
                                    if (f) {
                                      const dataUrl = await readFileAsDataUrl(f);
                                      onUpdateBatchOverride(item.id, layer.id, dataUrl);
                                    }
                                  }}
                                />
                              </label>
                            ) : (
                              <input
                                type="text"
                                value={
                                  item.overrides[layer.id] ??
                                  (layer.type === 'text' ? layer.text : layer.qrValue)
                                }
                                onChange={(e) =>
                                  onUpdateBatchOverride(item.id, layer.id, e.target.value)
                                }
                                className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                              />
                            )}
                          </td>
                        ))}

                      <td className="py-2.5 px-3">
                        {item.status === 'queued' && (
                          <span className="text-slate-500">Queued</span>
                        )}
                        {item.status === 'processing' && (
                          <span className="inline-flex items-center gap-1.5 text-blue-600 font-medium">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Rendering
                          </span>
                        )}
                        {item.status === 'done' && (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Ready
                          </span>
                        )}
                        {item.status === 'error' && (
                          <span className="text-red-600 font-medium">
                            {item.errorMessage || 'Error'}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3">
                        {item.outputUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewItemId(item.id)}
                            className="group relative h-9 w-12 rounded border border-slate-200 overflow-hidden bg-slate-100 block"
                            title="Inspect rendered output"
                          >
                            <img
                              src={item.outputUrl}
                              alt={`Rendered ${item.fileName}`}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain"
                            />
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {item.outputUrl && (
                            <>
                              <button
                                type="button"
                                onClick={() => setPreviewItemId(item.id)}
                                title="Inspect before & after"
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadSingle(item, idx)}
                                title="Download processed image"
                                className="p-1.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-md"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveBatchItem(item.id)}
                            title="Remove from batch"
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Before / After Preview Modal */}
      {previewItem && previewItem.outputUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-6"
          onClick={() => setPreviewItemId(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 max-w-4xl w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {previewItem.fileName}
                </h3>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {previewItem.width} × {previewItem.height} px
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItemId(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 bg-slate-50">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600">Original Upload</p>
                <div className="bg-white border border-slate-200 rounded-lg p-3 flex items-center justify-center min-h-[240px]">
                  <img
                    src={previewItem.src}
                    alt="Original"
                    referrerPolicy="no-referrer"
                    className="max-h-[340px] w-auto object-contain"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-blue-700">Replaced Output</p>
                <div className="bg-white border border-blue-200 rounded-lg p-3 flex items-center justify-center min-h-[240px]">
                  <img
                    src={previewItem.outputUrl}
                    alt="Replaced Output"
                    referrerPolicy="no-referrer"
                    className="max-h-[340px] w-auto object-contain"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
