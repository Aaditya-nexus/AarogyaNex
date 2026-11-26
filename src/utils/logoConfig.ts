export type AarogyaNexLogoSize = 'sm' | 'md' | 'lg' | 'hero';

export interface LogoSizeSpec {
  size: AarogyaNexLogoSize;
  width: number;
  height: number;
  isWideShowcase: boolean;
  showOrbitRing: boolean;
  showOuterHalo: boolean;
}

/**
 * Local asset path for the user's official AarogyaNex shield & wordmark logo (1599x1066, 3:2).
 */
export const AAROGYANEX_LOGO_ASSET_PATH =
  '/assets/aistudio/WhatsApp_Image_2026-11-24_at_4.54.35_PM_5b36ef0f.jpeg';

/**
 * Official brand wordmark rendered cleanly beneath the hero shield on the login page (with "A" after "Y").
 */
export const AAROGYANEX_LOGO_WORDMARK = 'AAROGYANEX';

export const AAROGYANEX_LOGO_VIEWBOX = '0 0 120 120';

/**
 * Precision ECG heartbeat waveform aligned across the shield's horizontal laser pulse.
 */
export const AAROGYANEX_ECG_PATH =
  'M 6 20 L 34 20 L 40 13 L 45 28 L 52 5 L 59 31 L 64 15 L 69 20 L 76 20 L 81 10 L 86 29 L 91 17 L 95 20 L 114 20';

export const LOGO_SIZE_SPECS: Record<AarogyaNexLogoSize, LogoSizeSpec> = {
  sm: {
    size: 'sm',
    width: 40,
    height: 40,
    isWideShowcase: false,
    showOrbitRing: true,
    showOuterHalo: false
  },
  md: {
    size: 'md',
    width: 46,
    height: 46,
    isWideShowcase: false,
    showOrbitRing: true,
    showOuterHalo: true
  },
  lg: {
    size: 'lg',
    width: 56,
    height: 56,
    isWideShowcase: false,
    showOrbitRing: true,
    showOuterHalo: true
  },
  hero: {
    size: 'hero',
    width: 246,
    height: 164,
    isWideShowcase: true,
    showOrbitRing: false,
    showOuterHalo: true
  }
};

export function getLogoSizeSpec(size: AarogyaNexLogoSize = 'md'): LogoSizeSpec {
  return LOGO_SIZE_SPECS[size] || LOGO_SIZE_SPECS.md;
}
