import { BaseImageAsset, FieldSlotKey, ReplacementLayer } from '../types/editor';

export const DEFAULT_TEMPLATE_IMAGE_PATH = '/assets/aistudio/OIP__3__cc252306.jpeg';
export const RESIDENT_CARD_IMAGE_PATH = '/assets/aistudio/b61af9e28178086eafc3a94829011079_84648888.jpg';

export type CardTemplateId = 'tri_color' | 'resident_chip';

/** Clean inline SVG portrait placeholder encoded as data URI for the sample photo slot */
export const SAMPLE_PORTRAIT_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#e2e8f0"/>
        <stop offset="100%" stop-color="#cbd5e1"/>
      </linearGradient>
    </defs>
    <rect width="200" height="240" fill="url(#bg)"/>
    <circle cx="100" cy="86" r="36" fill="#64748b"/>
    <path d="M36 228c0-38 28-64 64-64s64 26 64 64z" fill="#475569"/>
  </svg>`
)}`;

export const DEFAULT_SAMPLE_ASSET: BaseImageAsset = {
  name: 'card-template-sample.jpeg',
  src: DEFAULT_TEMPLATE_IMAGE_PATH,
  width: 474,
  height: 326,
};

export const RESIDENT_CARD_ASSET: BaseImageAsset = {
  name: 'resident-chip-card.jpg',
  src: RESIDENT_CARD_IMAGE_PATH,
  width: 735,
  height: 409,
};

export const CARD_CLONE_TEMPLATES: Array<{
  id: CardTemplateId;
  label: string;
  asset: BaseImageAsset;
}> = [
  { id: 'tri_color', label: 'Tri-Color Card', asset: DEFAULT_SAMPLE_ASSET },
  { id: 'resident_chip', label: 'Resident Chip Card', asset: RESIDENT_CARD_ASSET },
];

/**
 * Pixel-measured coordinates & surface colors from OIP__3__cc252306.jpeg (474x326):
 * - Photo box:   x=24 (5.06%),  y=105 (32.21%), w=111 (23.42%), h=145 (44.48%), surround #fafafa
 * - Bar 1 Name:  x=156 (32.91%), y=118 (36.20%), w=175 (36.92%), h=15 (4.60%), surround #fbfbfb
 * - Bar 2 DOB:   x=156 (32.91%), y=148 (45.40%), w=134 (28.27%), h=16 (4.91%), surround #fcfcfc
 * - Bar 3 Addr:  x=156 (32.91%), y=182 (55.83%), w=116 (24.47%), h=15 (4.60%), surround #fafafa
 * - XXXX Number: x=157 (33.12%), y=236 (72.39%), w=160 (33.76%), h=13 (3.99%), surround #fafafa
 * - QR Code:     x=351 (74.05%), y=150 (46.01%), w=99 (20.89%),  h=99 (30.37%), surround #ffffff
 */
