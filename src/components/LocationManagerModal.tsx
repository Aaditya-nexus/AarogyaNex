import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Crosshair,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Radio,
  Search,
  ShieldCheck,
  Wifi,
  X
} from 'lucide-react';
import type { SavedLocation } from '../types';
import type { ActiveUserLocation } from '../utils/locationState';
import {
  buildGoogleEarthUrl,
  formatCoordinates,
  parseCoordinatesInput
} from '../utils/googleEarth';
import { api } from '../services/api';

interface LocationManagerModalProps {
  isOpen: boolean;
  isFirstTimePrompt: boolean;
  activeLocation: ActiveUserLocation;
  isWatchingGps: boolean;
  gpsLoading: boolean;
  gpsError: string | null;
  savedLocations: SavedLocation[];
  onClose: () => void;
  onAllowLiveGps: () => void;
  onDetectNetworkLocation?: () => void;
  onStopLiveGps: () => void;
  onRevokeLocation: () => void;
  onApplyCustomLocation: (loc: { lat: number; lng: number; label: string; address?: string }) => void;
  onOpenFullExplorer?: () => void;
}

export const LocationManagerModal: React.FC<LocationManagerModalProps> = ({
  isOpen,
  isFirstTimePrompt,
  activeLocation,
  isWatchingGps,
  gpsLoading,
  gpsError,
  savedLocations,
  onClose,
  onAllowLiveGps,
  onDetectNetworkLocation,
  onStopLiveGps,
  onRevokeLocation,
  onApplyCustomLocation,
  onOpenFullExplorer
}) => {
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeSearching, setPlaceSearching] = useState(false);
  const [placeResults, setPlaceResults] = useState<
    Array<{ label: string; address: string; lat: number; lng: number }>
  >([]);
  const [placeSearchError, setPlaceSearchError] = useState('');

  const [customLabel, setCustomLabel] = useState(
    activeLocation.mode === 'custom' ? activeLocation.label : ''
  );
  const [customAddress, setCustomAddress] = useState(
    activeLocation.mode === 'custom' ? activeLocation.address : ''
  );
  const [coordInput, setCoordInput] = useState(
    activeLocation.lat !== null && activeLocation.lng !== null
      ? `${activeLocation.lat.toFixed(6)}, ${activeLocation.lng.toFixed(6)}`
      : ''
  );
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setPlaceSearchError('');
    if (activeLocation.lat !== null && activeLocation.lng !== null) {
      setCoordInput(`${activeLocation.lat.toFixed(6)}, ${activeLocation.lng.toFixed(6)}`);
    }
    if (activeLocation.mode === 'custom') {
      setCustomLabel(activeLocation.label);
      setCustomAddress(activeLocation.address);
    }
  }, [
    isOpen,
    activeLocation.lat,
    activeLocation.lng,
    activeLocation.mode,
    activeLocation.label,
    activeLocation.address
  ]);

  if (!isOpen) return null;

  const handleSearchPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = placeQuery.trim();
    if (q.length < 2) {
      setPlaceSearchError('Enter a city, area, hospital, or pincode to search.');
      return;
    }
    setPlaceSearching(true);
    setPlaceSearchError('');
    try {
      const res = await api.searchPlacesByText(q);
      setPlaceResults(res.results || []);
      if (!res.results || res.results.length === 0) {
        setPlaceSearchError(`No places found for "${q}". Try adding the city or state name.`);
      }
    } catch (err: any) {
      setPlaceSearchError(err?.message || 'Unable to search places right now.');
    } finally {
      setPlaceSearching(false);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsed = parseCoordinatesInput(coordInput);
    if (!parsed) {
      setFormError('Enter valid coordinates as "latitude, longitude" (e.g. 28.6139, 77.2090).');
      return;
    }
    const label = customLabel.trim() || 'Custom Location';
    onApplyCustomLocation({
      lat: parsed.lat,
      lng: parsed.lng,
      label,
      address: customAddress.trim() || formatCoordinates(parsed.lat, parsed.lng)
    });
    onClose();
  };

  const activeEarthUrl =
    activeLocation.lat !== null && activeLocation.lng !== null
      ? buildGoogleEarthUrl({
          lat: activeLocation.lat,
          lng: activeLocation.lng,
          altitude: 120,
          range: 850,
          heading: 25,
          tilt: 60
        })
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-access-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-slate-900 via-cyan-950 to-emerald-950 text-white flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <h2 id="location-access-modal-title" className="text-base font-extrabold tracking-tight">
                {isFirstTimePrompt
                  ? 'Allow Real-Time Location Access'
                  : 'Real-Time Location & Location Switcher'}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {isFirstTimePrompt
                  ? 'Use live browser GPS, automatic Wi-Fi/network detection, or search your exact city/area — works on every browser.'
                  : 'Switch between live real-time GPS tracking, automatic network detection, place search, or saved hospital pins.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location settings dialog"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Section 1: Real-Time GPS & Automatic Cross-Browser Network Fallback */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio
                  className={`w-4 h-4 ${
                    isWatchingGps ? 'text-emerald-500 animate-pulse' : 'text-cyan-600 dark:text-cyan-400'
                  }`}
                />
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Option 1: Real-Time Automatic Location
                </h3>
              </div>
              {isWatchingGps ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Live GPS Active
                </span>
              ) : activeLocation.mode === 'network-ip' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                  Network Location Active
                </span>
              ) : activeLocation.mode === 'custom' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-100 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                  Custom Place Active
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                  Not Active
                </span>
              )}
            </div>

            {activeLocation.lat !== null && activeLocation.lng !== null && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    Current Active Location: {activeLocation.label}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {formatCoordinates(activeLocation.lat, activeLocation.lng)}
                    {activeLocation.accuracyMeters ? ` • ±${activeLocation.accuracyMeters}m` : ''}
                  </p>
                </div>
                {activeEarthUrl && (
                  <a
                    href={activeEarthUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Google Earth</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {gpsError && (
              <div
                data-testid="location-gps-notice"
                className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{gpsError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="allow-live-gps-btn"
                onClick={onAllowLiveGps}
                disabled={gpsLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50"
              >
                <Crosshair className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                <span>
                  {gpsLoading
                    ? 'Detecting Real-Time Location...'
                    : isWatchingGps
                    ? 'Recenter Live GPS'
                    : 'Allow Real-Time GPS Access'}
                </span>
              </button>

              {onDetectNetworkLocation && (
                <button
                  type="button"
                  data-testid="detect-network-location-btn"
                  onClick={onDetectNetworkLocation}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-xs font-bold transition disabled:opacity-50"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Auto-Detect via Network</span>
                </button>
              )}

              {isWatchingGps && (
                <button
                  type="button"
                  onClick={onStopLiveGps}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold transition"
                >
                  Pause Live GPS
                </button>
              )}

              {activeLocation.mode !== 'unset' && (
                <button
                  type="button"
                  onClick={onRevokeLocation}
                  className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-semibold transition"
                >
                  Revoke Access
                </button>
              )}
            </div>
          </div>

          {/* Section 2: Search Your Real Place / City / Area / Pincode */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Search className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Option 2: Search Your Place, City, or Pincode</span>
            </h3>

            <form onSubmit={handleSearchPlace} className="flex items-center gap-2">
              <input
                type="text"
                data-testid="modal-place-search-input"
                value={placeQuery}
                onChange={e => setPlaceQuery(e.target.value)}
                placeholder="Type your locality, city, or pincode (e.g. Boring Road Patna, Sector 62 Noida)..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                data-testid="modal-place-search-btn"
                disabled={placeSearching}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold transition disabled:opacity-50 whitespace-nowrap"
              >
                {placeSearching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                <span>Search</span>
              </button>
            </form>

            {placeSearchError && (
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                {placeSearchError}
              </p>
            )}

            {placeResults.length > 0 && (
              <div
                data-testid="modal-place-search-results"
                className="space-y-1.5 max-h-40 overflow-y-auto pr-1"
              >
                {placeResults.map((place, idx) => (
                  <button
                    key={`${place.lat}-${place.lng}-${idx}`}
                    type="button"
                    onClick={() => {
                      onApplyCustomLocation({
                        lat: place.lat,
                        lng: place.lng,
                        label: place.label,
                        address: place.address
                      });
                      onClose();
                    }}
                    className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-cyan-500 hover:bg-cyan-50/60 dark:hover:bg-cyan-950/30 transition flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {place.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {place.address}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5">
                      Use Place
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Collapsible / Manual Coordinates Form */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>Or Enter Exact Coordinates Manually</span>
              </p>

              <form onSubmit={handleCustomSubmit} className="space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="modal-custom-location-label"
                      className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Location Label
                    </label>
                    <input
                      id="modal-custom-location-label"
                      type="text"
                      required
                      value={customLabel}
                      onChange={e => setCustomLabel(e.target.value)}
                      placeholder="e.g. Regional Medical Wing"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="modal-custom-location-coords"
                      className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Coordinates (Latitude, Longitude)
                    </label>
                    <input
                      id="modal-custom-location-coords"
                      type="text"
                      required
                      value={coordInput}
                      onChange={e => setCoordInput(e.target.value)}
                      placeholder="e.g. 28.6139, 77.2090"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="modal-custom-location-address"
                    className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Address / Campus Description (Optional)
                  </label>
                  <input
                    id="modal-custom-location-address"
                    type="text"
                    value={customAddress}
                    onChange={e => setCustomAddress(e.target.value)}
                    placeholder="Optional street address or city"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                {formError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{formError}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-700 text-white font-bold text-xs shadow-xs transition"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Apply Coordinates</span>
                  </button>
                  {onOpenFullExplorer && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenFullExplorer();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-cyan-200 dark:border-cyan-800 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/50 text-xs font-bold transition"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Pick on Map / Google Places</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* Section 3: Switch to Any Saved SQLite Pin */}
          {savedLocations.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Or Switch to a Saved Hospital Pin ({savedLocations.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                {savedLocations.map(loc => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      onApplyCustomLocation({
                        lat: loc.lat,
                        lng: loc.lng,
                        label: loc.name,
                        address: loc.address
                      });
                      onClose();
                    }}
                    className="text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-cyan-400 dark:hover:border-cyan-500 hover:bg-cyan-50/50 dark:hover:bg-cyan-950/30 transition"
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{loc.name}</p>
                    <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {formatCoordinates(loc.lat, loc.lng)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Privacy & Consent Notice */}
          <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>
              Location access is explicit and revocable at any time. Your coordinates are used strictly for hospital routing, campus mapping, and Google Earth viewing — never linked to patient medical records.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition"
          >
            {isFirstTimePrompt ? 'Not Now' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
