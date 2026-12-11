export type LayerType = 'text' | 'image' | 'qrcode' | 'patch';

export type FieldSlotKey =
  | 'name'
  | 'address'
  | 'number'
  | 'birth_date'
  | 'card_number'
  | 'expiry_date'
  | 'header_expiry'
  | 'sex'
  | 'height'
  | 'eye_color'
  | 'distinguishing_mark'
  | 'authority'
  | 'photo'
  | 'logo'
  | 'signature'
  | 'qrcode'
  | 'other';

export type TextAlign = 'left' | 'center' | 'right';
export type TextTransformMode = 'none' | 'uppercase' | 'lowercase' | 'capitalize';
export type ObjectFitMode = 'cover' | 'contain' | 'fill';
export type QRErrorLevel = 'L' | 'M' | 'Q' | 'H';
export type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp';
export type ExportHdScale = 'auto' | '2x' | '4x';

export interface BaseImageAdjustments {
  brightness: number; // 50..150, default 100
  contrast: number; // 50..150, default 100
  saturate: number; // 0..200, default 100
  grayscale: number; // 0..100, default 0
  hdEnhance?: boolean; // 1-tap HD Photo & Clear Fonts mode
  sharpness?: number; // 0..100, default 0
  textClarity?: number; // 0..100, default 0
}

export interface CapturedFontProfile {
  dominantFontStyle: string;
  primaryFontFamily: string;
  detectedCount: number;
}

export interface ReplacementLayer {
  id: string;
  name: string;
  type: LayerType;
  fieldKey?: FieldSlotKey;
  capturedFontLabel?: string;
  visible: boolean;
  locked: boolean;
  /** Normalized coordinates (0-100 percentage of base image width/height) */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number; // degrees (-180..180)
  flipX?: boolean;
  opacity: number;
  borderRadius: number;
  backgroundColor: string;
  backgroundColorEnd?: string;
  backgroundDirection?: 'solid' | 'vertical' | 'horizontal';
  /** Text properties */
  text: string;
  fontFamily: string;
  /** Font size expressed as percentage of image height (e.g. 3.2 = 3.2% of image height) */
  fontSizePercent: number;
  fontWeight: number;
  italic?: boolean;
  underline?: boolean;
  textTransform?: TextTransformMode;
  textShadow?: boolean;
  color: string;
  align: TextAlign;
  letterSpacing: number;
  lineHeight: number;
  paddingX: number;
  /** Image / Logo replacement properties */
  imageSrc: string;
  objectFit: ObjectFitMode;
  imgBrightness?: number; // 50..150
  imgContrast?: number; // 50..150
  imgSaturate?: number; // 0..200
  imgGrayscale?: number; // 0..100
  imgHdEnhance?: boolean;
  imgSharpness?: number; // 0..100
  /** QR code properties */
  qrValue: string;
  qrFgColor: string;
  qrBgColor: string;
  qrErrorLevel: QRErrorLevel;
  /** Border properties (all layers) */
  borderColor: string;
  borderWidth: number;
}

export interface BaseImageAsset {
  name: string;
  src: string;
  width: number;
  height: number;
}

export interface BatchItem {
  id: string;
  fileName: string;
  src: string;
  width: number;
  height: number;
  status: 'queued' | 'processing' | 'done' | 'error';
  errorMessage?: string;
  outputUrl?: string;
  outputBlob?: Blob;
  /** Per-image overrides keyed by layer id */
  overrides: Record<string, string>;
}

export interface ExportSettings {
  format: ExportFormat;
  quality: number;
  sizeMode: 'original' | 'reference';
  filenamePattern: string;
  hdScale?: ExportHdScale;
}

export type WorkspaceView = 'editor' | 'batch';