export function createSampleLayers(): ReplacementLayer[] {
  return [
    {
      id: 'layer-photo',
      name: 'Portrait Photo',
      type: 'image',
      fieldKey: 'photo',
      visible: true,
      locked: false,
      x: 4.95,
      y: 32.0,
      width: 23.65,
      height: 44.8,
      opacity: 1,
      borderRadius: 9,
      backgroundColor: '#fafafa',
      text: '',
      fontFamily: 'Plus Jakarta Sans',
      fontSizePercent: 4,
      fontWeight: 600,
      color: '#0f172a',
      align: 'left',
      letterSpacing: 0,
      lineHeight: 1.2,
      paddingX: 0,
      imageSrc: SAMPLE_PORTRAIT_DATA_URI,
      objectFit: 'cover',
      qrValue: '',
      qrFgColor: '#000000',
      qrBgColor: '#ffffff',
      qrErrorLevel: 'M',
      borderColor: 'transparent',
      borderWidth: 0,
    },
    {
      id: 'layer-name',
      name: 'Name',
      type: 'text',
      fieldKey: 'name',
      capturedFontLabel: 'Geometric Sans · 600',
      visible: true,
      locked: false,
      x: 32.5,
      y: 35.4,
      width: 38.2,
      height: 6.2,
      opacity: 1,
      borderRadius: 1,
      backgroundColor: '#fbfbfb',
      text: 'Aarav Sharma',
      fontFamily: 'Plus Jakarta Sans',
      fontSizePercent: 4.3,
      fontWeight: 600,
      color: '#0f172a',
      align: 'left',
      letterSpacing: 0,
      lineHeight: 1.12,
      paddingX: 0.4,
      imageSrc: '',
      objectFit: 'cover',
      qrValue: '',
      qrFgColor: '#000000',
      qrBgColor: '#ffffff',
      qrErrorLevel: 'M',
      borderColor: 'transparent',
      borderWidth: 0,
    },
    {
      id: 'layer-dob',
      name: 'Birth date',
      type: 'text',
      fieldKey: 'birth_date',
      capturedFontLabel: 'Humanist Sans · 500',
      visible: true,
      locked: false,
      x: 32.5,
      y: 44.6,
      width: 35.0,
      height: 6.4,
      opacity: 1,
      borderRadius: 1,
      backgroundColor: '#fbfbfb',
      text: 'DOB: 14/08/1994',
      fontFamily: 'DM Sans',
      fontSizePercent: 3.9,
      fontWeight: 500,
      color: '#1e293b',
      align: 'left',
      letterSpacing: 0,
      lineHeight: 1.12,
      paddingX: 0.4,
      imageSrc: '',
      objectFit: 'cover',
      qrValue: '',
      qrFgColor: '#000000',
      qrBgColor: '#ffffff',
      qrErrorLevel: 'M',
      borderColor: 'transparent',
      borderWidth: 0,
    },
    {
      id: 'layer-address',
      name: 'Address',
      type: 'text',
      fieldKey: 'address',
      capturedFontLabel: 'Humanist Sans · 500',
      visible: true,
      locked: false,
      x: 32.5,
      y: 55.0,
      width: 38.2,
      height: 7.4,
      opacity: 1,
      borderRadius: 1,
      backgroundColor: '#fafafa',
      text: '42 MG Road, Bengaluru',
      fontFamily: 'DM Sans',
      fontSizePercent: 3.6,
      fontWeight: 500,
      color: '#334155',
      align: 'left',
      letterSpacing: 0,
      lineHeight: 1.15,
      paddingX: 0.4,
      imageSrc: '',
      objectFit: 'cover',
      qrValue: '',
      qrFgColor: '#000000',
      qrBgColor: '#ffffff',
      qrErrorLevel: 'M',
      borderColor: 'transparent',
      borderWidth: 0,
    },
    {
      id: 'layer-id',
      name: 'Number',
      type: 'text',
      fieldKey: 'number',
      capturedFontLabel: 'Monospace Tabular · 600',
      visible: true,
      locked: false,
      x: 32.6,
      y: 71.2,
      width: 36.2,
      height: 6.2,
      opacity: 1,
      borderRadius: 1,
      backgroundColor: '#fafafa',
      text: '0000 1234 5678',
      fontFamily: 'JetBrains Mono',
      fontSizePercent: 4.3,
      fontWeight: 600,
      color: '#0f172a',
      align: 'left',
      letterSpacing: 2,
      lineHeight: 1.12,
      paddingX: 0.4,
      imageSrc: '',
      objectFit: 'cover',
      qrValue: '',
      qrFgColor: '#000000',
      qrBgColor: '#ffffff',
      qrErrorLevel: 'M',
      borderColor: 'transparent',
      borderWidth: 0,
    },
    {
      id: 'layer-qr',
      name: 'QR Code Slot',
      type: 'qrcode',
      fieldKey: 'qrcode',
      visible: true,
      locked: false,
      x: 73.6,
      y: 45.5,
      width: 21.8,
      height: 31.4,
      opacity: 1,
      borderRadius: 1,
      backgroundColor: '#ffffff',
      text: '',
      fontFamily: 'DM Sans',
      fontSizePercent: 3.5,
      fontWeight: 500,
      color: '#000000',
      align: 'center',
      letterSpacing: 0,
      lineHeight: 1.1,
      paddingX: 0,
      imageSrc: '',
      objectFit: 'contain',
      qrValue: 'SAMPLE-CARD-{{row}}',
      qrFgColor: '#0f172a',
      qrBgColor: '#ffffff',
      qrErrorLevel: 'M',
      borderColor: 'transparent',
      borderWidth: 0,
    },
  ];
}

