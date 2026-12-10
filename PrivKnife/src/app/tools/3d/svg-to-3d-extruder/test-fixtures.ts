import { DEFAULT_SVG_TO_3D_OPTIONS, StarterSvgId, SvgTo3dOptions } from './types';

export interface StarterSvgPreset {
  id: StarterSvgId;
  i18nKey: string;
  recommendedMode: SvgTo3dOptions['mode'];
  svg: string;
}

export const STARTER_SVG_PRESETS: readonly StarterSvgPreset[] = [
  {
    id: 'maker_shield',
    i18nKey: 'presetMakerShield',
    recommendedMode: 'keychain',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <path fill="#DC2626" d="M60 8 L106 24 L106 64 C106 90 84 106 60 114 C36 106 14 90 14 64 L14 24 Z"/>
      <path fill="#F8FAFC" d="M60 22 L92 33 L92 62 C92 81 76 93 60 100 C44 93 28 81 28 62 L28 33 Z"/>
      <path fill="#2563EB" d="M40 61 L54 75 L82 47 L75 40 L54 61 L47 54 Z"/>
    </svg>`,
  },
  {
    id: 'coffee_emblem',
    i18nKey: 'presetCoffeeEmblem',
    recommendedMode: 'flush_inlay',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="50" fill="#78350F"/>
      <path fill="#FDE68A" d="M32 52 L80 52 L75 90 L37 90 Z"/>
      <path fill="#F59E0B" d="M79 56 C94 56 94 78 78 78 L78 71 C86 71 86 63 79 63 Z"/>
      <rect x="44" y="26" width="8" height="18" rx="4" fill="#F8FAFC"/>
      <rect x="60" y="22" width="8" height="22" rx="4" fill="#F8FAFC"/>
    </svg>`,
  },
  {
    id: 'mountain_badge',
    i18nKey: 'presetMountainBadge',
    recommendedMode: 'magnet_badge',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100">
      <circle cx="104" cy="28" r="14" fill="#F59E0B"/>
      <path fill="#0F766E" d="M12 88 L52 24 L82 72 L96 50 L128 88 Z"/>
      <path fill="#E2E8F0" d="M42 40 L52 24 L62 40 L55 37 L52 42 L48 37 Z"/>
    </svg>`,
  },
  {
    id: 'paw_charm',
    i18nKey: 'presetPawCharm',
    recommendedMode: 'keychain',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <circle cx="32" cy="44" r="12" fill="#EC4899"/>
      <circle cx="51" cy="28" r="12" fill="#EC4899"/>
      <circle cx="71" cy="28" r="12" fill="#EC4899"/>
      <circle cx="89" cy="44" r="12" fill="#EC4899"/>
      <path fill="#8B5CF6" d="M60 48 C40 48 28 66 32 82 C36 96 50 96 60 92 C70 96 84 96 88 82 C92 66 80 48 60 48 Z"/>
    </svg>`,
  },
];

export const ADVERSARIAL_XSS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(2)">
  <script>alert(1)</script>
  <foreignObject width="50" height="50"><div>evil</div></foreignObject>
  <image href="https://evil.test/x.png" width="40" height="40"/>
  <rect x="10" y="10" width="80" height="80" fill="#16A34A"/>
</svg>`;

export const TEXT_WARNING_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect x="10" y="10" width="80" height="80" fill="#2563EB"/>
  <text x="20" y="55" fill="#FFFFFF">HELLO</text>
</svg>`;

export const KEYCHAIN_VALID_OPTIONS: SvgTo3dOptions = {
  ...DEFAULT_SVG_TO_3D_OPTIONS,
  mode: 'keychain',
  targetWidthMm: 60,
  baseThicknessMm: 3.0,
};

export const FLUSH_INLAY_VALID_OPTIONS: SvgTo3dOptions = {
  ...DEFAULT_SVG_TO_3D_OPTIONS,
  mode: 'flush_inlay',
  backingShape: 'circle',
  targetWidthMm: 90,
  baseThicknessMm: 4.0,
  inlayDepthMm: 0.6,
};

export const MAGNET_INVALID_DEPTH_OPTIONS: SvgTo3dOptions = {
  ...DEFAULT_SVG_TO_3D_OPTIONS,
  mode: 'magnet_badge',
  mountType: 'magnet_single',
  magnetDiameterMm: 10,
  magnetThicknessMm: 3.0,
  baseThicknessMm: 2.5,
};
