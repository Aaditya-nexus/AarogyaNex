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
  AlertTriangle,
  Building2,
  Car,
  Compass,
  Crosshair,
  ExternalLink,
  Footprints,
  Globe,
  Hospital,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Search,
  Sparkles,
  Star,
  Stethoscope,
  Train,
  UserCheck,
  Video
} from 'lucide-react';
import type { Patient, User } from '../types';
import type { ActiveUserLocation } from '../utils/locationState';
import { buildGoogleEarthUrl, formatCoordinates } from '../utils/googleEarth';
import {
  analyzePatientIssueAndProfile,
  buildGoogleMapsDirectionsUrl,
  rankNearbyHospitals,
  type ClinicalTriageMatch,
  type NearbyHospitalCandidate,
  type RankedHospital
} from '../utils/hospitalMatcher';
import {
  GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
  LOCATION_RADIUS_OPTIONS,
  MAX_GLOBAL_LOCATION_RADIUS_KM,
  buildDirectionalSearchZones,
  formatDriveDuration
} from '../utils/radialSearch';
import { api, type GroundingSources } from '../services/api';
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

export interface ConsultHandoffPayload {
  patientName: string;
  patientAge: number;
  patientGender: 'Male' | 'Female' | 'Other';
  patientId?: string;
  issue: string;
  recommendedSpecialty: string;
}

