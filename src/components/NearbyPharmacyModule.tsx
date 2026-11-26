/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Compass,
  Crosshair,
  ExternalLink,
  Footprints,
  Globe,
  IndianRupee,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Phone,
  Pill,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Star,
  Store,
  Train,
  Trash2,
  X
} from 'lucide-react';
import type { Medicine } from '../types';
import type { ActiveUserLocation } from '../utils/locationState';
import { buildGoogleEarthUrl, formatCoordinates } from '../utils/googleEarth';
import { buildGoogleMapsDirectionsUrl } from '../utils/hospitalMatcher';
import {
  PHARMACY_CATEGORIES,
  buildPharmacyPlacesSearchQuery,
  formatInr,
  rankNearbyPharmacies,
  type NearbyPharmacyCandidate,
  type PharmacyMedicineItem,
  type RankedPharmacy
} from '../utils/pharmacyFinder';
import {
  COMPASS_DIRECTIONS,
  COMPASS_DIRECTION_LABELS,
  GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
  MAX_PHARMACY_RADIUS_KM,
  PHARMACY_RADIUS_OPTIONS,
  buildDirectionalSearchZones,
  formatDriveDuration,
  type CompassDirection
} from '../utils/radialSearch';
import { VoiceTranscribeButton } from './VoiceTranscribeButton';

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const DEFAULT_ORIGIN = { lat: 28.6139, lng: 77.209 };

type TravelModeOption = 'DRIVING' | 'TWO_WHEELER' | 'WALKING' | 'TRANSIT';

interface RouteStepInfo {
  instruction: string;
  distanceText: string;
  durationText: string;
}

interface ComputedRouteInfo {
  distanceKm: number;
  durationMins: number;
  steps: RouteStepInfo[];
  travelMode: TravelModeOption;
  error?: string;
}

interface EstimateBagItem {
  medicine: PharmacyMedicineItem;
  qty: number;
}

