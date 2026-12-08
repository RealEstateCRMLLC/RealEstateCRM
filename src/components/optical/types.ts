export type OpticalThemeMode = 'light' | 'dark' | 'system' | 'oled' | 'solar' | 'cyber';

export type OpticalDockPosition = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';

export type OpticalTab = 'quick' | 'theme' | 'prescription' | 'spectrum' | 'glass';

export type ColorVisionAssist = 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia' | 'monochrome';

export interface SpectrumBand {
  wavelength: number; // in nanometers, 0 = neutral, -1 = dynamic prism
  name: string;
  colorHex: string;
  glowColor: string;
  description: string;
  tag: string;
  filterStyle?: {
    tint: string;
    blendMode: string;
  };
}

export interface OpticalThemeState {
  themeMode: OpticalThemeMode;
  prescriptionStrength: number; // -8.00 to +6.00 Diopters (0.25 steps)
  astigmatismCylinder: number; // 0.00 to -4.00 Diopters
  acuitySharpness: boolean;
  transparency: number; // 0% to 100%
  backdropBlur: number; // 0px to 30px
  glassRefraction: boolean;
  spectrumWavelength: number; // nanometers (532 = Lumbros Center, -1 = dynamic prism, 0 = plano)
  spectrumIntensity: number; // 0% to 100%
  colorVisionAssist: ColorVisionAssist;
  isCollapsed: boolean;
  dockPosition: OpticalDockPosition;
  activeTab: OpticalTab;
  soundEnabled: boolean;
}

export const LUMBROS_SPECTRUM_BANDS: SpectrumBand[] = [
  {
    wavelength: 532,
    name: '532nm Emerald Center (Lumbros Peak)',
    colorHex: '#10b981',
    glowColor: 'rgba(16, 185, 129, 0.45)',
    description: 'Optimal human photopic eye sensitivity. Relaxes ciliary muscle tension and enhances text contrast.',
    tag: 'Lumbros Signature',
    filterStyle: {
      tint: 'rgba(16, 185, 129, 0.12)',
      blendMode: 'color',
    },
  },
  {
    wavelength: 450,
    name: '450nm Deep Royal',
    colorHex: '#3b82f6',
    glowColor: 'rgba(59, 130, 246, 0.45)',
    description: 'High-focus daylight spectrum. Promotes cognitive alertness and sharpness during complex workflows.',
    tag: 'Focus Boost',
    filterStyle: {
      tint: 'rgba(59, 130, 246, 0.10)',
      blendMode: 'color',
    },
  },
  {
    wavelength: 480,
    name: '480nm Cyan Sky',
    colorHex: '#06b6d4',
    glowColor: 'rgba(6, 182, 212, 0.45)',
    description: 'Crisp atmospheric contrast. Balances daylight clarity with reduced glare.',
    tag: 'Daylight Sky',
    filterStyle: {
      tint: 'rgba(6, 182, 212, 0.10)',
      blendMode: 'color',
    },
  },
  {
    wavelength: 505,
    name: '505nm Mint Aurora',
    colorHex: '#14b8a6',
    glowColor: 'rgba(20, 184, 166, 0.45)',
    description: 'Cool organic green-blue band. Gentle contrast ideal for long multi-hour CRM sessions.',
    tag: 'Calm Acuity',
    filterStyle: {
      tint: 'rgba(20, 184, 166, 0.10)',
      blendMode: 'color',
    },
  },
  {
    wavelength: 555,
    name: '555nm Photopic Peak',
    colorHex: '#84cc16',
    glowColor: 'rgba(132, 204, 22, 0.45)',
    description: 'Maximal standard human eye luminous efficiency V(λ) = 1.0. Brightest perceptual output.',
    tag: 'Max Luminance',
    filterStyle: {
      tint: 'rgba(132, 204, 22, 0.11)',
      blendMode: 'color',
    },
  },
  {
    wavelength: 580,
    name: '580nm Solar Amber',
    colorHex: '#eab308',
    glowColor: 'rgba(234, 179, 8, 0.45)',
    description: 'Gold-amber filter. Cuts harsh white glare and enhances boundary discernment.',
    tag: 'Anti-Glare Gold',
    filterStyle: {
      tint: 'rgba(234, 179, 8, 0.12)',
      blendMode: 'soft-light',
    },
  },
  {
    wavelength: 595,
    name: '595nm Sunset Shield',
    colorHex: '#f97316',
    glowColor: 'rgba(249, 115, 22, 0.45)',
    description: 'Circadian blue-light attenuation (3200K optical warmth). Ideal for late night deal closings.',
    tag: 'Melatonin Guard',
    filterStyle: {
      tint: 'rgba(249, 115, 22, 0.15)',
      blendMode: 'soft-light',
    },
  },
  {
    wavelength: 630,
    name: '630nm Ruby Night',
    colorHex: '#ef4444',
    glowColor: 'rgba(239, 68, 68, 0.45)',
    description: 'Scotopic rod-cell protective red band. Preserves dark adaptation in dim environments.',
    tag: 'Night Vision',
    filterStyle: {
      tint: 'rgba(239, 68, 68, 0.14)',
      blendMode: 'soft-light',
    },
  },
  {
    wavelength: 410,
    name: '410nm Violet Blacklight',
    colorHex: '#8b5cf6',
    glowColor: 'rgba(139, 92, 246, 0.45)',
    description: 'Deep ultraviolet boundary accent. Futuristic high-contrast aesthetic.',
    tag: 'Cyber Violet',
    filterStyle: {
      tint: 'rgba(139, 92, 246, 0.12)',
      blendMode: 'color',
    },
  },
  {
    wavelength: 700,
    name: '700nm Near-Infrared Obsidian',
    colorHex: '#64748b',
    glowColor: 'rgba(100, 116, 139, 0.45)',
    description: 'Deep mono boundary filter. Extreme contrast with zero color distraction.',
    tag: 'Stealth Mono',
    filterStyle: {
      tint: 'rgba(30, 41, 59, 0.18)',
      blendMode: 'multiply',
    },
  },
  {
    wavelength: -1,
    name: 'Prism Dynamic Cycle',
    colorHex: '#ec4899',
    glowColor: 'rgba(236, 72, 153, 0.45)',
    description: 'Dynamic rotating optical prism. Shifts smoothly across the full electromagnetic spectrum.',
    tag: 'Full Spectrum',
    filterStyle: {
      tint: 'rgba(236, 72, 153, 0.10)',
      blendMode: 'color',
    },
  },
  {
    wavelength: 0,
    name: 'Plano Neutral (Natural)',
    colorHex: '#cbd5e1',
    glowColor: 'rgba(203, 213, 225, 0.3)',
    description: 'Unfiltered optical transparency. Standard true-to-life baseline reproduction.',
    tag: 'Plano Baseline',
    filterStyle: {
      tint: 'transparent',
      blendMode: 'normal',
    },
  },
];

