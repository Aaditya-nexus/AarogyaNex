export type ActiveLocationMode = 'unset' | 'live-gps' | 'network-ip' | 'custom';

export interface ActiveUserLocation {
  mode: ActiveLocationMode;
  lat: number | null;
  lng: number | null;
  label: string;
  address: string;
  accuracyMeters?: number;
  updatedAt?: string;
}

export const INITIAL_USER_LOCATION: ActiveUserLocation = {
  mode: 'unset',
  lat: null,
  lng: null,
  label: 'Location Not Set',
  address: ''
};

export function createLiveGpsLocation(params: {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  label?: string;
  address?: string;
  timestampIso?: string;
}): ActiveUserLocation {
  const accuracy =
    params.accuracyMeters !== undefined && Number.isFinite(params.accuracyMeters)
      ? Math.max(1, Math.round(params.accuracyMeters))
      : undefined;

  const cleanLabel = params.label?.trim() || 'Live GPS Location';
  const cleanAddress =
    params.address?.trim() ||
    (accuracy ? `Real-time GPS (±${accuracy}m)` : 'Real-time GPS Active');

  return {
    mode: 'live-gps',
    lat: Number(params.lat),
    lng: Number(params.lng),
    label: cleanLabel,
    address: cleanAddress,
    accuracyMeters: accuracy,
    updatedAt: params.timestampIso || new Date().toISOString()
  };
}

export function createNetworkIpLocation(params: {
  lat: number;
  lng: number;
  label?: string;
  address?: string;
  accuracyMeters?: number;
  timestampIso?: string;
}): ActiveUserLocation {
  const accuracy =
    params.accuracyMeters !== undefined && Number.isFinite(params.accuracyMeters)
      ? Math.max(100, Math.round(params.accuracyMeters))
      : 3500;

  const cleanLabel = params.label?.trim() || 'Detected Area (Network)';
  const cleanAddress =
    params.address?.trim() || `${Number(params.lat).toFixed(4)}, ${Number(params.lng).toFixed(4)} (Approximate Network Location)`;

  return {
    mode: 'network-ip',
    lat: Number(params.lat),
    lng: Number(params.lng),
    label: cleanLabel,
    address: cleanAddress,
    accuracyMeters: accuracy,
    updatedAt: params.timestampIso || new Date().toISOString()
  };
}

export function createCustomLocation(params: {
  lat: number;
  lng: number;
  label: string;
  address?: string;
  timestampIso?: string;
}): ActiveUserLocation {
  const cleanLabel = params.label.trim() || 'Custom Location';
  return {
    mode: 'custom',
    lat: Number(params.lat),
    lng: Number(params.lng),
    label: cleanLabel,
    address:
      params.address?.trim() || `${Number(params.lat).toFixed(5)}, ${Number(params.lng).toFixed(5)}`,
    updatedAt: params.timestampIso || new Date().toISOString()
  };
}

export function revokeLocationAccess(): ActiveUserLocation {
  return { ...INITIAL_USER_LOCATION };
}

export interface GeolocationErrorDiagnosis {
  isPermissionPolicyBlocked: boolean;
  isPermissionDenied: boolean;
  shouldRetryLowAccuracy: boolean;
  userMessage: string;
  helpTip: string;
}

/**
 * Classifies browser GeolocationPositionError across Chrome, Edge, Safari, Firefox,
 * and embedded iframe contexts to drive automatic fallback and clear user guidance.
 */
export function classifyGeolocationError(err: {
  code?: number;
  message?: string;
}): GeolocationErrorDiagnosis {
  const code = Number(err?.code ?? 0);
  const rawMsg = String(err?.message || '').trim();
  const lower = rawMsg.toLowerCase();

  const isPolicy =
    lower.includes('permissions policy') ||
    lower.includes('feature policy') ||
    lower.includes('disabled in this document');

  if (isPolicy) {
    return {
      isPermissionPolicyBlocked: true,
      isPermissionDenied: true,
      shouldRetryLowAccuracy: false,
      userMessage: 'Browser embedded frame restricted direct GPS access.',
      helpTip:
        'Using automatic network location detection instead, or open the app in a direct browser tab / reload to allow exact GPS.'
    };
  }

  if (code === 1 || lower.includes('denied') || lower.includes('permission')) {
    return {
      isPermissionPolicyBlocked: false,
      isPermissionDenied: true,
      shouldRetryLowAccuracy: false,
      userMessage: 'Location permission is currently blocked in your browser settings.',
      helpTip:
        'To enable exact GPS: click the Lock / Site Settings icon in your browser address bar, set Location to "Allow", and click "Allow Real-Time GPS Access" again.'
    };
  }

  if (code === 2 || code === 3 || lower.includes('timeout') || lower.includes('unavailable')) {
    return {
      isPermissionPolicyBlocked: false,
      isPermissionDenied: false,
      shouldRetryLowAccuracy: true,
      userMessage: 'High-accuracy GPS signal timed out or is unavailable indoors.',
      helpTip: 'Automatically switching to Wi-Fi / network location detection.'
    };
  }

  return {
    isPermissionPolicyBlocked: false,
    isPermissionDenied: false,
    shouldRetryLowAccuracy: true,
    userMessage: rawMsg ? `Unable to lock GPS signal (${rawMsg}).` : 'Unable to lock browser GPS signal.',
    helpTip: 'You can use automatic network detection or search your place name below.'
  };
}

export function parseStoredUserLocation(raw: string | null): ActiveUserLocation {
  if (!raw) return { ...INITIAL_USER_LOCATION };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...INITIAL_USER_LOCATION };
    if (parsed.mode !== 'live-gps' && parsed.mode !== 'network-ip' && parsed.mode !== 'custom') {
      return { ...INITIAL_USER_LOCATION };
    }
    const lat = Number(parsed.lat);
    const lng = Number(parsed.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return { ...INITIAL_USER_LOCATION };
    }
    return {
      mode: parsed.mode,
      lat,
      lng,
      label: typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label.trim() : 'Active Location',
      address: typeof parsed.address === 'string' ? parsed.address : '',
      accuracyMeters:
        typeof parsed.accuracyMeters === 'number' && Number.isFinite(parsed.accuracyMeters)
          ? parsed.accuracyMeters
          : undefined,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined
    };
  } catch {
    return { ...INITIAL_USER_LOCATION };
  }
}

export function formatShortLocationBadge(loc: ActiveUserLocation): string {
  if (loc.mode === 'unset' || loc.lat === null || loc.lng === null) {
    return 'Enable Location';
  }
  if (loc.mode === 'live-gps') {
    if (loc.label && loc.label !== 'Live GPS Location') {
      const short = loc.label.length > 16 ? `${loc.label.slice(0, 15)}…` : loc.label;
      return `GPS · ${short}`;
    }
    return `Live GPS (${loc.lat.toFixed(2)}, ${loc.lng.toFixed(2)})`;
  }
  if (loc.mode === 'network-ip') {
    const short = loc.label.length > 16 ? `${loc.label.slice(0, 15)}…` : loc.label;
    return `Auto · ${short}`;
  }
  return loc.label.length > 18 ? `${loc.label.slice(0, 17)}…` : loc.label;
}
