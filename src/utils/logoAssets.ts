export interface FontOption {
  label: string;
  value: string;
  category: 'Sans' | 'Serif' | 'Mono' | 'Display';
}

export const CURATED_FONT_OPTIONS: FontOption[] = [
  { label: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans', category: 'Sans' },
  { label: 'DM Sans', value: 'DM Sans', category: 'Sans' },
  { label: 'Public Sans', value: 'Public Sans', category: 'Sans' },
  { label: 'Montserrat', value: 'Montserrat', category: 'Sans' },
  { label: 'Poppins', value: 'Poppins', category: 'Sans' },
  { label: 'JetBrains Mono', value: 'JetBrains Mono', category: 'Mono' },
  { label: 'Space Mono', value: 'Space Mono', category: 'Mono' },
  { label: 'Playfair Display', value: 'Playfair Display', category: 'Serif' },
  { label: 'Lora', value: 'Lora', category: 'Serif' },
  { label: 'Merriweather', value: 'Merriweather', category: 'Serif' },
  { label: 'Roboto Slab', value: 'Roboto Slab', category: 'Serif' },
  { label: 'Oswald', value: 'Oswald', category: 'Display' },
  { label: 'Bebas Neue', value: 'Bebas Neue', category: 'Display' },
];

export interface LogoPreset {
  id: string;
  name: string;
  dataUri: string;
}

const toSvgUri = (svg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const LOGO_PRESETS: LogoPreset[] = [
  {
    id: 'logo-shield',
    name: 'Crest Shield',
    dataUri: toSvgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M60 10L18 26v34c0 27 18 44 42 50 24-6 42-23 42-50V26L60 10z" fill="#1e293b"/>
        <path d="M60 22L28 34v25c0 20 13 33 32 38 19-5 32-18 32-38V34L60 22z" fill="#2563eb"/>
        <path d="M47 60l9 9 18-20" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`
    ),
  },
  {
    id: 'logo-seal',
    name: 'Verified Seal',
    dataUri: toSvgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="50" fill="none" stroke="#0f766e" stroke-width="6" stroke-dasharray="10 5"/>
        <circle cx="60" cy="60" r="39" fill="#f0fdfa" stroke="#0f766e" stroke-width="3"/>
        <text x="60" y="56" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#0f766e">VERIFIED</text>
        <text x="60" y="73" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#115e59">OFFICIAL</text>
      </svg>`
    ),
  },
  {
    id: 'logo-hex',
    name: 'Modern Mark',
    dataUri: toSvgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <polygon points="60,10 104,35 104,85 60,110 16,85 16,35" fill="#0f172a"/>
        <circle cx="60" cy="60" r="22" fill="none" stroke="#38bdf8" stroke-width="8"/>
        <circle cx="60" cy="60" r="8" fill="#ffffff"/>
      </svg>`
    ),
  },
  {
    id: 'logo-emblem',
    name: 'Sun Emblem',
    dataUri: toSvgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="26" fill="#d97706"/>
        <g stroke="#f59e0b" stroke-width="7" stroke-linecap="round">
          <line x1="60" y1="12" x2="60" y2="24"/>
          <line x1="60" y1="96" x2="60" y2="108"/>
          <line x1="12" y1="60" x2="24" y2="60"/>
          <line x1="96" y1="60" x2="108" y2="60"/>
          <line x1="26" y1="26" x2="35" y2="35"/>
          <line x1="85" y1="85" x2="94" y2="94"/>
          <line x1="94" y1="26" x2="85" y2="35"/>
          <line x1="35" y1="85" x2="26" y2="94"/>
        </g>
      </svg>`
    ),
  },
];