/**
 * Pixel-measured coordinates for Resident Chip Card (b61af9e28178086eafc3a94829011079_84648888.jpg, 735x409):
 * - Photo frame:         x=431..480 (58.8%), y=204..261 (50.1%), w=6.4%, h=13.45%
 * - Top Date of Expiry:  x=286..336 (38.9%), y=215..222 (52.4%), w=6.9%, h=2.1%
 * - Card Number:         x=375..428 (51.0%), y=215..222 (52.4%), w=7.4%, h=2.1%
 * - Name:                x=329..428 (44.8%), y=233.5..241 (57.1%), w=13.4%, h=2.2%
 * - Date of Birth:       x=347..428 (47.2%), y=243.5..251 (59.5%), w=11.0%, h=2.2%
 * - Sex:                 x=324..428 (44.1%), y=253.5..261 (62.0%), w=14.0%, h=2.2%
 * - Date of Expiry:      x=351..428 (47.8%), y=263.5..271 (64.4%), w=10.4%, h=2.2%
 * - Height:              x=331..428 (45.0%), y=274..281 (67.0%), w=13.2%, h=2.2%
 * - Eye Colour:          x=343..428 (46.7%), y=284..291 (69.4%), w=11.5%, h=2.2%
 * - Distinguishing Mark: x=366..428 (49.8%), y=294..301 (71.9%), w=8.4%, h=2.2%
 * - Issuing Authority:   x=250..335 (34.0%), y=309..319 (75.5%), w=11.5%, h=2.5%
 * - Holder Signature:    x=419..488 (57.0%), y=306..318 (74.8%), w=9.5%, h=3.0%
 */
export function createResidentCardLayers(): ReplacementLayer[] {
  const makeTextSlot = (
    id: string,
    name: string,
    fieldKey: FieldSlotKey,
    text: string,
    x: number,
    y: number,
    width: number,
    height: number,
    fontSizePercent = 1.45,
    fontFamily = 'Plus Jakarta Sans',
    fontWeight = 600,
    italic = false
  ): ReplacementLayer => ({
    id,
    name,
    type: 'text',
    fieldKey,
    capturedFontLabel: `${fontFamily} · ${fontWeight}`,
    visible: true,
    locked: false,
    x,
    y,
    width,
    height,
    opacity: 1,
    borderRadius: 0,
    backgroundColor: 'transparent',
    text,
    fontFamily,
    fontSizePercent,
    fontWeight,
    italic,
    color: '#0f172a',
    align: 'left',
    letterSpacing: 0,
    lineHeight: 1.1,
    paddingX: 0.15,
    imageSrc: '',
    objectFit: 'cover',
    qrValue: '',
    qrFgColor: '#000000',
    qrBgColor: '#ffffff',
    qrErrorLevel: 'M',
    borderColor: 'transparent',
    borderWidth: 0,
  });

  return [
    {
      id: 'res-photo',
      name: 'Portrait Photo',
      type: 'image',
      fieldKey: 'photo',
      visible: true,
      locked: false,
      x: 58.8,
      y: 50.1,
      width: 6.4,
      height: 13.45,
      opacity: 1,
      borderRadius: 0,
      backgroundColor: '#e1d6b8',
      text: '',
      fontFamily: 'Plus Jakarta Sans',
      fontSizePercent: 1.5,
      fontWeight: 600,
      color: '#0f172a',
      align: 'left',
      letterSpacing: 0,
      lineHeight: 1.1,
      paddingX: 0,
      imageSrc: SAMPLE_PORTRAIT_DATA_URI,
      objectFit: 'cover',
      qrValue: '',
      qrFgColor: '#000000',
      qrBgColor: '#ffffff',
      qrErrorLevel: 'M',
      borderColor: 'transparent',
      borderWidth: 0,
    },
    makeTextSlot('res-card-no', 'Card Number', 'card_number', '7428 9012 3456', 51.0, 52.3, 7.4, 2.1, 1.4, 'JetBrains Mono', 600),
    makeTextSlot('res-top-expiry', 'Header Expiry', 'header_expiry', '14/08/2034', 38.9, 52.3, 6.9, 2.1, 1.35, 'DM Sans', 600),
    makeTextSlot('res-name', 'Name', 'name', 'Aarav Sharma', 44.8, 57.1, 13.4, 2.2, 1.5, 'Plus Jakarta Sans', 600),
    makeTextSlot('res-dob', 'Date of Birth', 'birth_date', '14/08/1994', 47.2, 59.5, 11.0, 2.2, 1.4, 'DM Sans', 500),
    makeTextSlot('res-sex', 'Sex', 'sex', 'Male', 44.1, 62.0, 14.0, 2.2, 1.4, 'DM Sans', 500),
    makeTextSlot('res-expiry', 'Date of Expiry', 'expiry_date', '14/08/2034', 47.8, 64.4, 10.4, 2.2, 1.4, 'DM Sans', 500),
    makeTextSlot('res-height', 'Height', 'height', '175 cm', 45.0, 67.0, 13.2, 2.2, 1.4, 'DM Sans', 500),
    makeTextSlot('res-eye', 'Eye Colour', 'eye_color', 'Brown', 46.7, 69.4, 11.5, 2.2, 1.4, 'DM Sans', 500),
    makeTextSlot('res-mark', 'Distinguishing Mark', 'distinguishing_mark', 'None', 49.8, 71.9, 8.4, 2.2, 1.35, 'DM Sans', 500),
    makeTextSlot('res-authority', 'Issuing Authority', 'authority', 'UIDAI Office', 34.0, 75.5, 11.5, 2.5, 1.35, 'Plus Jakarta Sans', 600),
    makeTextSlot('res-signature-text', 'Holder Signature', 'signature', 'Aarav S.', 57.0, 74.8, 9.5, 3.0, 1.65, 'Playfair Display', 600, true),
  ];
}