interface NearbyPharmacyModuleProps {
  activeLocation: ActiveUserLocation;
  hospitalMedicines: Medicine[];
  isWatchingGps: boolean;
  gpsLoading: boolean;
  onAllowLiveGps: () => void;
  onOpenLocationModal: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function checkQuotaError(err: any) {
  const msg = String(err?.message || err || '');
  if (
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

function stripHtml(raw: string): string {
  return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Inner Google Maps controller for Places API (New) real nearby pharmacies
 * and Routes API (Route.computeRoutes) live road polylines + turn-by-turn steps.
 */
function PharmacyMapController({
  origin,
  radiusMeters,
  pharmacyNameQuery,
  cityQuery,
  searchTrigger,
  selectedPharmacy,
  travelMode,
  onRawCandidates,
  onSearchLoading,
  onSearchError,
  onRouteComputed,
  onRouteLoading
}: {
  origin: { lat: number; lng: number };
  radiusMeters: number;
  pharmacyNameQuery: string;
  cityQuery: string;
  searchTrigger: number;
  selectedPharmacy: RankedPharmacy | null;
  travelMode: TravelModeOption;
  onRawCandidates: (candidates: NearbyPharmacyCandidate[]) => void;
  onSearchLoading: (loading: boolean) => void;
  onSearchError: (err: string | null) => void;
  onRouteComputed: (info: ComputedRouteInfo | null) => void;
  onRouteLoading: (loading: boolean) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  // 1. Live Google Places API (New) search for real nearby / city / named pharmacies
  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const runPharmacySearch = async () => {
      onSearchLoading(true);
      onSearchError(null);

      try {
        const PlaceClass = (placesLib as any).Place;
        const SearchNearbyRankPreference = (placesLib as any).SearchNearbyRankPreference;
        const candidates: NearbyPharmacyCandidate[] = [];

        const mapPlace = (p: any): NearbyPharmacyCandidate | null => {
          const loc = p?.location;
          if (!loc) return null;
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
          return {
            id: p.id || `${lat.toFixed(5)}-${lng.toFixed(5)}`,
            name: p.displayName || 'Pharmacy',
            address: p.formattedAddress || formatCoordinates(lat, lng),
            lat,
            lng,
            rating: typeof p.rating === 'number' ? p.rating : null,
            userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
            businessStatus: p.businessStatus || null,
            googleMapsUri: p.googleMapsURI || null,
            phone: p.nationalPhoneNumber || null
          };
        };

        const fields = [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'businessStatus',
          'googleMapsURI',
          'nationalPhoneNumber'
        ];

        const cleanName = pharmacyNameQuery.trim();
        const cleanCity = cityQuery.trim();
        const isCitySearch = Boolean(cleanCity);
        const isNameOnlySearch = Boolean(cleanName) && !isCitySearch;

        const zones = buildDirectionalSearchZones(origin, radiusMeters, MAX_PHARMACY_RADIUS_KM);
        const isWideMultiDirectional = zones.length > 1;
        const perZoneMaxResults = isWideMultiDirectional ? 6 : 12;

        if (isCitySearch) {
          // City-based live Text Search (New): omit local origin bias so Google Places resolves the requested city cleanly
          if (PlaceClass && typeof PlaceClass.searchByText === 'function') {
            try {
              const cityRes = await PlaceClass.searchByText({
                textQuery: buildPharmacyPlacesSearchQuery(cleanName, cleanCity),
                fields,
                maxResultCount: 20,
                language: 'en-US',
                internalUsageAttributionIds: ATTRIBUTION_IDS
              });
              for (const p of cityRes?.places || []) {
                const mapped = mapPlace(p);
                if (mapped) candidates.push(mapped);
              }
            } catch (err) {
              checkQuotaError(err);
            }
          }
        } else if (isNameOnlySearch) {
          // Pharmacy Name search biased across center + directional rings (each circle <= 50,000 m)
          if (PlaceClass && typeof PlaceClass.searchByText === 'function') {
            const textQuery = buildPharmacyPlacesSearchQuery(cleanName, '');
            const textZones = isWideMultiDirectional
              ? [zones[0], ...zones.filter(z => z.ringDistanceKm > 0).slice(-4)]
              : [zones[0]];
            const nameTasks = textZones.map(async zone => {
              try {
                const textRes = await PlaceClass.searchByText({
                  textQuery,
                  fields,
                  locationBias: {
                    center: zone.center,
                    radius: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, zone.radiusMeters)
                  },
                  maxResultCount: isWideMultiDirectional ? 6 : 16,
                  language: 'en-US',
                  internalUsageAttributionIds: ATTRIBUTION_IDS
                });
                const mappedList: NearbyPharmacyCandidate[] = [];
                for (const p of textRes?.places || []) {
                  const mapped = mapPlace(p);
                  if (mapped) mappedList.push(mapped);
                }
                return mappedList;
              } catch (err) {
                checkQuotaError(err);
                return [] as NearbyPharmacyCandidate[];
              }
            });

            const settledName = await Promise.allSettled(nameTasks);
            for (const res of settledName) {
              if (res.status === 'fulfilled') {
                candidates.push(...res.value);
              }
            }

            // Fallback broad text search if local rings returned nothing for the named pharmacy
            if (candidates.length === 0) {
              try {
                const broadRes = await PlaceClass.searchByText({
                  textQuery,
                  fields,
                  maxResultCount: 16,
                  language: 'en-US',
                  internalUsageAttributionIds: ATTRIBUTION_IDS
                });
                for (const p of broadRes?.places || []) {
                  const mapped = mapPlace(p);
                  if (mapped) candidates.push(mapped);
                }
              } catch (err) {
                checkQuotaError(err);
              }
            }
          }
        } else {
          // Default GPS Nearby Mode: Nearby Search (New) across center + all 8 compass directions (each circle <= 50,000 m)
          if (PlaceClass && typeof PlaceClass.searchNearby === 'function') {
            const nearbyTasks = zones.map(async zone => {
              try {
                const nearbyRes = await PlaceClass.searchNearby({
                  fields,
                  locationRestriction: {
                    center: zone.center,
                    radius: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, zone.radiusMeters)
                  },
                  includedPrimaryTypes: ['pharmacy', 'drugstore'],
                  rankPreference: SearchNearbyRankPreference?.DISTANCE || 'DISTANCE',
                  maxResultCount: perZoneMaxResults,
                  language: 'en-US',
                  internalUsageAttributionIds: ATTRIBUTION_IDS
                });
                const mappedList: NearbyPharmacyCandidate[] = [];
                for (const p of nearbyRes?.places || []) {
                  const mapped = mapPlace(p);
                  if (mapped) mappedList.push(mapped);
                }
                return mappedList;
              } catch (err) {
                checkQuotaError(err);
                return [] as NearbyPharmacyCandidate[];
              }
            });

            const settledNearby = await Promise.allSettled(nearbyTasks);
            for (const res of settledNearby) {
              if (res.status === 'fulfilled') {
                candidates.push(...res.value);
              }
            }
          }

          // Step B: Text Search (New) for chemists / medical stores / Jan Aushadhi around origin (and outer compass ring when wide)
          if (PlaceClass && typeof PlaceClass.searchByText === 'function') {
            const textZones = isWideMultiDirectional
              ? [zones[0], ...zones.filter(z => z.ringDistanceKm > 0).slice(-4)]
              : [zones[0]];
            const textTasks = textZones.map(async zone => {
              try {
                const textRes = await PlaceClass.searchByText({
                  textQuery: 'pharmacy medical store chemist Jan Aushadhi',
                  fields,
                  locationBias: {
                    center: zone.center,
                    radius: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, zone.radiusMeters)
                  },
                  maxResultCount: isWideMultiDirectional ? 6 : 10,
                  language: 'en-US',
                  internalUsageAttributionIds: ATTRIBUTION_IDS
                });
                const mappedList: NearbyPharmacyCandidate[] = [];
                for (const p of textRes?.places || []) {
                  const mapped = mapPlace(p);
                  if (mapped) mappedList.push(mapped);
                }
                return mappedList;
              } catch (err) {
                checkQuotaError(err);
                return [] as NearbyPharmacyCandidate[];
              }
            });

            const settledText = await Promise.allSettled(textTasks);
            for (const res of settledText) {
              if (res.status === 'fulfilled') {
                candidates.push(...res.value);
              }
            }
          }
        }

        if (cancelled) return;

        onRawCandidates(candidates);

        if (candidates.length === 0) {
          onSearchError(
            isCitySearch || isNameOnlySearch
              ? `No pharmacies were found for "${[cleanName, cleanCity].filter(Boolean).join(' in ')}". Try checking the spelling, entering a nearby city, or resetting to GPS Nearby.`
              : 'No nearby pharmacies were returned within this radius. Try expanding the search radius up to 1000 km or changing your location.'
          );
        } else if (map && window.google?.maps?.LatLngBounds) {
          const bounds = new google.maps.LatLngBounds();
          // In explicit city search, frame the searched city's pharmacies cleanly without pulling out to origin
          if (!isCitySearch) {
            bounds.extend(origin);
          }
          const fitCount = isCitySearch ? 14 : isWideMultiDirectional ? 16 : 6;
          candidates.slice(0, fitCount).forEach(c => bounds.extend({ lat: c.lat, lng: c.lng }));
          map.fitBounds(bounds, 56);
        }
      } catch (err: any) {
        if (!cancelled) {
          checkQuotaError(err);
          onSearchError(err?.message || 'Unable to fetch nearby pharmacies right now.');
        }
      } finally {
        if (!cancelled) onSearchLoading(false);
      }
    };

    runPharmacySearch();
    return () => {
      cancelled = true;
    };
  }, [
    placesLib,
    origin.lat,
    origin.lng,
    radiusMeters,
    pharmacyNameQuery,
    cityQuery,
    searchTrigger
  ]);