export interface OpticalPreset {
  id: string;
  name: string;
  icon: string;
  description: string;
  settings: Partial<OpticalThemeState>;
}

export const OPTICAL_PRESETS: OpticalPreset[] = [
  {
    id: 'lumbros-532',
    name: 'Lumbros 532nm Vault',
    icon: '💎',
    description: 'Signature 532nm Emerald photopic center, frosted glass, relaxed ciliary reading tone.',
    settings: {
      themeMode: 'cyber',
      spectrumWavelength: 532,
      spectrumIntensity: 45,
      transparency: 55,
      backdropBlur: 14,
      prescriptionStrength: 0.5,
      acuitySharpness: true,
      glassRefraction: true,
    },
  },
  {
    id: 'late-night-closer',
    name: 'Late-Night Deal Closer',
    icon: '🌙',
    description: '595nm Sunset blue-light shield, warm amber glow, +1.25D reader boost for tired eyes.',
    settings: {
      themeMode: 'dark',
      spectrumWavelength: 595,
      spectrumIntensity: 55,
      transparency: 30,
      backdropBlur: 10,
      prescriptionStrength: 1.25,
      acuitySharpness: true,
      glassRefraction: false,
    },
  },
  {
    id: 'daylight-field',
    name: 'Daylight Field Agent',
    icon: '☀️',
    description: 'High-contrast solar white, 555nm photopic peak, zero reflection for bright sunshine.',
    settings: {
      themeMode: 'solar',
      spectrumWavelength: 555,
      spectrumIntensity: 25,
      transparency: 5,
      backdropBlur: 4,
      prescriptionStrength: 0.0,
      acuitySharpness: true,
      glassRefraction: false,
    },
  },
  {
    id: 'oled-stealth',
    name: 'OLED Stealth Matrix',
    icon: '🕶️',
    description: 'Infinite true black #000000, 700nm infrared monochrome, ultra-sharp subpixel edges.',
    settings: {
      themeMode: 'oled',
      spectrumWavelength: 700,
      spectrumIntensity: 50,
      transparency: 40,
      backdropBlur: 16,
      prescriptionStrength: -0.5,
      acuitySharpness: true,
      glassRefraction: true,
    },
  },
  {
    id: 'office-reader-plus2',
    name: 'Reading Glasses (+2.00 D)',
    icon: '👓',
    description: 'Optometric +2.00 D magnification with loosened character tracking and edge acuity.',
    settings: {
      themeMode: 'system',
      spectrumWavelength: 532,
      spectrumIntensity: 25,
      transparency: 15,
      backdropBlur: 8,
      prescriptionStrength: 2.0,
      acuitySharpness: true,
      glassRefraction: false,
    },
  },
  {
    id: 'plano-reset',
    name: 'Standard 20/20 Reset',
    icon: '⚖️',
    description: 'Standard 20/20 vision plano baseline with standard UI opacity and neutral spectrum.',
    settings: {
      themeMode: 'system',
      spectrumWavelength: 0,
      spectrumIntensity: 0,
      transparency: 0,
      backdropBlur: 0,
      prescriptionStrength: 0.0,
      astigmatismCylinder: 0.0,
      acuitySharpness: false,
      glassRefraction: false,
      colorVisionAssist: 'none',
    },
  },
];

export const DEFAULT_OPTICAL_STATE: OpticalThemeState = {
  themeMode: 'system',
  prescriptionStrength: 0.0,
  astigmatismCylinder: 0.0,
  acuitySharpness: false,
  transparency: 25,
  backdropBlur: 10,
  glassRefraction: true,
  spectrumWavelength: 532,
  spectrumIntensity: 35,
  colorVisionAssist: 'none',
  isCollapsed: true,
  dockPosition: 'bottom-left',
  activeTab: 'quick',
  soundEnabled: true,
};