export function createQuickFieldLayer(
  fieldKey: FieldSlotKey,
  label: string,
  initialText: string,
  capturedFontFamily = 'Plus Jakarta Sans',
  slotIndex = 0
): ReplacementLayer {
  const presetsBySlot: Record<string, { x: number; y: number; width: number; height: number; bg: string }> = {
    name: { x: 32.5, y: 35.4, width: 38.2, height: 6.2, bg: '#fbfbfb' },
    birth_date: { x: 32.5, y: 44.6, width: 35.0, height: 6.4, bg: '#fbfbfb' },
    address: { x: 32.5, y: 55.0, width: 38.2, height: 7.4, bg: '#fafafa' },
    number: { x: 32.6, y: 71.2, width: 36.2, height: 6.2, bg: '#fafafa' },
  };

  const coords = presetsBySlot[fieldKey] ?? {
    x: 32.5,
    y: 22 + slotIndex * 11,
    width: 38,
    height: 6.5,
    bg: '#fafafa',
  };

  return {
    id: `layer-${fieldKey}-${Date.now()}`,
    name: label,
    type: 'text',
    fieldKey,
    capturedFontLabel: `${capturedFontFamily} · Captured`,
    visible: true,
    locked: false,
    x: coords.x,
    y: coords.y,
    width: coords.width,
    height: coords.height,
    opacity: 1,
    borderRadius: 1,
    backgroundColor: coords.bg,
    text: initialText,
    fontFamily: fieldKey === 'number' ? 'JetBrains Mono' : capturedFontFamily,
    fontSizePercent: 4.1,
    fontWeight: fieldKey === 'name' || fieldKey === 'number' ? 600 : 500,
    color: '#0f172a',
    align: 'left',
    letterSpacing: fieldKey === 'number' ? 2 : 0,
    lineHeight: 1.15,
    paddingX: 0.4,
    imageSrc: '',
    objectFit: 'cover',
    qrValue: '',
    qrFgColor: '#000000',
    qrBgColor: '#ffffff',
    qrErrorLevel: 'M',
    borderColor: 'transparent',
    borderWidth: 0,
  };
}

export function createBlankLayer(type: ReplacementLayer['type'], index: number): ReplacementLayer {
  // Position new layers neatly below/offset without clobbering top-left photo/name
  const offset = ((index - 1) % 4) * 3;
  return {
    id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name:
      type === 'text'
        ? `Text Field ${index}`
        : type === 'image'
          ? `Image Slot ${index}`
          : type === 'qrcode'
            ? `QR Code ${index}`
            : `Cover Patch ${index}`,
    type,
    fieldKey: type === 'image' ? 'photo' : type === 'qrcode' ? 'qrcode' : 'other',
    visible: true,
    locked: false,
    x: type === 'qrcode' ? 73.6 : type === 'image' ? 4.95 : 32.5 + offset,
    y: type === 'qrcode' ? 45.5 : type === 'image' ? 32.0 : 20 + offset * 2,
    width: type === 'qrcode' ? 21.8 : type === 'image' ? 23.65 : 36,
    height: type === 'qrcode' ? 31.4 : type === 'image' ? 44.8 : 7,
    opacity: 1,
    borderRadius: type === 'image' ? 9 : 1,
    backgroundColor: type === 'image' ? '#fafafa' : '#ffffff',
    text: type === 'text' ? 'New Text' : '',
    fontFamily: 'Plus Jakarta Sans',
    fontSizePercent: 4.1,
    fontWeight: 600,
    color: '#0f172a',
    align: 'left',
    letterSpacing: 0,
    lineHeight: 1.15,
    paddingX: 0.4,
    imageSrc: type === 'image' ? SAMPLE_PORTRAIT_DATA_URI : '',
    objectFit: 'cover',
    qrValue: type === 'qrcode' ? 'SAMPLE-{{row}}' : '',
    qrFgColor: '#0f172a',
    qrBgColor: '#ffffff',
    qrErrorLevel: 'M',
    borderColor: 'transparent',
    borderWidth: 0,
  };
}