interface NearestHospitalModuleProps {
  currentUser: User;
  patients: Patient[];
  activeLocation: ActiveUserLocation;
  isWatchingGps: boolean;
  gpsLoading: boolean;
  onAllowLiveGps: () => void;
  onOpenLocationModal: () => void;
  onStartOnlineConsult: (payload: ConsultHandoffPayload) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const QUICK_ISSUES = [
  { label: 'Chest pain & breathlessness', text: 'Chest pain and shortness of breath with mild dizziness' },
  { label: 'Severe headache / dizziness', text: 'Severe headache, dizziness, and blurred vision since morning' },
  { label: 'Bone fracture / joint injury', text: 'Suspected wrist fracture and knee injury after fall' },
  { label: 'Child high fever & cough', text: 'High fever and persistent cough in child for 2 days' },
  { label: 'Asthma / breathing trouble', text: 'Asthma flare-up with wheezing and low oxygen feeling' },
  { label: 'Pregnancy / OB-GYN care', text: 'Pregnancy checkup with lower abdominal discomfort' }
];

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
 * Inner map controller that executes modern Places API (New) hospital searches
 * and Routes API (Route.computeRoutes) polyline & turn-by-turn directions.
 */
function HospitalMapController({
  origin,
  radiusMeters,
  searchTrigger,
  triageMatch,
  hospitals,
  selectedHospital,
  travelMode,
  onSearchResults,
  onSearchLoading,
  onSearchError,
  onSelectHospital,
  onRouteComputed,
  onRouteLoading
}: {
  origin: { lat: number; lng: number };
  radiusMeters: number;
  searchTrigger: number;
  triageMatch: ClinicalTriageMatch | null;
  hospitals: RankedHospital[];
  selectedHospital: RankedHospital | null;
  travelMode: TravelModeOption;
  onSearchResults: (results: RankedHospital[]) => void;
  onSearchLoading: (loading: boolean) => void;
  onSearchError: (err: string | null) => void;
  onSelectHospital: (h: RankedHospital | null) => void;
  onRouteComputed: (info: ComputedRouteInfo | null) => void;
  onRouteLoading: (loading: boolean) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  // 1. Live Google Places (New) Search for nearest specialty-aligned hospitals
  useEffect(() => {
    if (!placesLib || !triageMatch || searchTrigger === 0) return;
    let cancelled = false;

    const runHospitalSearch = async () => {
      onSearchLoading(true);
      onSearchError(null);

      try {
        const PlaceClass = (placesLib as any).Place;
        const SearchNearbyRankPreference = (placesLib as any).SearchNearbyRankPreference;
        const candidates: NearbyHospitalCandidate[] = [];

        const mapPlaceToCandidate = (p: any): NearbyHospitalCandidate | null => {
          const loc = p?.location;
          if (!loc) return null;
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
          return {
            id: p.id || `${lat.toFixed(5)}-${lng.toFixed(5)}`,
            name: p.displayName || 'Hospital',
            address: p.formattedAddress || formatCoordinates(lat, lng),
            lat,
            lng,
            rating: typeof p.rating === 'number' ? p.rating : null,
            userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
            businessStatus: p.businessStatus || null,
            googleMapsUri: p.googleMapsURI || null,
            phone: p.nationalPhoneNumber || null,
            isOpenNow: typeof p.isOpen === 'function' ? null : null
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

        const zones = buildDirectionalSearchZones(origin, radiusMeters, MAX_GLOBAL_LOCATION_RADIUS_KM);
        const isWideSearch = zones.length > 1;
        const perZoneMaxResults = isWideSearch ? 6 : 8;

        // Step A: Specialty-targeted Text Search (New) across center + directional rings (each <= 50 km)
        if (PlaceClass && typeof PlaceClass.searchByText === 'function') {
          const textZones = isWideSearch
            ? [zones[0], ...zones.filter(z => z.ringDistanceKm > 0).slice(-4)]
            : [zones[0]];
          const textTasks = textZones.map(async zone => {
            try {
              const textRes = await PlaceClass.searchByText({
                textQuery: triageMatch.searchQuery,
                fields,
                locationBias: {
                  center: zone.center,
                  radius: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, zone.radiusMeters)
                },
                maxResultCount: perZoneMaxResults,
                language: 'en-US',
                internalUsageAttributionIds: ATTRIBUTION_IDS
              });
              const mappedList: NearbyHospitalCandidate[] = [];
              for (const p of textRes?.places || []) {
                const mapped = mapPlaceToCandidate(p);
                if (mapped) mappedList.push(mapped);
              }
              return mappedList;
            } catch (err) {
              checkQuotaError(err);
              return [] as NearbyHospitalCandidate[];
            }
          });
          const settledText = await Promise.allSettled(textTasks);
          for (const res of settledText) {
            if (res.status === 'fulfilled') candidates.push(...res.value);
          }
        }

        // Step B: Nearby Search (New) strictly ranked by DISTANCE across all directional zones up to 500 km
        if (PlaceClass && typeof PlaceClass.searchNearby === 'function') {
          const nearbyTasks = zones.map(async zone => {
            try {
              const nearbyRes = await PlaceClass.searchNearby({
                fields,
                locationRestriction: {
                  center: zone.center,
                  radius: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, zone.radiusMeters)
                },
                includedPrimaryTypes: ['hospital'],
                rankPreference: SearchNearbyRankPreference?.DISTANCE || 'DISTANCE',
                maxResultCount: perZoneMaxResults,
                language: 'en-US',
                internalUsageAttributionIds: ATTRIBUTION_IDS
              });
              const mappedList: NearbyHospitalCandidate[] = [];
              for (const p of nearbyRes?.places || []) {
                const mapped = mapPlaceToCandidate(p);
                if (mapped) mappedList.push(mapped);
              }
              return mappedList;
            } catch (err) {
              checkQuotaError(err);
              return [] as NearbyHospitalCandidate[];
            }
          });
          const settledNearby = await Promise.allSettled(nearbyTasks);
          for (const res of settledNearby) {
            if (res.status === 'fulfilled') candidates.push(...res.value);
          }
        }

        if (cancelled) return;

        const maxRadiusKm = radiusMeters / 1000;
        const ranked = rankNearbyHospitals(candidates, origin, triageMatch, maxRadiusKm).slice(0, 20);
        onSearchResults(ranked);

        if (ranked.length === 0) {
          onSearchError(
            `No nearby hospitals returned within ${Math.round(maxRadiusKm)} km. Try expanding the search range up to 500 km or changing your location.`
          );
        } else {
          onSelectHospital(ranked[0]);
          if (map && window.google?.maps?.LatLngBounds) {
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(origin);
            ranked.slice(0, isWideSearch ? 10 : 5).forEach(h => bounds.extend({ lat: h.lat, lng: h.lng }));
            map.fitBounds(bounds, 64);
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          checkQuotaError(err);
          onSearchError(err?.message || 'Unable to query nearby hospitals right now.');
        }
      } finally {
        if (!cancelled) onSearchLoading(false);
      }
    };

    runHospitalSearch();
    return () => {
      cancelled = true;
    };
  }, [placesLib, searchTrigger, origin.lat, origin.lng, radiusMeters, triageMatch]);

  // 2. Modern Routes API (Route.computeRoutes) polyline + turn-by-turn directions
  useEffect(() => {
    // Cleanup previous polylines
    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    if (!selectedHospital) {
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
          const request = {
            origin: { lat: origin.lat, lng: origin.lng },
            destination: { lat: selectedHospital.lat, lng: selectedHospital.lng },
            travelMode,
            fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs']
          };

          const result = await RouteClass.computeRoutes(request);
          if (cancelled) return;

          const primaryRoute = result?.routes?.[0];
          if (primaryRoute) {
            // Render polyline via SDK createPolylines() or decoded path
            if (typeof primaryRoute.createPolylines === 'function') {
              const newPolylines: google.maps.Polyline[] = primaryRoute.createPolylines();
              newPolylines.forEach(poly => {
                poly.setOptions({
                  strokeColor: '#0284c7',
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
                strokeColor: '#0284c7',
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
                  distanceText: dMeters >= 1000 ? `${(dMeters / 1000).toFixed(1)} km` : `${Math.round(dMeters)} m`,
                  durationText: dMillis > 0 ? `${Math.max(1, Math.round(dMillis / 60000))} min` : ''
                });
              }
            }

            const distKm =
              typeof primaryRoute.distanceMeters === 'number'
                ? primaryRoute.distanceMeters / 1000
                : selectedHospital.distanceKm;
            const durMins =
              typeof primaryRoute.durationMillis === 'number'
                ? Math.max(1, Math.round(primaryRoute.durationMillis / 60000))
                : selectedHospital.estimatedDriveMinutes;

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

        // Graceful geodesic direct visual line fallback if Routes API is unavailable on key
        if (!cancelled) {
          const fallbackPoly = new google.maps.Polyline({
            path: [origin, { lat: selectedHospital.lat, lng: selectedHospital.lng }],
            geodesic: true,
            strokeColor: '#0891b2',
            strokeOpacity: 0.8,
            strokeWeight: 4,
            map
          });
          polylinesRef.current = [fallbackPoly];
          if (window.google?.maps?.LatLngBounds) {
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(origin);
            bounds.extend({ lat: selectedHospital.lat, lng: selectedHospital.lng });
            map.fitBounds(bounds, 72);
          }
          onRouteComputed({
            distanceKm: selectedHospital.distanceKm,
            durationMins: selectedHospital.estimatedDriveMinutes,
            steps: [],
            travelMode,
            error: 'Showing direct path estimate. Click "Open Turn-by-Turn in Google Maps" for live traffic navigation.'
          });
        }
      } catch (err: any) {
        if (!cancelled) {
          checkQuotaError(err);
          const fallbackPoly = new google.maps.Polyline({
            path: [origin, { lat: selectedHospital.lat, lng: selectedHospital.lng }],
            geodesic: true,
            strokeColor: '#0891b2',
            strokeOpacity: 0.8,
            strokeWeight: 4,
            map
          });
          polylinesRef.current = [fallbackPoly];
          if (window.google?.maps?.LatLngBounds) {
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(origin);
            bounds.extend({ lat: selectedHospital.lat, lng: selectedHospital.lng });
            map.fitBounds(bounds, 72);
          }
          onRouteComputed({
            distanceKm: selectedHospital.distanceKm,
            durationMins: selectedHospital.estimatedDriveMinutes,
            steps: [],
            travelMode,
            error: 'Live road polyline unavailable for this travel mode; use Google Maps Directions below for turn-by-turn navigation.'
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
  }, [routesLib, map, origin.lat, origin.lng, selectedHospital?.id, travelMode]);

  return (
    <>
      {/* User's Current / Active Origin Marker */}
      <AdvancedMarker position={origin} title="Patient Origin Location">
        <div className="relative flex items-center justify-center">
          <span className="absolute w-7 h-7 rounded-full bg-emerald-500/35 animate-ping" />
          <span className="relative w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow-md" />
        </div>
      </AdvancedMarker>

      {/* Ranked Nearby Hospitals */}
      {hospitals.map((hosp, idx) => {
        const isSelected = selectedHospital?.id === hosp.id;
        const isTop = idx === 0;
        return (
          <AdvancedMarker
            key={hosp.id}
            position={{ lat: hosp.lat, lng: hosp.lng }}
            title={`${idx + 1}. ${hosp.name}`}
            onClick={() => onSelectHospital(hosp)}
          >
            <Pin
              background={isSelected ? '#0284c7' : isTop ? '#dc2626' : '#0f766e'}
              borderColor={isSelected ? '#0369a1' : isTop ? '#991b1b' : '#115e59'}
              glyphColor="#ffffff"
              glyph={`${idx + 1}`}
              scale={isSelected ? 1.25 : 1.05}
            />
          </AdvancedMarker>
        );
      })}

      {/* InfoWindow on Selected Hospital */}
      {selectedHospital && (
        <InfoWindow
          position={{ lat: selectedHospital.lat, lng: selectedHospital.lng }}
          onCloseClick={() => onSelectHospital(null)}
          maxWidth={270}
        >
          <div className="p-1 text-slate-900 space-y-1.5">
            <div className="font-bold text-xs">{selectedHospital.name}</div>
            <div className="text-[11px] text-slate-600">{selectedHospital.address}</div>
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-700">
              <span>{selectedHospital.distanceKm.toFixed(1)} km</span>
              <span>·</span>
              <span>~{selectedHospital.estimatedDriveMinutes} min</span>
              {selectedHospital.rating && (
                <>
                  <span>·</span>
                  <span>{selectedHospital.rating.toFixed(1)}★</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={buildGoogleMapsDirectionsUrl(origin, selectedHospital, travelMode)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:underline"
              >
                <Navigation className="w-3 h-3" />
                <span>Google Maps</span>
              </a>
              <a
                href={buildGoogleEarthUrl({
                  lat: selectedHospital.lat,
                  lng: selectedHospital.lng,
                  altitude: 120,
                  range: 700,
                  tilt: 60
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
              >
                <Globe className="w-3 h-3" />
                <span>Google Earth</span>
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export const NearestHospitalModule: React.FC<NearestHospitalModuleProps> = ({
  currentUser,
  patients,
  activeLocation,
  isWatchingGps,
  gpsLoading,
  onAllowLiveGps,
  onOpenLocationModal,
  onStartOnlineConsult,
  showToast
}) => {
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || ''
  );
  const [configLoading, setConfigLoading] = useState<boolean>(!import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  // If logged in as a patient, pre-select matching patient profile
  const defaultPatient = useMemo(() => {
    if (currentUser.role === 'patient') {
      return patients.find(p => p.email.toLowerCase() === currentUser.email.toLowerCase() || p.name === currentUser.name) || patients[0];
    }
    return undefined;
  }, [currentUser, patients]);

  const [selectedPatientId, setSelectedPatientId] = useState<string>(defaultPatient?.id || '');
  const [patientName, setPatientName] = useState<string>(defaultPatient?.name || '');
  const [patientAge, setPatientAge] = useState<string>(defaultPatient ? String(defaultPatient.age) : '');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>(defaultPatient?.gender || 'Male');
  const [patientHistory, setPatientHistory] = useState<string[]>(defaultPatient?.medicalHistory || []);
  const [patientAllergies, setPatientAllergies] = useState<string[]>(defaultPatient?.allergies || []);
  const [issueText, setIssueText] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const [triageMatch, setTriageMatch] = useState<ClinicalTriageMatch | null>(null);
  const [radiusMeters, setRadiusMeters] = useState<number>(50000);
  const [searchTrigger, setSearchTrigger] = useState<number>(0);
  const [searching, setSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hospitals, setHospitals] = useState<RankedHospital[]>([]);
  const [selectedHospital, setSelectedHospital] = useState<RankedHospital | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeOption>('DRIVING');
  const [routeInfo, setRouteInfo] = useState<ComputedRouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);

  // Gemini Google Maps Grounding & Google Search Grounding insights state
  const [mapsInsights, setMapsInsights] = useState<{
    summary: string;
    model: string;
    grounding: GroundingSources;
  } | null>(null);
  const [mapsInsightsLoading, setMapsInsightsLoading] = useState<boolean>(false);
  const [mapsInsightsError, setMapsInsightsError] = useState<string | null>(null);

  const [searchGuidance, setSearchGuidance] = useState<{
    summary: string;
    model: string;
    grounding: GroundingSources;
  } | null>(null);
  const [searchGuidanceLoading, setSearchGuidanceLoading] = useState<boolean>(false);
  const [searchGuidanceError, setSearchGuidanceError] = useState<string | null>(null);

  const origin = useMemo(
    () =>
      activeLocation.lat !== null && activeLocation.lng !== null
        ? { lat: activeLocation.lat, lng: activeLocation.lng }
        : DEFAULT_ORIGIN,
    [activeLocation.lat, activeLocation.lng]
  );

  const displayOriginLabel =
    activeLocation.lat !== null && activeLocation.lng !== null
      ? activeLocation.label
      : 'New Delhi (Default)';

  // Load Google Maps key from backend config if Vite env didn't inject it
  useEffect(() => {
    if (mapsApiKey) return;
    let active = true;
    setConfigLoading(true);
    api
      .getLocationConfig()
      .then(cfg => {
        if (active && cfg.apiKey) setMapsApiKey(cfg.apiKey);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mapsApiKey]);

  const handleLoadPatientProfile = (patId: string) => {
    setSelectedPatientId(patId);
    if (!patId) {
      setPatientHistory([]);
      setPatientAllergies([]);
      return;
    }
    const found = patients.find(p => p.id === patId);
    if (found) {
      setPatientName(found.name);
      setPatientAge(String(found.age));
      setPatientGender(found.gender);
      setPatientHistory(found.medicalHistory || []);
      setPatientAllergies(found.allergies || []);
      setFormError('');
      showToast(`Loaded clinical profile for ${found.name} (${found.age} yrs, ${found.gender}).`, 'info');
    }
  };

  const handleFindNearestHospital = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      setFormError('');

      if (!patientName.trim()) {
        setFormError('Please enter the patient name.');
        return;
      }
      const parsedAge = Number(patientAge);
      if (!patientAge.trim() || !Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120) {
        setFormError('Please enter a valid age between 0 and 120.');
        return;
      }
      if (!issueText.trim()) {
        setFormError('Please describe the health issue so we can match the right specialty hospital.');
        return;
      }

      const match = analyzePatientIssueAndProfile({
        name: patientName.trim(),
        age: parsedAge,
        gender: patientGender,
        issue: issueText.trim(),
        medicalHistory: patientHistory,
        allergies: patientAllergies
      });

      setTriageMatch(match);
      setMapsInsights(null);
      setMapsInsightsError(null);
      setSearchGuidance(null);
      setSearchGuidanceError(null);
      setSearchTrigger(prev => prev + 1);
      showToast(`Matching nearest ${match.departmentTag} hospitals around your location...`, 'info');
    },
    [patientName, patientAge, patientGender, issueText, patientHistory, patientAllergies, showToast]
  );

  const handleFetchMapsInsights = useCallback(async () => {
    const activeIssue = issueText.trim() || 'general medical care and emergency hospital access';
    setMapsInsightsLoading(true);
    setMapsInsightsError(null);
    try {
      const res = await api.geminiMapsInsights({
        patientName: patientName.trim() || undefined,
        age: Number(patientAge) || undefined,
        gender: patientGender,
        issue: activeIssue,
        recommendedSpecialty: triageMatch?.recommendedSpecialty || 'Multi-Specialty Hospital',
        lat: origin.lat,
        lng: origin.lng,
        locationLabel: activeLocation.label,
        radiusKm: radiusMeters / 1000
      });
      setMapsInsights(res);
    } catch (err: any) {
      const msg = err?.message || 'Unable to load Gemini Maps Grounding insights.';
      setMapsInsightsError(msg);
      showToast(msg, 'error');
    } finally {
      setMapsInsightsLoading(false);
    }
  }, [patientName, issueText, triageMatch, patientAge, patientGender, origin.lat, origin.lng, activeLocation.label, radiusMeters, showToast]);

  const handleFetchSearchGuidance = useCallback(async () => {
    const activeIssue = issueText.trim() || 'general urgent symptom triage';
    setSearchGuidanceLoading(true);
    setSearchGuidanceError(null);
    try {
      const res = await api.geminiSearchClinical({
        query: `Clinical patient guidance and red-flag warning signs for: ${activeIssue}`,
        patientContext: `${patientName || 'Patient'}, Age ${patientAge || 'N/A'}, Gender ${patientGender}${
          patientHistory.length ? `, History: ${patientHistory.join(', ')}` : ''
        }`
      });
      setSearchGuidance(res);
    } catch (err: any) {
      const msg = err?.message || 'Unable to load Google Search clinical guidance.';
      setSearchGuidanceError(msg);
      showToast(msg, 'error');
    } finally {
      setSearchGuidanceLoading(false);
    }
  }, [issueText, patientName, patientAge, patientGender, patientHistory, showToast]);

  const urgencyStyles = (urgency: ClinicalTriageMatch['urgency']) => {
    if (urgency === 'Emergency') {
      return 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200';
    }
    if (urgency === 'Urgent') {
      return 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200';
    }
    return 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200';
  };

  return (
    <div className="space-y-5">
      {/* Top Location & Context Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
            <span>Nearest Hospital Finder &amp; Live Directions</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60">
              Range: Up to 500 km
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Enter patient profile and symptoms to locate specialty-matched hospitals up to 500 km away with live turn-by-turn directions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Hospital search radius"
            data-testid="hospital-radius-select"
            value={radiusMeters}
            onChange={e => setRadiusMeters(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
          >
            {LOCATION_RADIUS_OPTIONS.map(opt => (
              <option key={opt.meters} value={opt.meters}>
                {opt.label}
              </option>
            ))}
          </select>
          <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            Origin: {displayOriginLabel} ({origin.lat.toFixed(4)}, {origin.lng.toFixed(4)})
          </div>
          <button
            type="button"
            onClick={onAllowLiveGps}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition whitespace-nowrap"
          >
            <Crosshair className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
            <span>{isWatchingGps ? 'Live GPS Active' : 'Use Real-Time GPS'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenLocationModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold transition whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Change Location</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Split: Patient Intake & Results (Left) + Map & Directions (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Patient Profile Intake Form & Ranked Hospitals */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={handleFindNearestHospital}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Patient Profile &amp; Health Issue</span>
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Profile-aware matching</span>
            </div>

            {/* Load Existing Patient Profile */}
            <div>
              <label
                htmlFor="finder-existing-patient"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Load Registered Patient Profile (Optional)
              </label>
              <select
                id="finder-existing-patient"
                value={selectedPatientId}
                onChange={e => handleLoadPatientProfile(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
              >
                <option value="">-- Enter Walk-in / New Patient Details Manually --</option>
                {patients.slice(0, 30).map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.age} yrs · {p.gender}
                    {p.medicalHistory?.length ? ` (${p.medicalHistory[0]})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Name, Age, Gender */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label
                  htmlFor="finder-patient-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Patient Name
                </label>
                <input
                  id="finder-patient-name"
                  type="text"
                  required
                  value={patientName}
                  onChange={e => setPatientName(e.target.value)}
                  placeholder="e.g. Rohan Verma"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="finder-patient-age"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Age
                </label>
                <input
                  id="finder-patient-age"
                  type="number"
                  min={0}
                  max={120}
                  required
                  value={patientAge}
                  onChange={e => setPatientAge(e.target.value)}
                  placeholder="Age"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono tabular-nums focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="finder-patient-gender"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Gender
                </label>
                <select
                  id="finder-patient-gender"
                  value={patientGender}
                  onChange={e => setPatientGender(e.target.value as 'Male' | 'Female' | 'Other')}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-cyan-500"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            {/* Medical history context when existing patient loaded */}
            {(patientHistory.length > 0 || patientAllergies.length > 0) && (
              <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 space-y-1">
                {patientHistory.length > 0 && (
                  <p>
                    <strong className="text-slate-800 dark:text-slate-200">Medical History:</strong>{' '}
                    {patientHistory.join(' · ')}
                  </p>
                )}
                {patientAllergies.length > 0 && (
                  <p>
                    <strong className="text-rose-700 dark:text-rose-300">Allergies:</strong>{' '}
                    {patientAllergies.join(' · ')}
                  </p>
                )}
              </div>
            )}

            {/* What is the issue we are facing? */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="finder-patient-issue"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  What is the issue we are facing?
                </label>
                <VoiceTranscribeButton
                  compact
                  label="Speak Issue"
                  contextHint="Patient describing health symptoms and clinical concern"
                  onTranscript={text => setIssueText(prev => (prev ? `${prev} ${text}` : text))}
                  onError={msg => showToast(msg, 'error')}
                />
              </div>
              <textarea
                id="finder-patient-issue"
                rows={3}
                required
                value={issueText}
                onChange={e => setIssueText(e.target.value)}
                placeholder="Describe symptoms, duration, or clinical concern (e.g., chest pain, high fever, fracture, severe headache, breathing issue)..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-cyan-500"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_ISSUES.map(preset => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setIssueText(preset.text)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 text-slate-700 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-300 text-[11px] font-medium transition border border-transparent hover:border-cyan-200 dark:hover:border-cyan-800"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{formError}</p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={searching}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50"
              >
                {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>{searching ? 'Finding Nearest Hospitals...' : 'Suggest Nearest Hospital'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const ageNum = Number(patientAge) || 30;
                  const match =
                    triageMatch ||
                    analyzePatientIssueAndProfile({
                      name: patientName || 'Patient',
                      age: ageNum,
                      gender: patientGender,
                      issue: issueText || 'General medical consultation',
                      medicalHistory: patientHistory
                    });
                  onStartOnlineConsult({
                    patientName: patientName.trim() || currentUser.name,
                    patientAge: ageNum,
                    patientGender,
                    patientId: selectedPatientId || undefined,
                    issue: issueText.trim() || 'Online doctor consultation requested',
                    recommendedSpecialty: match.recommendedConsultSpecialty
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-bold transition whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Online Consult</span>
              </button>
            </div>
          </form>

          {/* Clinical Specialty Match Summary */}
          {triageMatch && (
            <div className={`border rounded-2xl p-4 space-y-2 ${urgencyStyles(triageMatch.urgency)}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-xs">
                  <Stethoscope className="w-4 h-4 shrink-0" />
                  <span>Recommended Specialty: {triageMatch.recommendedSpecialty}</span>
                </div>
                <span className="text-[11px] font-extrabold uppercase tracking-wide">
                  {triageMatch.urgency} Priority
                </span>
              </div>
              <p className="text-xs leading-relaxed opacity-90">{triageMatch.careSummary}</p>
              <ul className="text-[11px] space-y-0.5 opacity-90 list-disc pl-4">
                {triageMatch.profileFactors.map((factor, i) => (
                  <li key={i}>{factor}</li>
                ))}
              </ul>
              <p className="text-[10px] pt-1 border-t border-current/15 opacity-80 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Informational locator only — for life-threatening emergencies, call local emergency services immediately.</span>
              </p>
            </div>
          )}

          {/* Ranked Nearest Hospitals List */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Hospital className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Suggested Nearest Hospitals</span>
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {hospitals.length} matched
              </span>
            </div>

            {searchError && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs">
                {searchError}
              </div>
            )}

            {!triageMatch && hospitals.length === 0 && (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center space-y-1">
                <Building2 className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  Fill in Name, Age, Gender &amp; Issue above
                </p>
                <p>Click &ldquo;Suggest Nearest Hospital&rdquo; to find real nearby hospitals and directions.</p>
              </div>
            )}

            {searching && (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-600" />
                <span>Searching real nearby hospitals via Google Places...</span>
              </div>
            )}

            {!searching && hospitals.length > 0 && (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {hospitals.map((hosp, idx) => {
                  const isSelected = selectedHospital?.id === hosp.id;
                  return (
                    <div
                      key={hosp.id}
                      className={`p-3.5 rounded-xl border transition ${
                        isSelected
                          ? 'border-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold font-mono text-cyan-700 dark:text-cyan-400">
                              #{idx + 1}
                            </span>
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {hosp.name}
                            </h4>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {hosp.address}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                            {hosp.distanceKm.toFixed(1)} km · {hosp.direction}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            ~{formatDriveDuration(hosp.estimatedDriveMinutes)}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 mt-2">
                        {hosp.rating && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                            <Star className="w-3 h-3 fill-current" />
                            {hosp.rating.toFixed(1)}
                          </span>
                        )}
                        {hosp.matchReasons.map((r, rIdx) => (
                          <React.Fragment key={rIdx}>
                            {rIdx > 0 || hosp.rating ? <span aria-hidden="true">·</span> : null}
                            <span>{r}</span>
                          </React.Fragment>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setSelectedHospital(hosp)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${
                            isSelected
                              ? 'bg-cyan-600 text-white'
                              : 'bg-slate-900 dark:bg-cyan-700 text-white hover:bg-slate-800 dark:hover:bg-cyan-600'
                          }`}
                        >
                          <Navigation className="w-3 h-3" />
                          <span>{isSelected ? 'Directions Active' : 'Get Directions'}</span>
                        </button>

                        <a
                          href={buildGoogleMapsDirectionsUrl(origin, hosp, travelMode)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-semibold transition"
                        >
                          <span>Google Maps</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        {hosp.phone && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono ml-auto">
                            <Phone className="w-3 h-3" />
                            {hosp.phone}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Live Google Map + Route Polyline + Turn-by-Turn Directions Panel */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            {/* Travel Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <Compass className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Live Hospital Map &amp; Route Directions</span>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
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
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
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

            {/* Interactive Map */}
            <div
              data-testid="hospital-finder-map"
              className="h-[460px] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 relative"
            >
              {configLoading ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mr-2 text-cyan-600" />
                  Loading Google Maps Platform...
                </div>
              ) : mapsApiKey ? (
                <APIProvider
                  apiKey={mapsApiKey}
                  version="beta"
                  libraries={['marker', 'places', 'routes']}
                >
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={origin}
                    defaultZoom={13}
                    gestureHandling="greedy"
                    internalUsageAttributionIds={ATTRIBUTION_IDS}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <HospitalMapController
                      origin={origin}
                      radiusMeters={radiusMeters}
                      searchTrigger={searchTrigger}
                      triageMatch={triageMatch}
                      hospitals={hospitals}
                      selectedHospital={selectedHospital}
                      travelMode={travelMode}
                      onSearchResults={setHospitals}
                      onSearchLoading={setSearching}
                      onSearchError={setSearchError}
                      onSelectHospital={setSelectedHospital}
                      onRouteComputed={setRouteInfo}
                      onRouteLoading={setRouteLoading}
                    />
                  </GoogleMap>
                </APIProvider>
              ) : (
                <div className="h-full flex items-center justify-center p-6 text-center text-xs text-slate-500">
                  Google Maps API key not configured.
                </div>
              )}
            </div>

            {/* Turn-by-Turn Directions Summary Panel */}
            {selectedHospital && (
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Directions to {selectedHospital.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedHospital.address}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {routeLoading ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-cyan-600 font-semibold">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Calculating route...
                      </span>
                    ) : routeInfo ? (
                      <div className="flex items-center gap-3 text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <span>{routeInfo.distanceKm.toFixed(1)} km</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-cyan-700 dark:text-cyan-400">{routeInfo.durationMins} mins</span>
                      </div>
                    ) : null}

                    <a
                      href={buildGoogleMapsDirectionsUrl(origin, selectedHospital, travelMode)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition whitespace-nowrap"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Open Turn-by-Turn in Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {routeInfo?.error && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-900">
                    {routeInfo.error}
                  </p>
                )}

                {routeInfo && routeInfo.steps.length > 0 && (
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {routeInfo.steps.map((step, sIdx) => (
                      <div key={sIdx} className="px-3 py-2 flex items-start justify-between gap-3 text-xs">
                        <div className="flex items-start gap-2 min-w-0">
                          <span className="font-mono text-[11px] font-bold text-slate-400 shrink-0">
                            {sIdx + 1}.
                          </span>
                          <span className="text-slate-700 dark:text-slate-200">{step.instruction}</span>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {step.distanceText}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Gemini Google Maps Grounding & Google Search Clinical Insights */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <span>Gemini Maps &amp; Clinical Search Insights</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Live Google Maps place grounding near {displayOriginLabel} and Google Search clinical evidence.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="hospital-gemini-maps-btn"
                  onClick={handleFetchMapsInsights}
                  disabled={mapsInsightsLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition disabled:opacity-50"
                >
                  {mapsInsightsLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5" />
                  )}
                  <span>{mapsInsightsLoading ? 'Querying Maps...' : 'Gemini Maps Insights'}</span>
                </button>
                <button
                  type="button"
                  data-testid="hospital-gemini-search-btn"
                  onClick={handleFetchSearchGuidance}
                  disabled={searchGuidanceLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[11px] font-bold transition disabled:opacity-50"
                >
                  {searchGuidanceLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span>{searchGuidanceLoading ? 'Searching Web...' : 'Search Clinical Guidelines'}</span>
                </button>
              </div>
            </div>

            {mapsInsightsError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                {mapsInsightsError}
              </div>
            )}

            {mapsInsights && (
              <div
                data-testid="hospital-maps-grounding-card"
                className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900 space-y-2.5"
              >
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    Google Maps Grounded Care Summary
                  </span>
                  <span className="font-mono text-[10px] opacity-80">{mapsInsights.model}</span>
                </div>
                <div className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {mapsInsights.summary}
                </div>
                {mapsInsights.grounding.mapsSources.length > 0 && (
                  <div
                    data-testid="hospital-maps-grounding-links"
                    className="pt-2 border-t border-emerald-200/80 dark:border-emerald-800/70 space-y-1.5"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Verified Google Maps Places ({mapsInsights.grounding.mapsSources.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {mapsInsights.grounding.mapsSources.map((src, idx) => (
                        <a
                          key={`${src.uri}-${idx}`}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition"
                        >
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="max-w-[200px] truncate">{src.title}</span>
                          <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                {(() => {
                  const snippets = mapsInsights.grounding.mapsSources.flatMap(src =>
                    (src.reviewSnippets || []).map(r => ({
                      placeTitle: src.title,
                      text: r.text,
                      uri: r.uri || src.uri
                    }))
                  );
                  if (snippets.length === 0) return null;
                  return (
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Google Maps Review Snippets
                      </p>
                      {snippets.slice(0, 3).map((rev, rIdx) => (
                        <a
                          key={`${rev.uri}-${rIdx}`}
                          href={rev.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-2 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300 hover:border-emerald-400 transition"
                        >
                          <span className="font-semibold text-slate-900 dark:text-white">{rev.placeTitle}:</span>{' '}
                          &ldquo;{rev.text}&rdquo;
                        </a>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            {searchGuidanceError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                {searchGuidanceError}
              </div>
            )}

            {searchGuidance && (
              <div
                data-testid="hospital-search-grounding-card"
                className="p-3.5 rounded-xl bg-cyan-50/50 dark:bg-cyan-950/25 border border-cyan-200 dark:border-cyan-900 space-y-2.5"
              >
                <div className="flex items-center justify-between text-[11px] font-bold text-cyan-800 dark:text-cyan-300">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    Google Search Grounded Clinical Guidance
                  </span>
                  <span className="font-mono text-[10px] opacity-80">{searchGuidance.model}</span>
                </div>
                <div className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {searchGuidance.summary}
                </div>
                {searchGuidance.grounding.webSources.length > 0 && (
                  <div
                    data-testid="hospital-search-grounding-links"
                    className="pt-2 border-t border-cyan-200/80 dark:border-cyan-800/70 space-y-1.5"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                      Verified Web Sources ({searchGuidance.grounding.webSources.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {searchGuidance.grounding.webSources.map((src, idx) => (
                        <a
                          key={`${src.uri}-${idx}`}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-800 text-[11px] font-semibold text-cyan-800 dark:text-cyan-200 hover:bg-cyan-100 dark:hover:bg-cyan-900/50 transition"
                        >
                          <Globe className="w-3 h-3 shrink-0" />
                          <span className="max-w-[220px] truncate">{src.title}</span>
                          <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
