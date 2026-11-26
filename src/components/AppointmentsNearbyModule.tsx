/// <reference types="google.maps" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Crosshair,
  ExternalLink,
  Footprints,
  Globe,
  IndianRupee,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  Star,
  Stethoscope,
  Train,
  Trash2,
  UserCheck,
  X
} from 'lucide-react';
import type { Appointment, Patient, User } from '../types';
import { api } from '../services/api';
import type { ActiveUserLocation } from '../utils/locationState';
import { buildGoogleEarthUrl, formatCoordinates } from '../utils/googleEarth';
import { buildGoogleMapsDirectionsUrl } from '../utils/hospitalMatcher';
import {
  ILLNESS_PRESETS,
  buildDoctorNamePlacesQuery,
  filterRealDoctorSiteAppointments,
  matchIllnessToSpecialty,
  rankAppointmentDoctors,
  sanitizePhoneForTelHref,
  type AppointmentDoctorCandidate,
  type AppointmentNearbyDoctor,
  type IllnessSpecialtyMatch
} from '../utils/appointmentDoctorMatcher';
import {
  GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS,
  LOCATION_RADIUS_OPTIONS,
  MAX_GLOBAL_LOCATION_RADIUS_KM,
  buildDirectionalSearchZones,
  formatDriveDuration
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

interface AppointmentsNearbyModuleProps {
  activeLocation: ActiveUserLocation;
  isWatchingGps: boolean;
  gpsLoading: boolean;
  onAllowLiveGps: () => void;
  onOpenLocationModal: () => void;
  currentUser: User | null;
  patients: Patient[];
  appointments: Appointment[];
  appointmentFilter: string;
  onChangeAppointmentFilter: (filter: string) => void;
  onUpdateAppointmentStatus: (id: string, status: string) => void;
  onOpenLegacyBookModal?: () => void;
  onAppointmentBooked: () => void;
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

function initialsOf(name: string): string {
  const clean = name.replace(/^(prof\.?\s*)?dr\.?\s*/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  return parts
    .slice(0, 2)
    .map(p => p[0].toUpperCase())
    .join('');
}

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Inner Google Maps controller for Places API (New) doctor discovery with
 * regularOpeningHours + contact numbers, and Routes API (Route.computeRoutes)
 * turn-by-turn directions to the clicked doctor.
 */
function AppointmentDoctorsMapController({
  origin,
  radiusMeters,
  illnessMatch,
  doctorNameQuery,
  searchTrigger,
  selectedDoctor,
  travelMode,
  onRawCandidates,
  onSearchLoading,
  onSearchError,
  onRouteComputed,
  onRouteLoading
}: {
  origin: { lat: number; lng: number };
  radiusMeters: number;
  illnessMatch: IllnessSpecialtyMatch;
  doctorNameQuery: string;
  searchTrigger: number;
  selectedDoctor: AppointmentNearbyDoctor | null;
  travelMode: TravelModeOption;
  onRawCandidates: (candidates: AppointmentDoctorCandidate[]) => void;
  onSearchLoading: (loading: boolean) => void;
  onSearchError: (err: string | null) => void;
  onRouteComputed: (info: ComputedRouteInfo | null) => void;
  onRouteLoading: (loading: boolean) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  // 1. Live Google Places API (New) query for illness-matched nearby doctors or doctor name search
  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const runSearch = async () => {
      onSearchLoading(true);
      onSearchError(null);

      try {
        const PlaceClass = (placesLib as any).Place;
        const SearchNearbyRankPreference = (placesLib as any).SearchNearbyRankPreference;
        const candidates: AppointmentDoctorCandidate[] = [];

        const mapPlace = (p: any): AppointmentDoctorCandidate | null => {
          const loc = p?.location;
          if (!loc) return null;
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

          const weekdayDescriptions = Array.isArray(p?.regularOpeningHours?.weekdayDescriptions)
            ? p.regularOpeningHours.weekdayDescriptions
            : null;
          const isOpenNow =
            typeof p?.regularOpeningHours?.openNow === 'boolean'
              ? p.regularOpeningHours.openNow
              : null;

          return {
            id: p.id || `${lat.toFixed(5)}-${lng.toFixed(5)}`,
            name: p.displayName || 'Specialist Clinic',
            address: p.formattedAddress || formatCoordinates(lat, lng),
            lat,
            lng,
            rating: typeof p.rating === 'number' ? p.rating : null,
            userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
            businessStatus: p.businessStatus || null,
            googleMapsUri: p.googleMapsURI || null,
            phone: p.nationalPhoneNumber || p.internationalPhoneNumber || null,
            websiteUri: p.websiteURI || null,
            types: Array.isArray(p.types) ? p.types : [],
            primaryTypeDisplayName: p.primaryTypeDisplayName || null,
            weekdayDescriptions,
            isOpenNow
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
          'nationalPhoneNumber',
          'internationalPhoneNumber',
          'websiteURI',
          'regularOpeningHours',
          'types',
          'primaryTypeDisplayName'
        ];

        const cleanDoctorName = doctorNameQuery.trim();
        const isDoctorNameSearch = Boolean(cleanDoctorName);
        const zones = buildDirectionalSearchZones(origin, radiusMeters, MAX_GLOBAL_LOCATION_RADIUS_KM);
        const isWideSearch = zones.length > 1;
        const perZoneMaxResults = isWideSearch ? 6 : 12;

        if (isDoctorNameSearch) {
          // Live Doctor-by-Name search via Places API (New) Text Search (each circle <= 50 km)
          if (PlaceClass && typeof PlaceClass.searchByText === 'function') {
            const nameTextQuery = buildDoctorNamePlacesQuery(cleanDoctorName);
            const textZones = isWideSearch
              ? [zones[0], ...zones.filter(z => z.ringDistanceKm > 0).slice(-4)]
              : [zones[0]];

            const nameTasks = textZones.map(async zone => {
              try {
                const textRes = await PlaceClass.searchByText({
                  textQuery: nameTextQuery,
                  fields,
                  locationBias: {
                    center: zone.center,
                    radius: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, zone.radiusMeters)
                  },
                  maxResultCount: isWideSearch ? 6 : 16,
                  language: 'en-US',
                  internalUsageAttributionIds: ATTRIBUTION_IDS
                });
                const mappedList: AppointmentDoctorCandidate[] = [];
                for (const p of textRes?.places || []) {
                  const mapped = mapPlace(p);
                  if (mapped) mappedList.push(mapped);
                }
                return mappedList;
              } catch (err) {
                checkQuotaError(err);
                return [] as AppointmentDoctorCandidate[];
              }
            });

            const settledName = await Promise.allSettled(nameTasks);
            for (const res of settledName) {
              if (res.status === 'fulfilled') candidates.push(...res.value);
            }

            // Broad fallback without local bias if named doctor is outside immediate zone
            if (candidates.length === 0) {
              try {
                const broadRes = await PlaceClass.searchByText({
                  textQuery: nameTextQuery,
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
          // Step A: Illness-matched specialist search via Places API (New) Text Search (each circle <= 50 km)
          if (PlaceClass && typeof PlaceClass.searchByText === 'function') {
            const textZones = isWideSearch
              ? [zones[0], ...zones.filter(z => z.ringDistanceKm > 0).slice(-4)]
              : [zones[0]];
            const textTasks = textZones.map(async zone => {
              try {
                const textRes = await PlaceClass.searchByText({
                  textQuery: illnessMatch.placesTextQuery,
                  fields,
                  locationBias: {
                    center: zone.center,
                    radius: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, zone.radiusMeters)
                  },
                  maxResultCount: isWideSearch ? 6 : 14,
                  language: 'en-US',
                  internalUsageAttributionIds: ATTRIBUTION_IDS
                });
                const mappedList: AppointmentDoctorCandidate[] = [];
                for (const p of textRes?.places || []) {
                  const mapped = mapPlace(p);
                  if (mapped) mappedList.push(mapped);
                }
                return mappedList;
              } catch (err) {
                checkQuotaError(err);
                return [] as AppointmentDoctorCandidate[];
              }
            });
            const settledText = await Promise.allSettled(textTasks);
            for (const res of settledText) {
              if (res.status === 'fulfilled') candidates.push(...res.value);
            }
          }

          // Step B: Nearby Search (New) ranked by DISTANCE across all directional zones up to 500 km
          if (PlaceClass && typeof PlaceClass.searchNearby === 'function') {
            const nearbyTasks = zones.map(async zone => {
              try {
                const nearbyRes = await PlaceClass.searchNearby({
                  fields,
                  locationRestriction: {
                    center: zone.center,
                    radius: Math.min(GOOGLE_PLACES_MAX_CIRCLE_RADIUS_METERS, zone.radiusMeters)
                  },
                  includedPrimaryTypes: illnessMatch.nearbyTypes,
                  rankPreference: SearchNearbyRankPreference?.DISTANCE || 'DISTANCE',
                  maxResultCount: perZoneMaxResults,
                  language: 'en-US',
                  internalUsageAttributionIds: ATTRIBUTION_IDS
                });
                const mappedList: AppointmentDoctorCandidate[] = [];
                for (const p of nearbyRes?.places || []) {
                  const mapped = mapPlace(p);
                  if (mapped) mappedList.push(mapped);
                }
                return mappedList;
              } catch (err) {
                checkQuotaError(err);
                return [] as AppointmentDoctorCandidate[];
              }
            });
            const settledNearby = await Promise.allSettled(nearbyTasks);
            for (const res of settledNearby) {
              if (res.status === 'fulfilled') candidates.push(...res.value);
            }
          }
        }

        if (cancelled) return;

        onRawCandidates(candidates);

        if (candidates.length === 0) {
          onSearchError(
            isDoctorNameSearch
              ? `No doctors matching "${cleanDoctorName}" were found on Google Maps. Try checking the name spelling, expanding the radius, or clearing the name search.`
              : 'No nearby doctors were returned within this radius. Try expanding the search radius up to 500 km or changing your location.'
          );
        } else if (map && window.google?.maps?.LatLngBounds) {
          const bounds = new google.maps.LatLngBounds();
          if (!isDoctorNameSearch) {
            bounds.extend(origin);
          }
          candidates.slice(0, isWideSearch ? 12 : 6).forEach(c => bounds.extend({ lat: c.lat, lng: c.lng }));
          map.fitBounds(bounds, 56);
        }
      } catch (err: any) {
        if (!cancelled) {
          checkQuotaError(err);
          onSearchError(err?.message || 'Unable to load nearby doctors right now.');
        }
      } finally {
        if (!cancelled) onSearchLoading(false);
      }
    };

    runSearch();
    return () => {
      cancelled = true;
    };
  }, [
    placesLib,
    origin.lat,
    origin.lng,
    radiusMeters,
    illnessMatch.placesTextQuery,
    illnessMatch.specialty,
    doctorNameQuery,
    searchTrigger
  ]);

  // 2. Live Routes API (Route.computeRoutes) polyline & turn-by-turn directions to clicked doctor
  useEffect(() => {
    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    if (!selectedDoctor) {
      onRouteComputed(null);
      return;
    }
    if (!map) return;

    let cancelled = false;
    onRouteLoading(true);

    const computeRoute = async () => {
      try {
        const RouteClass = (routesLib as any)?.Route;
        if (RouteClass && typeof RouteClass.computeRoutes === 'function') {
          const result = await RouteClass.computeRoutes({
            origin: { lat: origin.lat, lng: origin.lng },
            destination: { lat: selectedDoctor.lat, lng: selectedDoctor.lng },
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
              map.fitBounds(primaryRoute.viewport, 60);
            }

            const steps: RouteStepInfo[] = [];
            const firstLeg = primaryRoute.legs?.[0];
            if (firstLeg && Array.isArray(firstLeg.steps)) {
              for (const s of firstLeg.steps) {
                const instr = stripHtml(
                  String(s.instructions || s.navigationInstruction?.instructions || '')
                );
                if (!instr) continue;
                const dMeters = Number(s.distanceMeters ?? 0);
                const dMillis = Number(s.durationMillis ?? 0);
                steps.push({
                  instruction: instr,
                  distanceText:
                    dMeters >= 1000
                      ? `${(dMeters / 1000).toFixed(1)} km`
                      : `${Math.round(dMeters)} m`,
                  durationText: dMillis > 0 ? `${Math.max(1, Math.round(dMillis / 60000))} min` : ''
                });
              }
            }

            const distKm =
              typeof primaryRoute.distanceMeters === 'number'
                ? primaryRoute.distanceMeters / 1000
                : selectedDoctor.distanceKm;
            const durMins =
              typeof primaryRoute.durationMillis === 'number'
                ? Math.max(1, Math.round(primaryRoute.durationMillis / 60000))
                : selectedDoctor.estimatedDriveMinutes;

            onRouteComputed({
              distanceKm: distKm,
              durationMins: durMins,
              steps,
              travelMode
            });
            onRouteLoading(false);
            return;
          }
        }

        if (!cancelled) {
          const fallbackPoly = new google.maps.Polyline({
            path: [origin, { lat: selectedDoctor.lat, lng: selectedDoctor.lng }],
            geodesic: true,
            strokeColor: '#0284c7',
            strokeOpacity: 0.8,
            strokeWeight: 4,
            map
          });
          polylinesRef.current = [fallbackPoly];
          if (window.google?.maps?.LatLngBounds) {
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(origin);
            bounds.extend({ lat: selectedDoctor.lat, lng: selectedDoctor.lng });
            map.fitBounds(bounds, 68);
          }
          onRouteComputed({
            distanceKm: selectedDoctor.distanceKm,
            durationMins:
              travelMode === 'WALKING'
                ? selectedDoctor.estimatedWalkMinutes
                : selectedDoctor.estimatedDriveMinutes,
            steps: [],
            travelMode,
            error:
              'Showing direct path estimate. Use Open in Google Maps below for live turn-by-turn navigation.'
          });
        }
      } catch (err) {
        if (!cancelled) {
          checkQuotaError(err);
          const fallbackPoly = new google.maps.Polyline({
            path: [origin, { lat: selectedDoctor.lat, lng: selectedDoctor.lng }],
            geodesic: true,
            strokeColor: '#0284c7',
            strokeOpacity: 0.8,
            strokeWeight: 4,
            map
          });
          polylinesRef.current = [fallbackPoly];
          onRouteComputed({
            distanceKm: selectedDoctor.distanceKm,
            durationMins:
              travelMode === 'WALKING'
                ? selectedDoctor.estimatedWalkMinutes
                : selectedDoctor.estimatedDriveMinutes,
            steps: [],
            travelMode,
            error:
              'Live road polyline unavailable for this travel mode; open Google Maps for live turn-by-turn navigation.'
          });
        }
      } finally {
        if (!cancelled) onRouteLoading(false);
      }
    };

    computeRoute();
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
    selectedDoctor?.id,
    selectedDoctor?.lat,
    selectedDoctor?.lng,
    travelMode
  ]);

  return null;
}

export const AppointmentsNearbyModule: React.FC<AppointmentsNearbyModuleProps> = ({
  activeLocation,
  isWatchingGps,
  gpsLoading,
  onAllowLiveGps,
  onOpenLocationModal,
  currentUser,
  patients,
  appointments,
  appointmentFilter,
  onChangeAppointmentFilter,
  onUpdateAppointmentStatus,
  onOpenLegacyBookModal,
  onAppointmentBooked,
  showToast
}) => {
  const [activeTab, setActiveTab] = useState<'find' | 'booked'>('find');
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim()
  );
  const [mapsConfigLoading, setMapsConfigLoading] = useState<boolean>(!mapsApiKey);

  // Illness query state (draft input vs active searched illness) + Live Doctor-by-Name search
  const [illnessDraft, setIllnessDraft] = useState<string>('High fever, body ache, and viral cold');
  const [activeIllness, setActiveIllness] = useState<string>('High fever, body ache, and viral cold');
  const [doctorNameDraft, setDoctorNameDraft] = useState<string>('');
  const [activeDoctorNameQuery, setActiveDoctorNameQuery] = useState<string>('');
  const [doctorNameFilter, setDoctorNameFilter] = useState<string>('');
  const [radiusMeters, setRadiusMeters] = useState<number>(50000);
  const [searchTrigger, setSearchTrigger] = useState<number>(1);

  // Google Places + Routes state
  const [rawCandidates, setRawCandidates] = useState<AppointmentDoctorCandidate[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);
  const [infoWindowId, setInfoWindowId] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeOption>('DRIVING');
  const [routeInfo, setRouteInfo] = useState<ComputedRouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [showAllSteps, setShowAllSteps] = useState<boolean>(false);
  const [showWeeklyHours, setShowWeeklyHours] = useState<boolean>(false);

  // Inline booking form state for selected real nearby doctor
  const [bookingPatientId, setBookingPatientId] = useState<string>(() => patients[0]?.id || 'SELF');
  const [bookingDate, setBookingDate] = useState<string>(() => todayIsoDate());
  const [bookingSlot, setBookingSlot] = useState<string>('11:00 AM');
  const [bookingReason, setBookingReason] = useState<string>('High fever, body ache, and viral cold');
  const [bookingSubmitting, setBookingSubmitting] = useState<boolean>(false);
  const [lastBookedDoctorName, setLastBookedDoctorName] = useState<string | null>(null);

  const detailPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (patients.length > 0 && bookingPatientId === 'SELF') {
      setBookingPatientId(patients[0].id);
    }
  }, [patients, bookingPatientId]);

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

  const illnessMatch = useMemo(() => matchIllnessToSpecialty(activeIllness), [activeIllness]);

  const isDoctorNameSearchActive = Boolean(activeDoctorNameQuery.trim());

  const rankedDoctors = useMemo(() => {
    const withinRadius = rankAppointmentDoctors(
      rawCandidates,
      origin,
      illnessMatch,
      doctorNameFilter,
      new Date(),
      radiusMeters / 1000,
      activeDoctorNameQuery
    );
    // When searching a specific doctor by name, fall back to unconstrained distance if the matched doctor sits outside the current radius
    if (isDoctorNameSearchActive && withinRadius.length === 0 && rawCandidates.length > 0) {
      return rankAppointmentDoctors(
        rawCandidates,
        origin,
        illnessMatch,
        doctorNameFilter,
        new Date(),
        undefined,
        activeDoctorNameQuery
      ).slice(0, 25);
    }
    return withinRadius.slice(0, 25);
  }, [
    rawCandidates,
    origin,
    illnessMatch,
    doctorNameFilter,
    radiusMeters,
    activeDoctorNameQuery,
    isDoctorNameSearchActive
  ]);

  useEffect(() => {
    if (rankedDoctors.length === 0) {
      setSelectedDoctorId(null);
      return;
    }
    if (!selectedDoctorId || !rankedDoctors.some(d => d.id === selectedDoctorId)) {
      setSelectedDoctorId(rankedDoctors[0].id);
    }
  }, [rankedDoctors, selectedDoctorId]);

  const selectedDoctor = useMemo(() => {
    if (!selectedDoctorId) return rankedDoctors[0] || null;
    return rankedDoctors.find(d => d.id === selectedDoctorId) || rankedDoctors[0] || null;
  }, [rankedDoctors, selectedDoctorId]);

  // Keep booking time slot synced with the clicked doctor's available slots
  useEffect(() => {
    setShowAllSteps(false);
    setLastBookedDoctorName(null);
    if (selectedDoctor && selectedDoctor.timings.suggestedSlots.length > 0) {
      setBookingSlot(selectedDoctor.timings.suggestedSlots[0]);
    }
  }, [selectedDoctor?.id]);

  const handleSubmitIllnessSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = illnessDraft.trim() || 'General fever and checkup';
    setActiveDoctorNameQuery('');
    setDoctorNameDraft('');
    setActiveIllness(cleaned);
    setBookingReason(cleaned);
    setSearchTrigger(t => t + 1);
  };

  const handleSubmitDoctorNameSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = doctorNameDraft.trim();
    if (!cleaned) {
      setActiveDoctorNameQuery('');
      setSearchTrigger(t => t + 1);
      return;
    }
    setActiveDoctorNameQuery(cleaned);
    setDoctorNameFilter('');
    setSearchTrigger(t => t + 1);
    showToast(`Searching real doctors matching "${cleaned}" on Google Maps...`, 'info');
  };

  const handleClearDoctorNameSearch = () => {
    setDoctorNameDraft('');
    setActiveDoctorNameQuery('');
    setSearchTrigger(t => t + 1);
    showToast(`Returned to illness-matched ${illnessMatch.specialty} search.`, 'info');
  };

  const handleSelectIllnessPreset = (sampleIllness: string) => {
    setActiveDoctorNameQuery('');
    setDoctorNameDraft('');
    setIllnessDraft(sampleIllness);
    setActiveIllness(sampleIllness);
    setBookingReason(sampleIllness);
    setSearchTrigger(t => t + 1);
  };

  const handleSelectDoctor = (doc: AppointmentNearbyDoctor) => {
    setSelectedDoctorId(doc.id);
    setInfoWindowId(doc.id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && detailPanelRef.current) {
      detailPanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleBookNearbyDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    if (!bookingDate || !bookingSlot || !bookingReason.trim()) {
      showToast('Please select a date, time slot, and enter your illness/reason.', 'error');
      return;
    }

    setBookingSubmitting(true);
    try {
      const selectedPatient = patients.find(p => p.id === bookingPatientId);
      const patientName = selectedPatient?.name || currentUser?.name || 'Patient';
      const notesParts = [
        `Clinic Address: ${selectedDoctor.address}`,
        selectedDoctor.phone ? `Contact: ${selectedDoctor.phone}` : 'Contact: Confirm via Google Maps',
        `Indicative OPD Fee: ₹${selectedDoctor.fee.consultationFee}`
      ];

      await api.createAppointment({
        patientId: selectedPatient ? selectedPatient.id : currentUser?.id || 'PAT-SELF',
        patientName,
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.name,
        department: `${selectedDoctor.specialty} (${illnessMatch.department})`,
        date: bookingDate,
        timeSlot: bookingSlot,
        reason: bookingReason.trim(),
        notes: notesParts.join(' • '),
        bookingSource: 'real-doctor-site'
      });

      confetti({ particleCount: 55, spread: 55 });
      setLastBookedDoctorName(selectedDoctor.name);
      showToast(
        `Appointment booked with ${selectedDoctor.name} for ${bookingDate} at ${bookingSlot}!`,
        'success'
      );
      onAppointmentBooked();
    } catch (err: any) {
      showToast(err?.message || 'Unable to book appointment for this slot.', 'error');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleDeleteBooking = async (id: string) => {
    try {
      await api.deleteAppointment(id);
      showToast('Booked appointment record removed.', 'info');
      onAppointmentBooked();
    } catch (err: any) {
      showToast(err?.message || 'Unable to remove appointment record.', 'error');
    }
  };

  const directionsUrl = selectedDoctor
    ? buildGoogleMapsDirectionsUrl(
        origin,
        { lat: selectedDoctor.lat, lng: selectedDoctor.lng },
        travelMode
      )
    : '';

  const earthUrl = selectedDoctor
    ? buildGoogleEarthUrl({
        lat: selectedDoctor.lat,
        lng: selectedDoctor.lng,
        altitude: 350,
        tilt: 55
      })
    : '';

  const selectedTelHref = selectedDoctor ? sanitizePhoneForTelHref(selectedDoctor.phone) : null;

  // Strictly show ONLY appointments booked through this site to real nearby doctors
  const realBookedAppointments = useMemo(() => {
    return filterRealDoctorSiteAppointments(appointments);
  }, [appointments]);

  useEffect(() => {
    if (activeTab === 'booked' && realBookedAppointments.length === 0) {
      setActiveTab('find');
    }
  }, [activeTab, realBookedAppointments.length]);

  const filteredBookedAppointments = useMemo(() => {
    return realBookedAppointments.filter(a =>
      appointmentFilter === 'All' ? true : a.status === appointmentFilter
    );
  }, [realBookedAppointments, appointmentFilter]);

  return (
    <div className="space-y-5">
      {/* TOP BAR: TAB SWITCHER + ACTIVE LOCATION */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800/60 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span>Illness-Matched Nearby Doctor Appointments</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60">
                  Live Google Maps · Up to 500 km
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                <MapPin className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {activeLocation.mode === 'unset'
                    ? 'Default Origin (New Delhi — Enable GPS for doctors near you)'
                    : activeLocation.label}
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  ({formatCoordinates(origin.lat, origin.lng)})
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Sub-tab switcher: ONLY shown once the user has booked a real doctor via this site */}
            {realBookedAppointments.length > 0 && (
              <div
                role="tablist"
                aria-label="Appointments sections"
                className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex items-center gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'find'}
                  onClick={() => setActiveTab('find')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    activeTab === 'find'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Find Nearby Doctors
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'booked'}
                  onClick={() => setActiveTab('booked')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    activeTab === 'booked'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Booked Appointments ({realBookedAppointments.length})
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onAllowLiveGps}
              disabled={gpsLoading}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold transition flex items-center gap-1.5"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>{isWatchingGps ? 'Real-Time GPS Active' : 'Use Real-Time GPS'}</span>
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

        {/* SPECIFIC ILLNESS INPUT + VOICE + RADIUS (FIND TAB) */}
        {activeTab === 'find' && (
          <div className="space-y-3 pt-1">
            <form
              onSubmit={handleSubmitIllnessSearch}
              className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5"
            >
              <div className="relative flex-1">
                <label htmlFor="appointment-illness-input" className="sr-only">
                  Enter your specific illness or symptoms
                </label>
                <Stethoscope className="w-4 h-4 text-cyan-600 dark:text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="appointment-illness-input"
                  data-testid="appointment-illness-input"
                  type="text"
                  value={illnessDraft}
                  onChange={e => setIllnessDraft(e.target.value)}
                  placeholder="Enter your specific illness or symptoms (e.g., toothache, chest pain, skin rash, migraine, child fever, acidity)..."
                  className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500"
                />
                {illnessDraft && (
                  <button
                    type="button"
                    aria-label="Clear illness search"
                    onClick={() => setIllnessDraft('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <VoiceTranscribeButton
                  contextHint="Patient describing specific illness or symptoms for a doctor appointment (e.g. severe toothache, migraine, skin rash, high fever, chest tightness)"
                  label="Speak Illness"
                  compact
                  onTranscript={(text: string) => {
                    const clean = text.trim();
                    if (!clean) return;
                    setIllnessDraft(clean);
                    setActiveIllness(clean);
                    setBookingReason(clean);
                    setSearchTrigger(t => t + 1);
                    showToast(`Finding nearby specialists for "${clean}"`, 'info');
                  }}
                  onError={msg => showToast(msg, 'error')}
                />

                <select
                  aria-label="Appointment doctor search radius"
                  data-testid="appointment-radius-select"
                  value={radiusMeters}
                  onChange={e => setRadiusMeters(Number(e.target.value))}
                  className="px-2.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                >
                  {LOCATION_RADIUS_OPTIONS.map(opt => (
                    <option key={opt.meters} value={opt.meters}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={searchLoading}
                  className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                >
                  {searchLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Find Doctors</span>
                </button>
              </div>
            </form>

            {/* SEARCH DOCTOR BY NAME (LIVE GOOGLE PLACES SEARCH) */}
            <form
              onSubmit={handleSubmitDoctorNameSearch}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <div className="relative flex-1">
                <label htmlFor="appointment-doctor-name-input" className="sr-only">
                  Search doctor by name
                </label>
                <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="appointment-doctor-name-input"
                  data-testid="appointment-doctor-name-search"
                  type="text"
                  value={doctorNameDraft}
                  onChange={e => setDoctorNameDraft(e.target.value)}
                  placeholder="Or search doctor directly by name (e.g., Dr. Rajesh Kumar, Dr. Sharma, Dr. Anita Verma)..."
                  className="w-full pl-9 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
                />
                {doctorNameDraft && (
                  <button
                    type="button"
                    aria-label="Clear doctor name input"
                    onClick={() => setDoctorNameDraft('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  data-testid="appointment-doctor-name-submit"
                  disabled={searchLoading}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                >
                  {searchLoading && isDoctorNameSearchActive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Search by Name</span>
                </button>

                {isDoctorNameSearchActive && (
                  <button
                    type="button"
                    data-testid="appointment-doctor-name-clear"
                    onClick={handleClearDoctorNameSearch}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition"
                  >
                    Clear Name
                  </button>
                )}
              </div>
            </form>

            {/* QUICK ILLNESS PRESETS */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {ILLNESS_PRESETS.map(preset => {
                const isActive = !isDoctorNameSearchActive && illnessMatch.specialty === preset.specialty;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectIllnessPreset(preset.sampleIllness)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition border ${
                      isActive
                        ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* MATCHED SPECIALIST OR DOCTOR NAME SEARCH BANNER */}
            <div
              data-testid="matched-specialist-banner"
              className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                isDoctorNameSearchActive
                  ? 'bg-emerald-50/75 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60'
                  : 'bg-cyan-50/70 dark:bg-cyan-950/30 border-cyan-200/80 dark:border-cyan-800/60'
              }`}
            >
              {isDoctorNameSearchActive ? (
                <>
                  <div className="flex items-start sm:items-center gap-2 text-slate-800 dark:text-slate-100">
                    <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
                    <span>
                      Searching live Google Maps doctors by name:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-300">
                        &ldquo;{activeDoctorNameQuery.trim()}&rdquo;
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={handleClearDoctorNameSearch}
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Return to Illness Search</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSearchTrigger(t => t + 1)}
                      disabled={searchLoading}
                      className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:underline inline-flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3 h-3 ${searchLoading ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start sm:items-center gap-2 text-slate-800 dark:text-slate-100">
                    <UserCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5 sm:mt-0" />
                    <span>
                      Recommended Specialist for{' '}
                      <strong className="text-slate-900 dark:text-white">
                        &ldquo;{illnessMatch.illnessInput}&rdquo;
                      </strong>
                      :{' '}
                      <strong className="text-cyan-700 dark:text-cyan-300">
                        {illnessMatch.specialty}
                      </strong>{' '}
                      <span className="text-slate-500 dark:text-slate-400">
                        ({illnessMatch.department} • Typical OPD ₹{illnessMatch.typicalFeeRange.min}–₹
                        {illnessMatch.typicalFeeRange.max})
                      </span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSearchTrigger(t => t + 1)}
                    disabled={searchLoading}
                    className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className={`w-3 h-3 ${searchLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh Results</span>
                  </button>
                </>
              )}
            </div>

            {!isDoctorNameSearchActive && illnessMatch.urgencyNote && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{illnessMatch.urgencyNote}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* =========================================================
          TAB 1: REAL NEARBY DOCTORS + FULL DETAILS + LIVE DIRECTIONS
      ========================================================= */}
      {activeTab === 'find' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: NEARBY DOCTORS WITH TIMINGS, FEES & CONTACT NUMBER */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <h3
                data-testid="appointment-doctors-heading"
                className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                {isDoctorNameSearchActive
                  ? `Doctors Matching "${activeDoctorNameQuery.trim()}" (${rankedDoctors.length})`
                  : `Nearby ${illnessMatch.specialty}s (${rankedDoctors.length})`}
              </h3>
              {searchLoading && (
                <span className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Searching...
                </span>
              )}
            </div>

            {/* Optional quick filter over returned results */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Filter listed nearby doctors"
                value={doctorNameFilter}
                onChange={e => setDoctorNameFilter(e.target.value)}
                placeholder="Filter these results by doctor name, locality, or phone..."
                className="w-full pl-8 pr-8 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
              />
              {doctorNameFilter && (
                <button
                  type="button"
                  aria-label="Clear list filter"
                  onClick={() => setDoctorNameFilter('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchError && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{searchError}</span>
              </div>
            )}

            {!searchLoading && rankedDoctors.length === 0 && !searchError && (
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
                <Stethoscope className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  No nearby doctors matched this filter
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Try clearing the name filter, expanding the search radius, or choosing another
                  illness preset.
                </p>
              </div>
            )}

            <div className="space-y-3 max-h-[960px] overflow-y-auto pr-1">
              {rankedDoctors.map((doc, idx) => {
                const isSelected = selectedDoctor?.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    data-testid="appointment-doctor-card"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectDoctor(doc)}
                    className={`w-full text-left rounded-2xl p-4 border transition focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
                      isSelected
                        ? 'bg-cyan-50/55 dark:bg-cyan-950/25 border-cyan-500 dark:border-cyan-500/80 shadow-sm ring-1 ring-cyan-500/20'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-cyan-300 dark:hover:border-cyan-700/80'
                    }`}
                  >
                    {/* Header: Avatar + Doctor Name + Distance */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-cyan-600 text-white'
                              : 'bg-gradient-to-br from-cyan-600 to-blue-600 text-white'
                          }`}
                        >
                          {initialsOf(doc.name)}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            {idx + 1}. {doc.name}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                            {doc.address}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-bold font-mono text-cyan-700 dark:text-cyan-400 block">
                          {doc.distanceKm.toFixed(1)} km · {doc.direction}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          ~{formatDriveDuration(doc.estimatedDriveMinutes)}
                        </span>
                      </div>
                    </div>

                    {/* Specialty + Rating Tags */}
                    <div className="flex items-center flex-wrap gap-1.5 mt-2.5">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60">
                        {doc.specialty}
                      </span>

                      {doc.isNamedDoctor && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                          Verified Doctor
                        </span>
                      )}

                      {typeof doc.rating === 'number' && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 inline-flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                          {doc.rating.toFixed(1)}
                          {doc.userRatingCount ? ` (${doc.userRatingCount})` : ''}
                        </span>
                      )}
                    </div>

                    {/* REQUIRED KEY INFO: TIMING, FEES & CONTACT NUMBER */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-[11px]">
                      <div className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
                        <Clock className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                        <span className="min-w-0 leading-snug">
                          <strong className="font-semibold">Timings:</strong>{' '}
                          {doc.timings.todaySummary}
                          <span className="ml-1.5 text-[10px] text-slate-400">
                            ({doc.timings.isLiveHours ? 'Live Hours' : 'Typical OPD'})
                          </span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                          <IndianRupee className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>
                            <strong className="font-bold text-emerald-700 dark:text-emerald-300">
                              ₹{doc.fee.consultationFee}
                            </strong>{' '}
                            <span className="text-[10px] text-slate-400">Indicative OPD Fee</span>
                          </span>
                        </span>

                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-mono">
                          <Phone className="w-3 h-3 text-cyan-600 dark:text-cyan-400 shrink-0" />
                          <span>{doc.phone || 'Not listed on Maps'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Footer cue */}
                    <div className="mt-2.5 pt-2 border-t border-slate-100/80 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-cyan-700 dark:text-cyan-400 inline-flex items-center gap-1">
                        <Navigation className="w-3 h-3" />
                        {isSelected
                          ? 'Showing Full Info & Directions'
                          : 'Click for Full Info & Directions'}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        Book &rarr;
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: COMPLETE DOCTOR DETAILS + LIVE DIRECTIONS + INSTANT BOOKING */}
          <div ref={detailPanelRef} className="lg:col-span-7 space-y-5">
            {/* 1. SELECTED DOCTOR FULL INFORMATION PANEL */}
            {selectedDoctor && (
              <div
                data-testid="selected-doctor-details"
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-600 to-blue-600 text-white text-sm font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                      {initialsOf(selectedDoctor.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                          {selectedDoctor.name}
                        </h3>
                        {selectedDoctor.timings.isOpenNow === true && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                            Open Now
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 mt-0.5">
                        {isDoctorNameSearchActive
                          ? `${selectedDoctor.specialty} • Matched doctor name "${activeDoctorNameQuery.trim()}"`
                          : `${selectedDoctor.specialty} • Matched for "${illnessMatch.illnessInput}"`}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                        {typeof selectedDoctor.rating === 'number' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            {selectedDoctor.rating.toFixed(1)}
                            {selectedDoctor.userRatingCount
                              ? ` (${selectedDoctor.userRatingCount} Google reviews)`
                              : ''}
                          </span>
                        )}
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {routeInfo
                            ? `${routeInfo.distanceKm.toFixed(1)} km • ${routeInfo.durationMins} min`
                            : `${selectedDoctor.distanceKm.toFixed(1)} km • ~${selectedDoctor.estimatedDriveMinutes} min drive`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Direct Call Button */}
                  {selectedTelHref ? (
                    <a
                      href={selectedTelHref}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 shadow-xs transition"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call {selectedDoctor.phone}</span>
                    </a>
                  ) : (
                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] font-semibold shrink-0">
                      Phone unlisted on Google Maps
                    </span>
                  )}
                </div>

                {/* Structured 2x2 Essential Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <IndianRupee className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      Consultation Fees
                    </span>
                    <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                      ₹{selectedDoctor.fee.consultationFee}{' '}
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        (Indicative OPD)
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Follow-up est.: ₹{selectedDoctor.fee.followUpFee} • Typical range{' '}
                      {selectedDoctor.fee.displayRange}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Phone className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                      Clinic Contact Number
                    </span>
                    <p className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                      {selectedDoctor.phone || 'Not publicly listed'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedDoctor.phone
                        ? 'Verified from Google Maps clinic listing'
                        : 'Use Google Maps or Practo link below for clinic reception'}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                      Clinic Address
                    </span>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                      {selectedDoctor.address}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400">
                      {formatCoordinates(selectedDoctor.lat, selectedDoctor.lng)}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                      Today&rsquo;s Clinic Timing
                    </span>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                      {selectedDoctor.timings.todaySummary}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {selectedDoctor.timings.sourceNote}
                    </p>
                  </div>
                </div>

                {/* Full Weekly Clinic Timings */}
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-3">
                  <button
                    type="button"
                    aria-expanded={showWeeklyHours}
                    onClick={() => setShowWeeklyHours(v => !v)}
                    className="w-full flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200"
                  >
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>
                        Weekly Clinic Timings (
                        {selectedDoctor.timings.isLiveHours
                          ? 'Live Google Maps Schedule'
                          : 'Typical OPD Schedule'}
                        )
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">
                      {showWeeklyHours ? 'Hide' : 'Show all 7 days'}
                    </span>
                  </button>

                  {showWeeklyHours && (
                    <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                      {selectedDoctor.timings.weeklySchedule.map(dayLine => {
                        const isToday = dayLine
                          .toLowerCase()
                          .startsWith(selectedDoctor.timings.todaySummary.split(':')[0].toLowerCase());
                        return (
                          <li
                            key={dayLine}
                            className={`px-2.5 py-1.5 rounded-lg border ${
                              isToday
                                ? 'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-300 dark:border-cyan-700 font-semibold text-cyan-900 dark:text-cyan-200'
                                : 'bg-white dark:bg-slate-900 border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {dayLine}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* External Links Row */}
                <div className="flex items-center flex-wrap gap-2 pt-1 text-xs">
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Navigate in Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <a
                    href={selectedDoctor.practoSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/60 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60 font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <span>View on Practo</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <a
                    href={earthUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>Google Earth 3D</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  {selectedDoctor.websiteUri && (
                    <a
                      href={selectedDoctor.websiteUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5 transition"
                    >
                      <span>Clinic Website</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* 2. LIVE INTERACTIVE GOOGLE MAP + DIRECTIONS TO CLICKED DOCTOR */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <span>
                      {selectedDoctor
                        ? `Live Directions to ${selectedDoctor.name}`
                        : 'Live Nearby Doctors Map'}
                    </span>
                  </h3>
                  {routeInfo && selectedDoctor && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="font-mono font-bold text-cyan-700 dark:text-cyan-400">
                        {routeInfo.distanceKm.toFixed(1)} km
                      </span>{' '}
                      • Est.{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {routeInfo.durationMins} min
                      </span>{' '}
                      via {travelMode.toLowerCase().replace('_', ' ')}
                    </p>
                  )}
                </div>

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
                            ? 'bg-white dark:bg-slate-700 text-cyan-700 dark:text-cyan-300 shadow-xs'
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

              <div className="relative h-[340px] w-full bg-slate-100 dark:bg-slate-950">
                {mapsConfigLoading ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-500" />
                    <span>Loading Google Maps...</span>
                  </div>
                ) : !mapsApiKey ? (
                  <div className="h-full flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500 space-y-2">
                    <AlertCircle className="w-6 h-6 text-amber-500" />
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      Google Maps API Key Not Loaded
                    </p>
                    <p>Check your Google Maps Platform configuration to load nearby doctors.</p>
                  </div>
                ) : (
                  <APIProvider
                    apiKey={mapsApiKey}
                    version="beta"
                    libraries={['marker', 'places', 'routes']}
                  >
                    <GoogleMap
                      defaultCenter={origin}
                      defaultZoom={13}
                      mapId="aarogyanex-appointments-map"
                      internalUsageAttributionIds={ATTRIBUTION_IDS}
                      gestureHandling="greedy"
                      streetViewControl={false}
                      mapTypeControl={false}
                      className="w-full h-full"
                    >
                      <AdvancedMarker position={origin} title="Your Location">
                        <Pin
                          background="#059669"
                          borderColor="#ffffff"
                          glyphColor="#ffffff"
                          glyph="You"
                        />
                      </AdvancedMarker>

                      {rankedDoctors.map((doc, idx) => {
                        const isSelected = selectedDoctor?.id === doc.id;
                        return (
                          <React.Fragment key={doc.id}>
                            <AdvancedMarker
                              position={{ lat: doc.lat, lng: doc.lng }}
                              title={doc.name}
                              onClick={() => handleSelectDoctor(doc)}
                            >
                              <Pin
                                background={isSelected ? '#0284c7' : '#0369a1'}
                                borderColor="#ffffff"
                                glyphColor="#ffffff"
                                scale={isSelected ? 1.2 : 0.95}
                                glyph={String(idx + 1)}
                              />
                            </AdvancedMarker>

                            {infoWindowId === doc.id && (
                              <InfoWindow
                                position={{ lat: doc.lat, lng: doc.lng }}
                                onCloseClick={() => setInfoWindowId(null)}
                              >
                                <div className="p-1 max-w-[230px] text-slate-900">
                                  <p className="text-xs font-bold leading-snug">{doc.name}</p>
                                  <p className="text-[11px] font-semibold text-cyan-700 mt-0.5">
                                    {doc.specialty} • ₹{doc.fee.consultationFee}
                                  </p>
                                  <p className="text-[11px] text-slate-600 mt-0.5">{doc.address}</p>
                                  {doc.phone && (
                                    <p className="text-[11px] font-mono text-slate-800 mt-0.5">
                                      {doc.phone}
                                    </p>
                                  )}
                                </div>
                              </InfoWindow>
                            )}
                          </React.Fragment>
                        );
                      })}

                      <AppointmentDoctorsMapController
                        origin={origin}
                        radiusMeters={radiusMeters}
                        illnessMatch={illnessMatch}
                        doctorNameQuery={activeDoctorNameQuery}
                        searchTrigger={searchTrigger}
                        selectedDoctor={selectedDoctor}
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
                    <Loader2 className="w-3 h-3 animate-spin text-cyan-400" />
                    <span>Computing directions...</span>
                  </div>
                )}
              </div>

              {/* Turn-by-Turn Steps */}
              {selectedDoctor && routeInfo && (routeInfo.steps.length > 0 || routeInfo.error) && (
                <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2 bg-slate-50/60 dark:bg-slate-900/60">
                  {routeInfo.error && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      {routeInfo.error}
                    </p>
                  )}

                  {routeInfo.steps.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Turn-by-Turn Directions ({routeInfo.steps.length}{' '}
                          {routeInfo.steps.length === 1 ? 'step' : 'steps'})
                        </span>
                        {routeInfo.steps.length > 3 && (
                          <button
                            type="button"
                            onClick={() => setShowAllSteps(s => !s)}
                            className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 hover:underline"
                          >
                            {showAllSteps
                              ? 'Show fewer steps'
                              : `Show all ${routeInfo.steps.length} steps`}
                          </button>
                        )}
                      </div>
                      <ol className="space-y-1.5 text-xs">
                        {(showAllSteps ? routeInfo.steps : routeInfo.steps.slice(0, 3)).map(
                          (step, i) => (
                            <li
                              key={`${i}-${step.instruction.slice(0, 20)}`}
                              className="flex items-start justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70"
                            >
                              <span className="text-slate-700 dark:text-slate-200">
                                <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400 mr-1.5">
                                  {i + 1}.
                                </span>
                                {step.instruction}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                                {step.distanceText}
                                {step.durationText ? ` • ${step.durationText}` : ''}
                              </span>
                            </li>
                          )
                        )}
                      </ol>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3. BOOK APPOINTMENT WITH THIS NEARBY DOCTOR */}
            {selectedDoctor && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                      <span>Book Appointment with {selectedDoctor.name}</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Saves directly to your AarogyaNex Appointments schedule with slot conflict
                      protection.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-2.5 py-1 rounded-lg shrink-0">
                    Indicative Fee: ₹{selectedDoctor.fee.consultationFee}
                  </span>
                </div>

                {lastBookedDoctorName === selectedDoctor.name && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      Appointment confirmed with {selectedDoctor.name}!
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('booked')}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shrink-0"
                    >
                      View in Booked Appointments
                    </button>
                  </div>
                )}

                <form onSubmit={handleBookNearbyDoctor} className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="nearby-booking-patient"
                        className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase"
                      >
                        Patient
                      </label>
                      <select
                        id="nearby-booking-patient"
                        value={bookingPatientId}
                        onChange={e => setBookingPatientId(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                      >
                        {patients.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.patientId})
                          </option>
                        ))}
                        {patients.length === 0 && (
                          <option value="SELF">{currentUser?.name || 'Registered Patient'}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="nearby-booking-date"
                        className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase"
                      >
                        Appointment Date
                      </label>
                      <input
                        id="nearby-booking-date"
                        type="date"
                        required
                        value={bookingDate}
                        onChange={e => setBookingDate(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="nearby-booking-slot"
                        className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase"
                      >
                        Preferred Time Slot
                      </label>
                      <select
                        id="nearby-booking-slot"
                        value={bookingSlot}
                        onChange={e => setBookingSlot(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                      >
                        {selectedDoctor.timings.suggestedSlots.map(slot => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="nearby-booking-reason"
                      className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase"
                    >
                      Specific Illness / Chief Complaint
                    </label>
                    <input
                      id="nearby-booking-reason"
                      type="text"
                      required
                      value={bookingReason}
                      onChange={e => setBookingReason(e.target.value)}
                      placeholder="Describe your illness or symptoms"
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Clinic Phone:{' '}
                      <strong className="font-mono text-slate-700 dark:text-slate-200">
                        {selectedDoctor.phone || 'Confirm on Google Maps'}
                      </strong>
                    </span>

                    <button
                      type="submit"
                      disabled={bookingSubmitting}
                      className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition"
                    >
                      {bookingSubmitting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Calendar className="w-3.5 h-3.5" />
                      )}
                      <span>Confirm Appointment</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          TAB 2: REAL DOCTOR BOOKINGS MADE VIA THIS SITE
      ========================================================= */}
      {activeTab === 'booked' && realBookedAppointments.length > 0 && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center flex-wrap gap-2">
              {['All', 'Scheduled', 'In-Progress', 'Completed', 'Cancelled'].map(filter => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => onChangeAppointmentFilter(filter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    appointmentFilter === filter
                      ? 'bg-slate-900 dark:bg-cyan-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('find')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold shadow-xs transition"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Book Another Real Doctor</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold text-[11px]">
                    <th className="py-3 px-3 whitespace-nowrap">Appt ID</th>
                    <th className="py-3 px-3 whitespace-nowrap">Patient</th>
                    <th className="py-3 px-3">Attending Doctor</th>
                    <th className="py-3 px-3 whitespace-nowrap">Date &amp; Slot</th>
                    <th className="py-3 px-3">Illness / Reason</th>
                    <th className="py-3 px-3 whitespace-nowrap">Status</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredBookedAppointments.map(appt => (
                    <tr
                      key={appt.id}
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="py-3 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {appt.id}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {appt.patientName}
                      </td>
                      <td className="py-3 px-3 max-w-[250px]">
                        <span
                          title={appt.doctorName}
                          className="font-semibold text-slate-800 dark:text-slate-200 block truncate"
                        >
                          {appt.doctorName}
                        </span>
                        <span className="text-[11px] text-slate-400 block truncate">
                          {appt.department}
                        </span>
                        {appt.notes && (
                          <span
                            title={appt.notes}
                            className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5 truncate"
                          >
                            {appt.notes}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {appt.date}
                        </span>
                        <span className="text-[11px] text-cyan-600 dark:text-cyan-400 block font-semibold">
                          {appt.timeSlot}
                        </span>
                      </td>
                      <td
                        title={appt.reason}
                        className="py-3 px-3 text-slate-600 dark:text-slate-400 max-w-[190px] truncate"
                      >
                        {appt.reason}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize inline-block ${
                            appt.status === 'Completed'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                              : appt.status === 'In-Progress'
                              ? 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60'
                              : appt.status === 'Cancelled'
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                          }`}
                        >
                          {appt.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                        {appt.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => onUpdateAppointmentStatus(appt.id, 'Completed')}
                            className="px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 font-semibold text-[10px]"
                          >
                            Complete
                          </button>
                        )}
                        {appt.status !== 'In-Progress' && appt.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => onUpdateAppointmentStatus(appt.id, 'In-Progress')}
                            className="px-2 py-1 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 font-semibold text-[10px]"
                          >
                            Check In
                          </button>
                        )}
                        {appt.status !== 'Cancelled' && appt.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => onUpdateAppointmentStatus(appt.id, 'Cancelled')}
                            className="px-2 py-1 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 font-semibold text-[10px]"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Remove appointment ${appt.id}`}
                          onClick={() => handleDeleteBooking(appt.id)}
                          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 font-semibold text-[10px] inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredBookedAppointments.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        No appointments match the &ldquo;{appointmentFilter}&rdquo; filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