  // 2. Live Routes API (Route.computeRoutes) polyline & turn-by-turn steps
  useEffect(() => {
    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    if (!selectedPharmacy) {
      onRouteComputed(null);
      return;
    }

    if (!map) return;

    let cancelled = false;
    onRouteLoading(true);

    const computeLiveRoute = async () => {
      try {
        const RouteClass = (routesLib as any)?.Route;
        if (RouteClass && typeof RouteClass.computeRoutes === 'function') {
          const result = await RouteClass.computeRoutes({
            origin: { lat: origin.lat, lng: origin.lng },
            destination: { lat: selectedPharmacy.lat, lng: selectedPharmacy.lng },
            travelMode,
            fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs']
          });

          if (cancelled) return;
          const primaryRoute = result?.routes?.[0];
          if (primaryRoute) {
            if (typeof primaryRoute.createPolylines === 'function') {
              const newPolylines: google.maps.Polyline[] = primaryRoute.createPolylines();
              newPolylines.forEach(poly => {
                poly.setOptions({
                  strokeColor: '#059669',
                  strokeOpacity: 0.92,
                  strokeWeight: 6
                });
                poly.setMap(map);
              });
              polylinesRef.current = newPolylines;
            } else if (Array.isArray(primaryRoute.path) && primaryRoute.path.length > 1) {
              const poly = new google.maps.Polyline({
                path: primaryRoute.path,
                geodesic: true,
                strokeColor: '#059669',
                strokeOpacity: 0.92,
                strokeWeight: 5,
                map
              });
              polylinesRef.current = [poly];
            }

            if (primaryRoute.viewport) {
              map.fitBounds(primaryRoute.viewport, 64);
            }

            const rawSteps: RouteStepInfo[] = [];
            const firstLeg = primaryRoute.legs?.[0];
            if (firstLeg && Array.isArray(firstLeg.steps)) {
              for (const s of firstLeg.steps) {
                const instr = stripHtml(
                  String(s.instructions || s.navigationInstruction?.instructions || '')
                );
                if (!instr) continue;
                const dMeters = Number(s.distanceMeters ?? 0);
                const dMillis = Number(s.durationMillis ?? 0);
                rawSteps.push({
                  instruction: instr,
                  distanceText:
                    dMeters >= 1000 ? `${(dMeters / 1000).toFixed(1)} km` : `${Math.round(dMeters)} m`,
                  durationText: dMillis > 0 ? `${Math.max(1, Math.round(dMillis / 60000))} min` : ''
                });
              }
            }

            const distKm =
              typeof primaryRoute.distanceMeters === 'number'
                ? primaryRoute.distanceMeters / 1000
                : selectedPharmacy.distanceKm;
            const durMins =
              typeof primaryRoute.durationMillis === 'number'
                ? Math.max(1, Math.round(primaryRoute.durationMillis / 60000))
                : selectedPharmacy.estimatedDriveMinutes;

            onRouteComputed({
              distanceKm: distKm,
              durationMins: durMins,
              steps: rawSteps,
              travelMode
            });
            onRouteLoading(false);
            return;
          }
        }

        // Graceful geodesic direct line fallback
        if (!cancelled) {
          const fallbackPoly = new google.maps.Polyline({
            path: [origin, { lat: selectedPharmacy.lat, lng: selectedPharmacy.lng }],
            geodesic: true,
            strokeColor: '#059669',
            strokeOpacity: 0.8,
            strokeWeight: 4,
            map
          });
          polylinesRef.current = [fallbackPoly];
          if (window.google?.maps?.LatLngBounds) {
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(origin);
            bounds.extend({ lat: selectedPharmacy.lat, lng: selectedPharmacy.lng });
            map.fitBounds(bounds, 72);
          }
          onRouteComputed({
            distanceKm: selectedPharmacy.distanceKm,
            durationMins:
              travelMode === 'WALKING'
                ? selectedPharmacy.estimatedWalkMinutes
                : selectedPharmacy.estimatedDriveMinutes,
            steps: [],
            travelMode,
            error:
              'Showing direct path estimate. Use "Open Turn-by-Turn in Google Maps" for live navigation.'
          });
        }
      } catch (err) {
        if (!cancelled) {
          checkQuotaError(err);
          const fallbackPoly = new google.maps.Polyline({
            path: [origin, { lat: selectedPharmacy.lat, lng: selectedPharmacy.lng }],
            geodesic: true,
            strokeColor: '#059669',
            strokeOpacity: 0.8,
            strokeWeight: 4,
            map
          });
          polylinesRef.current = [fallbackPoly];
          onRouteComputed({
            distanceKm: selectedPharmacy.distanceKm,
            durationMins:
              travelMode === 'WALKING'
                ? selectedPharmacy.estimatedWalkMinutes
                : selectedPharmacy.estimatedDriveMinutes,
            steps: [],
            travelMode,
            error:
              'Road polyline unavailable for this travel mode; open Google Maps for live turn-by-turn directions.'
          });
        }
      } finally {
        if (!cancelled) onRouteLoading(false);
      }
    };

    computeLiveRoute();

    return () => {
      cancelled = true;
      polylinesRef.current.forEach(p => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [
    map,
    routesLib,
    origin.lat,
    origin.lng,
    selectedPharmacy?.id,
    selectedPharmacy?.lat,
    selectedPharmacy?.lng,
    travelMode
  ]);

  return null;
}

export const NearbyPharmacyModule: React.FC<NearbyPharmacyModuleProps> = ({
  activeLocation,
  hospitalMedicines,
  isWatchingGps,
  gpsLoading,
  onAllowLiveGps,
  onOpenLocationModal,
  showToast
}) => {
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim()
  );
  const [mapsConfigLoading, setMapsConfigLoading] = useState<boolean>(!mapsApiKey);
  const [rawCandidates, setRawCandidates] = useState<NearbyPharmacyCandidate[]>([]);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string | null>(null);
  const [infoWindowId, setInfoWindowId] = useState<string | null>(null);
  const [medicineQuery, setMedicineQuery] = useState<string>('');
  const [pharmacyNameDraft, setPharmacyNameDraft] = useState<string>('');
  const [cityDraft, setCityDraft] = useState<string>('');
  const [activePharmacyNameQuery, setActivePharmacyNameQuery] = useState<string>('');
  const [activeCityQuery, setActiveCityQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [radiusMeters, setRadiusMeters] = useState<number>(50000);
  const [directionFilter, setDirectionFilter] = useState<CompassDirection | 'ALL'>('ALL');
  const [searchTrigger, setSearchTrigger] = useState<number>(1);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeOption>('DRIVING');
  const [routeInfo, setRouteInfo] = useState<ComputedRouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [showAllSteps, setShowAllSteps] = useState<boolean>(false);
  const [estimateBag, setEstimateBag] = useState<Record<string, EstimateBagItem>>({});

  // Fetch server-configured Maps API key if VITE_GOOGLE_MAPS_API_KEY wasn't injected at build time
  useEffect(() => {
    if (mapsApiKey) {
      setMapsConfigLoading(false);
      return;
    }
    let cancelled = false;
    fetch('/api/v1/location/config')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!cancelled && data?.apiKey) {
          setMapsApiKey(String(data.apiKey).trim());
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setMapsConfigLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mapsApiKey]);

  const origin = useMemo(() => {
    if (
      activeLocation.mode !== 'unset' &&
      typeof activeLocation.lat === 'number' &&
      typeof activeLocation.lng === 'number' &&
      Number.isFinite(activeLocation.lat) &&
      Number.isFinite(activeLocation.lng)
    ) {
      return { lat: activeLocation.lat, lng: activeLocation.lng };
    }
    return DEFAULT_ORIGIN;
  }, [activeLocation.mode, activeLocation.lat, activeLocation.lng]);

  const isCityOrNameSearchActive = Boolean(
    activePharmacyNameQuery.trim() || activeCityQuery.trim()
  );

  const rankedPharmacies = useMemo(() => {
    const hasCity = Boolean(activeCityQuery.trim());
    const ranked = rankNearbyPharmacies(
      rawCandidates,
      origin,
      medicineQuery,
      selectedCategory,
      hospitalMedicines,
      hasCity ? undefined : radiusMeters / 1000,
      activePharmacyNameQuery,
      activeCityQuery
    );
    const filteredByDirection =
      hasCity || directionFilter === 'ALL'
        ? ranked
        : ranked.filter(p => p.direction === directionFilter);
    return filteredByDirection.slice(0, 36);
  }, [
    rawCandidates,
    origin,
    medicineQuery,
    selectedCategory,
    hospitalMedicines,
    radiusMeters,
    directionFilter,
    activePharmacyNameQuery,
    activeCityQuery
  ]);

  // Keep selectedPharmacyId synced to available list
  useEffect(() => {
    if (rankedPharmacies.length === 0) {
      setSelectedPharmacyId(null);
      return;
    }
    if (!selectedPharmacyId || !rankedPharmacies.some(p => p.id === selectedPharmacyId)) {
      setSelectedPharmacyId(rankedPharmacies[0].id);
    }
  }, [rankedPharmacies, selectedPharmacyId]);

  const selectedPharmacy = useMemo(() => {
    if (!selectedPharmacyId) return rankedPharmacies[0] || null;
    return rankedPharmacies.find(p => p.id === selectedPharmacyId) || rankedPharmacies[0] || null;
  }, [rankedPharmacies, selectedPharmacyId]);

  // Reset estimate bag when switching to a different pharmacy so prices stay accurate per store
  useEffect(() => {
    setEstimateBag({});
    setShowAllSteps(false);
  }, [selectedPharmacy?.id]);

  const handleAddToBag = useCallback(
    (med: PharmacyMedicineItem) => {
      setEstimateBag(prev => {
        const existing = prev[med.id];
        return {
          ...prev,
          [med.id]: {
            medicine: med,
            qty: existing ? existing.qty + 1 : 1
          }
        };
      });
      showToast(`Added ${med.brandName} (${formatInr(med.priceInr)}) to pickup estimate`, 'success');
    },
    [showToast]
  );

  const handleUpdateBagQty = useCallback((medId: string, delta: number) => {
    setEstimateBag(prev => {
      const existing = prev[medId];
      if (!existing) return prev;
      const nextQty = existing.qty + delta;
      if (nextQty <= 0) {
        const next = { ...prev };
        delete next[medId];
        return next;
      }
      return {
        ...prev,
        [medId]: { ...existing, qty: nextQty }
      };
    });
  }, []);

  const bagItems = useMemo(() => Object.values(estimateBag), [estimateBag]);
  const bagTotalInr = useMemo(
    () => bagItems.reduce((sum, entry) => sum + entry.medicine.priceInr * entry.qty, 0),
    [bagItems]
  );
  const bagMrpTotalInr = useMemo(
    () => bagItems.reduce((sum, entry) => sum + entry.medicine.standardMrpInr * entry.qty, 0),
    [bagItems]
  );
  const bagCount = useMemo(() => bagItems.reduce((sum, entry) => sum + entry.qty, 0), [bagItems]);

  const handleSubmitPharmacyNameCitySearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = pharmacyNameDraft.trim();
    const cleanCity = cityDraft.trim();
    setActivePharmacyNameQuery(cleanName);
    setActiveCityQuery(cleanCity);
    if (cleanCity) {
      setDirectionFilter('ALL');
    }
    setSearchTrigger(t => t + 1);
    if (cleanName && cleanCity) {
      showToast(`Searching "${cleanName}" pharmacies in ${cleanCity}...`, 'info');
    } else if (cleanCity) {
      showToast(`Searching real pharmacies in ${cleanCity}...`, 'info');
    } else if (cleanName) {
      showToast(`Searching pharmacies named "${cleanName}"...`, 'info');
    } else {
      showToast('Refreshing real nearby pharmacies around your GPS location...', 'info');
    }
  };

  const handleClearPharmacyNameCitySearch = () => {
    setPharmacyNameDraft('');
    setCityDraft('');
    setActivePharmacyNameQuery('');
    setActiveCityQuery('');
    setSearchTrigger(t => t + 1);
    showToast('Reset to GPS nearby pharmacies around your location.', 'info');
  };

  const handleRefreshNearby = () => {
    setSearchTrigger(t => t + 1);
    showToast('Refreshing real nearby pharmacies from Google Maps...', 'info');
  };

  const storeBadgeClasses = (type: RankedPharmacy['storeType']) => {
    switch (type) {
      case 'jan-aushadhi':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
      case 'chain':
        return 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/60';
      case 'hospital':
        return 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const stockBadgeClasses = (status: PharmacyMedicineItem['availability']) => {
    if (status === 'In Stock') {
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
    }
    if (status === 'Limited Stock') {
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60';
    }
    return 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700';
  };

  const directionsUrl = selectedPharmacy
    ? buildGoogleMapsDirectionsUrl(
        origin,
        { lat: selectedPharmacy.lat, lng: selectedPharmacy.lng },
        travelMode
      )
    : '';

  const earthUrl = selectedPharmacy
    ? buildGoogleEarthUrl({
        lat: selectedPharmacy.lat,
        lng: selectedPharmacy.lng,
        altitude: 350,
        tilt: 55
      })
    : '';

  return (
    <div className="space-y-5">
      {/* TOP BAR: ORIGIN LOCATION + MEDICINE SEARCH & FILTERS */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span>Real Nearby Pharmacies, Directions & Medicine Prices</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                  Live Google Maps · Up to 1000 km (All Directions)
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                <MapPin className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {activeLocation.mode === 'unset'
                    ? 'Default Origin (New Delhi — Enable GPS for your area)'
                    : activeLocation.label}
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  ({formatCoordinates(origin.lat, origin.lng)})
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={onAllowLiveGps}
              disabled={gpsLoading}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition flex items-center gap-1.5"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>{isWatchingGps ? 'Real-Time GPS Active' : 'Use Real-Time Location'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenLocationModal}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition flex items-center gap-1.5 border border-slate-200 dark:border-slate-700"
            >
              <Compass className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <span>Change Location</span>
            </button>
          </div>
        </div>

        {/* SEARCH BY PHARMACY NAME & CITY NAME */}
        <form
          onSubmit={handleSubmitPharmacyNameCitySearch}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center pt-0.5"
        >
          <div className="relative md:col-span-5">
            <label htmlFor="pharmacy-name-search-input" className="sr-only">
              Search pharmacy by name
            </label>
            <Store className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="pharmacy-name-search-input"
              type="text"
              data-testid="pharmacy-name-search"
              value={pharmacyNameDraft}
              onChange={e => setPharmacyNameDraft(e.target.value)}
              placeholder="Search pharmacy by name (e.g., Apollo Pharmacy, MedPlus, Jan Aushadhi)..."
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
            />
            {pharmacyNameDraft && (
              <button
                type="button"
                aria-label="Clear pharmacy name input"
                onClick={() => setPharmacyNameDraft('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative md:col-span-4">
            <label htmlFor="pharmacy-city-search-input" className="sr-only">
              Search pharmacies by city or area name
            </label>
            <MapPin className="w-4 h-4 text-cyan-600 dark:text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="pharmacy-city-search-input"
              type="text"
              data-testid="pharmacy-city-search"
              value={cityDraft}
              onChange={e => setCityDraft(e.target.value)}
              placeholder="Enter your city or area name (e.g., Patna, Delhi, Mumbai, Jaipur)..."
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500"
            />
            {cityDraft && (
              <button
                type="button"
                aria-label="Clear city name input"
                onClick={() => setCityDraft('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <button
              type="submit"
              data-testid="pharmacy-name-city-submit"
              disabled={searchLoading}
              className="flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
            >
              {searchLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>Search Pharmacies</span>
            </button>
            {isCityOrNameSearchActive && (
              <button
                type="button"
                data-testid="pharmacy-name-city-clear"
                onClick={handleClearPharmacyNameCitySearch}
                className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition"
                title="Reset to GPS nearby pharmacies"
              >
                Reset
              </button>
            )}
          </div>
        </form>

        {/* ACTIVE CITY / PHARMACY NAME SEARCH BANNER */}
        {isCityOrNameSearchActive && (
          <div
            data-testid="pharmacy-city-search-banner"
            className="p-2.5 rounded-xl bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Live Google Maps search:{' '}
                {activePharmacyNameQuery.trim() && (
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    &ldquo;{activePharmacyNameQuery.trim()}&rdquo;
                  </strong>
                )}
                {activePharmacyNameQuery.trim() && activeCityQuery.trim() ? ' in ' : ''}
                {activeCityQuery.trim() && (
                  <strong className="text-cyan-700 dark:text-cyan-300">
                    {activeCityQuery.trim()}
                  </strong>
                )}
                {!activeCityQuery.trim() ? ' near your location' : ' (city-wide results)'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClearPharmacyNameCitySearch}
              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset to GPS Nearby</span>
            </button>
          </div>
        )}

        {/* MEDICINE SEARCH + VOICE + RADIUS + DIRECTION + REFRESH */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="pharmacy-medicine-search"
              value={medicineQuery}
              onChange={e => setMedicineQuery(e.target.value)}
              placeholder="Search medicine name or salt (e.g., Dolo 650, Augmentin, Paracetamol, Telma, Pan-D, Insulin)..."
              className="w-full pl-9 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
            />
            {medicineQuery && (
              <button
                type="button"
                aria-label="Clear medicine search"
                onClick={() => setMedicineQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <VoiceTranscribeButton
              contextHint="Pharmacy medicine name or generic salt search (e.g. Dolo 650, Augmentin, Paracetamol, Telma, Pan-D)"
              label="Speak Medicine"
              compact
              onTranscript={(text: string) => {
                setMedicineQuery(text.trim());
                showToast(`Searching pharmacies for "${text.trim()}"`, 'info');
              }}
              onError={msg => showToast(msg, 'error')}
            />

            <select
              aria-label="Search radius"
              data-testid="pharmacy-radius-select"
              value={radiusMeters}
              onChange={e => setRadiusMeters(Number(e.target.value))}
              className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {PHARMACY_RADIUS_OPTIONS.map(opt => (
                <option key={opt.meters} value={opt.meters}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Compass direction filter"
              data-testid="pharmacy-direction-select"
              value={directionFilter}
              onChange={e => setDirectionFilter(e.target.value as CompassDirection | 'ALL')}
              className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              <option value="ALL">All Directions (360°)</option>
              {COMPASS_DIRECTIONS.map(dir => (
                <option key={dir} value={dir}>
                  {dir} — {COMPASS_DIRECTION_LABELS[dir]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRefreshNearby}
              disabled={searchLoading}
              className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold transition flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${searchLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Nearby</span>
            </button>
          </div>
        </div>

        {/* CATEGORY FILTER BAR */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {PHARMACY_CATEGORIES.map(cat => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN 2-COLUMN WORKSPACE: LEFT NEARBY PHARMACIES LIST | RIGHT MAP + DIRECTIONS + MEDICINES & PRICES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: REAL NEARBY PHARMACIES */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3
              data-testid="pharmacy-results-heading"
              className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              {activeCityQuery.trim() && activePharmacyNameQuery.trim()
                ? `"${activePharmacyNameQuery.trim()}" in ${activeCityQuery.trim()} (${rankedPharmacies.length})`
                : activeCityQuery.trim()
                ? `Pharmacies in ${activeCityQuery.trim()} (${rankedPharmacies.length})`
                : activePharmacyNameQuery.trim()
                ? `Pharmacies Matching "${activePharmacyNameQuery.trim()}" (${rankedPharmacies.length})`
                : `Nearby Pharmacies (${rankedPharmacies.length})`}
            </h3>
            {searchLoading && (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                Locating pharmacies...
              </span>
            )}
          </div>

          {searchError && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{searchError}</span>
            </div>
          )}

          {!searchLoading && rankedPharmacies.length === 0 && !searchError && (
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <Store className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                No pharmacies loaded yet
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click "Use Real-Time Location" or "Refresh Nearby" to discover real pharmacies near you.
              </p>
            </div>
          )}

          <div className="space-y-3 max-h-[820px] overflow-y-auto pr-1">
            {rankedPharmacies.map((pharmacy, idx) => {
              const isSelected = selectedPharmacy?.id === pharmacy.id;
              const previewMeds = pharmacy.matchingMedicines.slice(0, 3);
              const mapsLink =
                pharmacy.googleMapsUri ||
                buildGoogleMapsDirectionsUrl(
                  origin,
                  { lat: pharmacy.lat, lng: pharmacy.lng },
                  travelMode
                );

              return (
                <div
                  key={pharmacy.id}
                  data-testid="pharmacy-card"
                  onClick={() => {
                    setSelectedPharmacyId(pharmacy.id);
                    setInfoWindowId(pharmacy.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPharmacyId(pharmacy.id);
                      setInfoWindowId(pharmacy.id);
                    }
                  }}
                  className={`rounded-2xl p-4 border transition cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-500 dark:border-emerald-500/80 shadow-sm ring-1 ring-emerald-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                          {pharmacy.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                          {pharmacy.address}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold font-mono text-emerald-700 dark:text-emerald-400 block">
                        {pharmacy.distanceKm.toFixed(1)} km · {pharmacy.direction}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        ~{formatDriveDuration(pharmacy.estimatedDriveMinutes)} drive
                      </span>
                    </div>
                  </div>

                  {/* STORE TYPE + RATING + PHONE */}
                  <div className="flex items-center flex-wrap gap-1.5 mt-2.5">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${storeBadgeClasses(
                        pharmacy.storeType
                      )}`}
                    >
                      {pharmacy.storeTypeLabel}
                    </span>

                    {typeof pharmacy.rating === 'number' && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 inline-flex items-center gap-1">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        {pharmacy.rating.toFixed(1)}
                        {pharmacy.userRatingCount ? ` (${pharmacy.userRatingCount})` : ''}
                      </span>
                    )}

                    {pharmacy.phone && (
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 ml-auto">
                        <Phone className="w-2.5 h-2.5" />
                        {pharmacy.phone}
                      </span>
                    )}
                  </div>

                  {/* PREVIEW OF MATCHING MEDICINES & PRICES */}
                  {previewMeds.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                        <span>
                          {medicineQuery.trim()
                            ? `Matching Medicines (${pharmacy.matchingMedicines.length})`
                            : `Available Medicines (${pharmacy.inStockCount} in stock)`}
                        </span>
                        <span>Indicative Price</span>
                      </div>
                      {previewMeds.map(med => (
                        <div
                          key={med.id}
                          className="flex items-center justify-between text-[11px] bg-slate-50/90 dark:bg-slate-800/60 px-2.5 py-1 rounded-lg"
                        >
                          <div className="min-w-0 pr-2 truncate">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {med.brandName}
                            </span>
                            <span className="text-[10px] text-slate-400 ml-1.5">
                              {med.strength}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${stockBadgeClasses(
                                med.availability
                              )}`}
                            >
                              {med.availability}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {formatInr(med.priceInr)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* CARD ACTIONS */}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <Navigation className="w-3 h-3" />
                      {isSelected ? 'Viewing Directions & Prices' : 'Directions & Prices'}
                    </span>
                    <a
                      href={mapsLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE GOOGLE MAP + DIRECTIONS + MEDICINES & PRICES TABLE */}
        <div className="lg:col-span-7 space-y-5">
          {/* MAP & DIRECTIONS CARD */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    {selectedPharmacy
                      ? `Directions to ${selectedPharmacy.name}`
                      : 'Interactive Nearby Pharmacy Map'}
                  </span>
                </h3>
                {routeInfo && selectedPharmacy && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {routeInfo.distanceKm.toFixed(1)} km
                    </span>{' '}
                    • Est.{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {formatDriveDuration(routeInfo.durationMins)}
                    </span>{' '}
                    via {travelMode.toLowerCase().replace('_', ' ')}
                  </p>
                )}
              </div>

              {/* TRAVEL MODE SWITCHER */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0">
                {(
                  [
                    { id: 'DRIVING', label: 'Drive', icon: Car },
                    { id: 'TWO_WHEELER', label: '2-Wheeler', icon: Navigation },
                    { id: 'WALKING', label: 'Walk', icon: Footprints },
                    { id: 'TRANSIT', label: 'Transit', icon: Train }
                  ] as const
                ).map(mode => {
                  const Icon = mode.icon;
                  const active = travelMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setTravelMode(mode.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition flex items-center gap-1 ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* GOOGLE MAP SURFACE */}
            <div className="relative h-[340px] w-full bg-slate-100 dark:bg-slate-950">
              {mapsConfigLoading ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  <span>Loading Google Maps...</span>
                </div>
              ) : !mapsApiKey ? (
                <div className="h-full flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500 space-y-2">
                  <AlertCircle className="w-6 h-6 text-amber-500" />
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    Google Maps API Key Not Loaded
                  </p>
                  <p>Check your Google Maps Platform configuration to load nearby pharmacies.</p>
                </div>
              ) : (
                <APIProvider
                  apiKey={mapsApiKey}
                  version="beta"
                  libraries={['marker', 'places', 'routes']}
                >
                  <GoogleMap
                    defaultCenter={origin}
                    defaultZoom={14}
                    mapId="aarogyanex-nearby-pharmacy-map"
                    internalUsageAttributionIds={ATTRIBUTION_IDS}
                    gestureHandling="greedy"
                    streetViewControl={false}
                    mapTypeControl={false}
                    className="w-full h-full"
                  >
                    {/* User Origin Marker */}
                    <AdvancedMarker position={origin} title="Your Location">
                      <Pin
                        background="#0284c7"
                        borderColor="#ffffff"
                        glyphColor="#ffffff"
                        glyph="You"
                      />
                    </AdvancedMarker>

                    {/* Real Nearby Pharmacy Markers */}
                    {rankedPharmacies.map((pharmacy, idx) => {
                      const isSelected = selectedPharmacy?.id === pharmacy.id;
                      return (
                        <React.Fragment key={pharmacy.id}>
                          <AdvancedMarker
                            position={{ lat: pharmacy.lat, lng: pharmacy.lng }}
                            title={pharmacy.name}
                            onClick={() => {
                              setSelectedPharmacyId(pharmacy.id);
                              setInfoWindowId(pharmacy.id);
                            }}
                          >
                            <Pin
                              background={isSelected ? '#059669' : '#0f766e'}
                              borderColor="#ffffff"
                              glyphColor="#ffffff"
                              scale={isSelected ? 1.2 : 0.95}
                              glyph={String(idx + 1)}
                            />
                          </AdvancedMarker>

                          {infoWindowId === pharmacy.id && (
                            <InfoWindow
                              position={{ lat: pharmacy.lat, lng: pharmacy.lng }}
                              onCloseClick={() => setInfoWindowId(null)}
                            >
                              <div className="p-1 max-w-[220px] text-slate-900">
                                <p className="text-xs font-bold leading-snug">{pharmacy.name}</p>
                                <p className="text-[11px] text-slate-600 mt-0.5">{pharmacy.address}</p>
                                <p className="text-[11px] font-semibold text-emerald-700 mt-1">
                                  {pharmacy.distanceKm.toFixed(1)} km • {pharmacy.storeTypeLabel}
                                </p>
                              </div>
                            </InfoWindow>
                          )}
                        </React.Fragment>
                      );
                    })}

                    <PharmacyMapController
                      origin={origin}
                      radiusMeters={radiusMeters}
                      pharmacyNameQuery={activePharmacyNameQuery}
                      cityQuery={activeCityQuery}
                      searchTrigger={searchTrigger}
                      selectedPharmacy={selectedPharmacy}
                      travelMode={travelMode}
                      onRawCandidates={setRawCandidates}
                      onSearchLoading={setSearchLoading}
                      onSearchError={setSearchError}
                      onRouteComputed={setRouteInfo}
                      onRouteLoading={setRouteLoading}
                    />
                  </GoogleMap>
                </APIProvider>
              )}

              {routeLoading && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-xs">
                  <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                  <span>Computing route...</span>
                </div>
              )}
            </div>

            {/* TURN-BY-TURN STEPS + GOOGLE MAPS & EARTH DEEP LINKS */}
            {selectedPharmacy && (
              <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/60 dark:bg-slate-900/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center flex-wrap gap-2">
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition inline-flex items-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Open Turn-by-Turn in Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={earthUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition inline-flex items-center gap-1.5"
                    >
                      <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>View in Google Earth</span>
                    </a>
                  </div>

                  {selectedPharmacy.phone && (
                    <a
                      href={`tel:${selectedPharmacy.phone}`}
                      className="text-xs font-mono font-semibold text-cyan-700 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{selectedPharmacy.phone}</span>
                    </a>
                  )}
                </div>

                {routeInfo?.error && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">{routeInfo.error}</p>
                )}

                {routeInfo && routeInfo.steps.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Turn-by-Turn Directions ({routeInfo.steps.length} steps)
                      </span>
                      {routeInfo.steps.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowAllSteps(s => !s)}
                          className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 hover:underline"
                        >
                          {showAllSteps ? 'Show fewer steps' : `Show all ${routeInfo.steps.length} steps`}
                        </button>
                      )}
                    </div>
                    <ol className="space-y-1">
                      {(showAllSteps ? routeInfo.steps : routeInfo.steps.slice(0, 3)).map((step, i) => (
                        <li
                          key={i}
                          className="flex items-start justify-between gap-3 text-[11px] bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-lg px-2.5 py-1.5"
                        >
                          <span className="text-slate-700 dark:text-slate-200">
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 mr-1.5">
                              {i + 1}.
                            </span>
                            {step.instruction}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {step.distanceText}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* PICKUP ESTIMATE BAG (VISIBLE WHEN USER ADDS MEDICINES) */}
          {selectedPharmacy && bagItems.length > 0 && (
            <div
              data-testid="pharmacy-estimate-bag"
              className="bg-emerald-50/70 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 p-4 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <h4 className="text-xs font-bold text-emerald-950 dark:text-emerald-100">
                    Pickup Cost Estimate at {selectedPharmacy.name} ({bagCount}{' '}
                    {bagCount === 1 ? 'item' : 'items'})
                  </h4>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-sm font-extrabold font-mono text-emerald-800 dark:text-emerald-300">
                      {formatInr(bagTotalInr)}
                    </span>
                    {bagMrpTotalInr > bagTotalInr && (
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 ml-1.5">
                        (Save {formatInr(bagMrpTotalInr - bagTotalInr)} vs MRP)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEstimateBag({})}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                    aria-label="Clear pickup estimate bag"
                    title="Clear estimate"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {bagItems.map(({ medicine, qty }) => (
                  <div
                    key={medicine.id}
                    className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 rounded-xl px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {medicine.brandName}
                    </span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                      {formatInr(medicine.priceInr * qty)}
                    </span>
                    <div className="flex items-center gap-1 ml-1">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${medicine.brandName}`}
                        onClick={() => handleUpdateBagQty(medicine.id, -1)}
                        className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
                      >
                        <Minus className="w-2.5 h-2.5" />
                      </button>
                      <span className="font-mono font-bold w-4 text-center text-slate-900 dark:text-white">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${medicine.brandName}`}
                        onClick={() => handleUpdateBagQty(medicine.id, 1)}
                        className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
                      >
                        <Plus className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MEDICINES & PRICES TABLE FOR SELECTED PHARMACY */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Pill className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {selectedPharmacy
                      ? `Medicines & Prices at ${selectedPharmacy.name}`
                      : 'Medicines & Indicative Retail Prices'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedPharmacy
                    ? `${selectedPharmacy.matchingMedicines.length} matching medicines • ${selectedPharmacy.storeTypeLabel}`
                    : 'Select a nearby pharmacy to inspect available medicines and prices'}
                </p>
              </div>
              {selectedPharmacy && (
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-2.5 py-1 rounded-lg inline-flex items-center gap-1 self-start sm:self-auto">
                  <IndianRupee className="w-3 h-3" />
                  <span>
                    {selectedPharmacy.storeType === 'jan-aushadhi'
                      ? 'Generic Savings Pricing'
                      : 'Retail MRP Pricing'}
                  </span>
                </span>
              )}
            </div>

            {selectedPharmacy && selectedPharmacy.matchingMedicines.length > 0 ? (
              <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                <table
                  data-testid="pharmacy-medicines-table"
                  className="w-full text-left border-collapse text-xs"
                >
                  <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800/95">
                    <tr className="text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2.5 px-4">Medicine & Composition</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Availability</th>
                      <th className="py-2.5 px-3 text-right">Price (₹)</th>
                      <th className="py-2.5 px-4 text-right">Estimate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedPharmacy.matchingMedicines.map(med => {
                      const inBag = estimateBag[med.id];
                      return (
                        <tr
                          key={med.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {med.brandName}
                              </span>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                  med.prescriptionRequired
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                                    : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60'
                                }`}
                              >
                                {med.prescriptionRequired ? 'Rx' : 'OTC'}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                              {med.genericName} • {med.strength}
                            </span>
                            <span className="text-[10px] text-slate-400 block">{med.packSize}</span>
                          </td>

                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-medium whitespace-nowrap">
                              {med.category}
                            </span>
                          </td>

                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap ${stockBadgeClasses(
                                med.availability
                              )}`}
                            >
                              {med.availability === 'In Stock' && (
                                <CheckCircle2 className="w-2.5 h-2.5" />
                              )}
                              {med.availability}
                            </span>
                            {med.estimatedUnits > 0 && (
                              <span className="text-[10px] text-slate-400 block mt-0.5">
                                ~{med.estimatedUnits} packs est.
                              </span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <span className="font-mono font-bold text-slate-900 dark:text-white text-xs block">
                              {formatInr(med.priceInr)}
                            </span>
                            {med.savingsPercent > 0 && (
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block">
                                <span className="line-through text-slate-400 mr-1">
                                  {formatInr(med.standardMrpInr)}
                                </span>
                                {med.savingsPercent}% off
                              </span>
                            )}
                          </td>

                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {inBag ? (
                              <div className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 rounded-lg px-1.5 py-0.5">
                                <button
                                  type="button"
                                  aria-label={`Remove one ${med.brandName}`}
                                  onClick={() => handleUpdateBagQty(med.id, -1)}
                                  className="w-5 h-5 rounded hover:bg-emerald-200/70 dark:hover:bg-emerald-900 flex items-center justify-center text-emerald-800 dark:text-emerald-200"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-mono font-bold text-emerald-900 dark:text-emerald-100 w-4 text-center">
                                  {inBag.qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Add one more ${med.brandName}`}
                                  onClick={() => handleUpdateBagQty(med.id, 1)}
                                  className="w-5 h-5 rounded hover:bg-emerald-200/70 dark:hover:bg-emerald-900 flex items-center justify-center text-emerald-800 dark:text-emerald-200"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={med.availability === 'On Order'}
                                onClick={() => handleAddToBag(med)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white font-semibold text-[11px] transition"
                              >
                                {med.availability === 'On Order' ? 'On Order' : '+ Add'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {selectedPharmacy
                  ? `No medicines matched "${medicineQuery}" in category "${selectedCategory}". Try clearing filters.`
                  : 'Waiting for nearby pharmacies to load from Google Maps...'}
              </div>
            )}

            {/* HONEST DATA TRANSPARENCY FOOTER */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>
                Pharmacy locations, addresses, ratings, phone numbers, and road directions are fetched
                live from Google Maps Platform. Medicine stock levels and ₹ prices are indicative retail
                MRP estimates (Jan Aushadhi generic vs. retail chemist) — please call the pharmacy to
                confirm real-time shelf stock before pickup.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
