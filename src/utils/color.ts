export interface ThemeColorPreset {
  id: string;
  name: string;
  hex: string;
}

export const THEME_COLOR_PRESETS: ThemeColorPreset[] = [
  { id: 'wechat-green', name: '微信绿', hex: '#07C160' },
  { id: 'business-blue', name: '商务深蓝', hex: '#2B5B84' },
  { id: 'minimal-charcoal', name: '极简炭黑', hex: '#333333' },
  { id: 'warm-apricot', name: '暖杏橙', hex: '#D97736' },
  { id: 'morandi-slate', name: '莫兰迪蓝灰', hex: '#5C768D' },
  { id: 'vintage-wine', name: '复古酒红', hex: '#9B3B48' },
  { id: 'sage-green', name: '鼠尾草绿', hex: '#5B8A72' },
  { id: 'iris-purple', name: '鸢尾紫', hex: '#6D5B97' },
];

export const DEFAULT_PRIMARY_COLOR = '#07C160';

const HEX_SHORT_RE = /^#([0-9a-fA-F]{3})$/;
const HEX_FULL_RE = /^#([0-9a-fA-F]{6})$/;
const RGB_RE = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i;
const RGBA_RE =
  /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0|1|0?\.\d+)\s*\)$/i;

export function isValidCssColor(value: string): boolean {
  const trimmed = value.trim();
  if (HEX_SHORT_RE.test(trimmed) || HEX_FULL_RE.test(trimmed)) return true;
  const rgbMatch = trimmed.match(RGB_RE);
  if (rgbMatch) {
    return [rgbMatch[1], rgbMatch[2], rgbMatch[3]].every(
      (n) => Number(n) >= 0 && Number(n) <= 255,
    );
  }
  const rgbaMatch = trimmed.match(RGBA_RE);
  if (rgbaMatch) {
    return [rgbaMatch[1], rgbaMatch[2], rgbaMatch[3]].every(
      (n) => Number(n) >= 0 && Number(n) <= 255,
    );
  }
  return false;
}

export function normalizeHex(color: string, fallback = DEFAULT_PRIMARY_COLOR): string {
  const trimmed = color.trim();
  const shortMatch = trimmed.match(HEX_SHORT_RE);
  if (shortMatch && shortMatch[1]) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (HEX_FULL_RE.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  const rgbMatch = trimmed.match(RGB_RE);
  if (rgbMatch) {
    const r = Math.min(255, Math.max(0, Number(rgbMatch[1])));
    const g = Math.min(255, Math.max(0, Number(rgbMatch[2])));
    const b = Math.min(255, Math.max(0, Number(rgbMatch[3])));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
  }
  return fallback.toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHex(hex);
  const intVal = parseInt(normalized.slice(1), 16);
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

/**
 * Blend a hex color with white by ratio (0 = original color, 1 = pure white).
 * Produces solid light tint colors that degrade predictably in WeChat Dark Mode.
 */
export function tintHex(hex: string, whiteRatio: number): string {
  const { r, g, b } = hexToRgb(hex);
  const t = Math.max(0, Math.min(1, whiteRatio));
  const nr = Math.round(r + (255 - r) * t);
  const ng = Math.round(g + (255 - g) * t);
  const nb = Math.round(b + (255 - b) * t);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`.toUpperCase();
}

/**
 * Darken a hex color by ratio (0 = original, 1 = black).
 */
export function shadeHex(hex: string, blackRatio: number): string {
  const { r, g, b } = hexToRgb(hex);
  const t = Math.max(0, Math.min(1, blackRatio));
  const nr = Math.round(r * (1 - t));
  const ng = Math.round(g * (1 - t));
  const nb = Math.round(b * (1 - t));
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`.toUpperCase();
}

/**
 * Compute Euclidean RGB distance between two colors (0..441.67).
 */
export function colorDistance(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

export function borderRadiusToPx(radius?: 'none' | 'sm' | 'md' | 'lg'): string {
  switch (radius) {
    case 'none':
      return '0px';
    case 'sm':
      return '4px';
    case 'lg':
      return '12px';
    case 'md':
    default:
      return '8px';
  }
}
